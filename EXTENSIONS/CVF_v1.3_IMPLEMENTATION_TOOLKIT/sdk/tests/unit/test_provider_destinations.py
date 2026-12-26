"""Exercise the Python adapters without credentials, DNS or outbound traffic."""

import json
import os
import socket
import sys
from importlib import import_module
from importlib.util import find_spec
from types import SimpleNamespace

import pytest

from sdk import ClaudeAdapter, OpenAIAdapter, SkillContract

OPENAI = "https://api.openai.com/v1/chat/completions"
CLAUDE = "https://api.anthropic.com/v1/messages"


@pytest.fixture
def http_backend(request):
    # Skip only a missing optional SDK. Broken imports in an installed SDK must fail.
    name = getattr(request, "param", "openai")
    if name is None:  # Constructor doubles need only a transport.
        return pytest.importorskip("httpx2" if find_spec("httpx2") else "httpx")
    if find_spec(name) is None:
        pytest.skip(f"Optional provider package missing: {name}")
    vendor = import_module(name)
    if find_spec("httpx2"):
        import httpx2
        if issubclass(vendor.DefaultHttpxClient, httpx2.Client):
            return httpx2
    return import_module("httpx")


@pytest.fixture
def bodies():
    return []


def claude_message(model, content, stop_reason="end_turn"):
    return {
        "id": "msg_fixture", "type": "message", "role": "assistant", "model": model,
        "content": content, "stop_reason": stop_reason,
        "usage": {"input_tokens": 1, "output_tokens": 1},
    }


@pytest.fixture
def intercepted(monkeypatch, http_backend, bodies):
    def blocked(*args, **kwargs):
        pytest.fail("network access in offline adapter test")

    for key in list(os.environ):
        if key.upper().startswith(("OPENAI_", "ANTHROPIC_", "AZURE_OPENAI_")):
            monkeypatch.delenv(key)
    monkeypatch.setattr(socket, "getaddrinfo", blocked)
    monkeypatch.setattr(socket.socket, "connect", blocked)
    monkeypatch.setenv("NO_PROXY", "")
    for scheme in ("HTTP", "HTTPS", "ALL"):
        monkeypatch.delenv(scheme.lower() + "_proxy", raising=False)
        monkeypatch.setenv(scheme + "_PROXY", "http://proxy.invalid:1234")
    calls = []

    def respond(transport, request):
        calls.append((request.method, str(request.url)))
        if request.content:
            bodies.append(json.loads(request.content))
        if str(request.url) == CLAUDE:
            model = bodies[-1]["model"] if bodies else "fixture"
            return http_backend.Response(200, json=claude_message(
                model, [{"type": "text", "text": "fixture"}]))
        return http_backend.Response(200, json={
            "choices": [{"index": 0, "message": {"role": "assistant", "content": "fixture"},
                         "finish_reason": "stop"}],
        })

    monkeypatch.setattr(http_backend.HTTPTransport, "handle_request", respond)
    return calls


def execute(adapter, data):
    return adapter.execute(SkillContract.from_dict(data), {"comment_text": "offline"})


@pytest.mark.parametrize("adapter,module,name", [
    (OpenAIAdapter, "openai", "OpenAI"),
    (ClaudeAdapter, "anthropic", "Anthropic"),
])
def test_requires_key_before_client_creation(monkeypatch, adapter, module, name,
                                            valid_native_skill_contract_data):
    def unexpected(*args, **kwargs):
        pytest.fail("missing key must stop before vendor initialization")

    monkeypatch.setitem(sys.modules, module, SimpleNamespace(
        **{name: unexpected}, DefaultHttpxClient=unexpected))
    variable = module.upper() + "_API_KEY"
    monkeypatch.delenv(variable, raising=False)
    for client in (adapter(), adapter(api_key="  \n")):
        assert not client.health_check()
        result = execute(client, valid_native_skill_contract_data)
        assert not result.success and not result.outputs
        assert variable in result.trace.error
    monkeypatch.setenv(variable, "  fixture\r\n")
    assert adapter().api_key == "fixture"
    assert adapter(api_key="  explicit\n").api_key == "explicit"
    assert not adapter(api_key="").health_check()


@pytest.mark.parametrize("http_backend,adapter,url,variable", [
    ("openai", OpenAIAdapter, OPENAI, "OPENAI_CUSTOM_HEADERS"),
    ("anthropic", ClaudeAdapter, CLAUDE, "ANTHROPIC_CUSTOM_HEADERS"),
], indirect=["http_backend"])
def test_provider_uses_direct_transport(monkeypatch, intercepted, http_backend, adapter, url, variable):
    # Both a proxy and a direct connection use HTTPTransport.handle_request.
    # Check routing before the fixture intercepts that method.
    with adapter(api_key="fixture")._get_client() as client:
        http = client._client
        assert http._transport_for_url(http_backend.URL(url)) is http._transport
    monkeypatch.setenv(variable, "X-Test: fixture")
    with pytest.raises(ValueError, match="custom headers"):
        adapter(api_key="fixture")._get_client()
    assert not intercepted


def intercept_redirect(monkeypatch, calls, http_backend):
    def redirect(transport, request):
        calls.append((request.method, str(request.url)))
        return http_backend.Response(307, headers={"location": "https://offline.invalid"})

    monkeypatch.setattr(http_backend.HTTPTransport, "handle_request", redirect)


def test_openai_sdk_override_and_control(monkeypatch, intercepted, valid_native_skill_contract_data):
    monkeypatch.setenv("OPENAI_BASE_URL", "https://offline.invalid/v1")
    denied = execute(OpenAIAdapter(api_key="fixture"), valid_native_skill_contract_data)
    assert not denied.success and intercepted == []
    assert "offline.invalid" not in denied.trace.error

    monkeypatch.setenv("OPENAI_BASE_URL", "https://api.openai.com/v1/")
    adapter = OpenAIAdapter(api_key="fixture")
    with adapter._get_client():
        result = execute(adapter, valid_native_skill_contract_data)
    assert result.success and result.outputs == {"comment_id": "fixture"}
    assert intercepted == [("POST", OPENAI)]


@pytest.mark.parametrize("reason,content,refusal,expected", [
    (None, None, None, "no choices"),
    ("length", "partial", None, "length"),
    ("content_filter", None, None, "content_filter"),
    ("tool_calls", None, None, "tool_calls"),
    ("stop", "partial", "declined", "refusal"),
    ("stop", None, None, "empty"),
    ("stop", "   ", None, "empty"),
])
def test_openai_incomplete_answer(monkeypatch, intercepted, http_backend,
                                  valid_native_skill_contract_data, reason, content, refusal, expected):
    def respond(transport, request):
        intercepted.append((request.method, str(request.url)))
        message = {"role": "assistant", "content": content, "refusal": refusal}
        choices = [] if reason is None else [{"index": 0, "message": message, "finish_reason": reason}]
        return http_backend.Response(200, json={"choices": choices})

    monkeypatch.setattr(http_backend.HTTPTransport, "handle_request", respond)
    adapter = OpenAIAdapter(api_key="fixture")
    with adapter._get_client():
        result = execute(adapter, valid_native_skill_contract_data)
    assert intercepted == [("POST", OPENAI)]
    assert not result.success and not result.outputs
    assert expected in result.trace.error and "partial" not in result.trace.error


def test_openai_sdk_stops_on_redirect(monkeypatch, intercepted, http_backend, valid_native_skill_contract_data):
    intercept_redirect(monkeypatch, intercepted, http_backend)
    adapter = OpenAIAdapter(api_key="fixture")
    with adapter._get_client():
        result = execute(adapter, valid_native_skill_contract_data)
    assert not result.success
    assert intercepted == [("POST", OPENAI)]


@pytest.mark.parametrize("model,expected", [
    (None, "gpt-6.1-terra"),
    ("gpt-6.2-sol", "gpt-6.2-sol"),
    ("gpt-4", "gpt-4"),
])
def test_openai_payload(intercepted, bodies, valid_native_skill_contract_data, model, expected):
    adapter = OpenAIAdapter(api_key="fixture", **({"model": model} if model else {}))
    with adapter._get_client():
        result = execute(adapter, valid_native_skill_contract_data)
    assert result.success and intercepted == [("POST", OPENAI)]
    body, = bodies
    assert body["model"] == expected
    assert body["max_completion_tokens"] == 4096 and "max_tokens" not in body
    if expected == "gpt-6.1-terra":
        assert body["reasoning_effort"] == "none"
    else:
        assert "reasoning_effort" not in body


@pytest.mark.parametrize("http_backend", ["anthropic"], indirect=True)
@pytest.mark.parametrize("model", [None, "claude-sonnet-5-6"])
def test_claude_sdk_request(monkeypatch, intercepted, bodies, http_backend,
                            valid_native_skill_contract_data, model):
    monkeypatch.setenv("ANTHROPIC_BASE_URL", "https://offline.invalid")
    denied = execute(ClaudeAdapter(api_key="fixture"), valid_native_skill_contract_data)
    assert not denied.success and denied.trace.error == "Provider destination denied"
    assert not intercepted

    monkeypatch.setenv("ANTHROPIC_BASE_URL", "https://api.anthropic.com/")
    adapter = ClaudeAdapter(api_key="fixture", **({"model": model} if model else {}))
    with adapter._get_client() as client:
        assert isinstance(client._client, http_backend.Client)
        assert not client._client.trust_env and not client._client.follow_redirects
        result = execute(adapter, valid_native_skill_contract_data)
    assert result.success and result.outputs == {"comment_id": "fixture"}
    assert intercepted == [("POST", CLAUDE)]
    body, = bodies
    assert body["model"] == (model or "claude-haiku-5-5")
    assert body["max_tokens"] == 4096 and "max_completion_tokens" not in body
    assert body["messages"][0]["role"] == "user"


@pytest.mark.parametrize("http_backend", ["anthropic"], indirect=True)
@pytest.mark.parametrize("stop_reason,parts,expected", [
    ("end_turn", ["po", "ng"], "pong"),
    ("stop_sequence", ["done"], "done"),
    ("end_turn", [], None),
    ("end_turn", ["  "], None),
    ("max_tokens", ["partial"], None),
    ("refusal", ["declined"], None),
])
def test_claude_text_blocks(monkeypatch, intercepted, http_backend,
                            valid_native_skill_contract_data, stop_reason, parts, expected):
    blocks = [{"type": "thinking", "thinking": "ignored-marker", "signature": "fixture"}]
    blocks.extend({"type": "text", "text": text} for text in parts)

    def respond(transport, request):
        intercepted.append((request.method, str(request.url)))
        model = json.loads(request.content)["model"]
        return http_backend.Response(200, json=claude_message(model, blocks, stop_reason))

    monkeypatch.setattr(http_backend.HTTPTransport, "handle_request", respond)
    adapter = ClaudeAdapter(api_key="fixture")
    with adapter._get_client():
        result = execute(adapter, valid_native_skill_contract_data)
    assert intercepted == [("POST", CLAUDE)]
    assert "ignored-marker" not in str(result.to_dict())
    if expected is None:
        assert not result.success and not result.outputs
        assert (stop_reason if parts and parts[0].strip() else "empty") in result.trace.error
    else:
        assert result.success and result.outputs == {"comment_id": expected}


@pytest.mark.parametrize("http_backend", ["anthropic"], indirect=True)
@pytest.mark.parametrize("status", [307, 401, 404])
def test_claude_sdk_refuses_redirect_and_does_not_switch_model(
        monkeypatch, intercepted, http_backend, valid_native_skill_contract_data, status):
    def refuse(transport, request):
        intercepted.append((request.method, str(request.url), json.loads(request.content)["model"]))
        return http_backend.Response(status, headers={"location": "https://offline.invalid"},
                                     json={"type": "error", "error": {"type": "api_error", "message": "denied"}})

    monkeypatch.setattr(http_backend.HTTPTransport, "handle_request", refuse)
    adapter = ClaudeAdapter(api_key="offline-only-fixture", model="claude-sonnet-5-6")
    with adapter._get_client():
        result = execute(adapter, valid_native_skill_contract_data)
    assert not result.success and not result.outputs
    assert "offline-only-fixture" not in str(result.to_dict())
    assert intercepted == [("POST", CLAUDE, "claude-sonnet-5-6")]


@pytest.mark.parametrize("adapter,module", [(OpenAIAdapter, "openai"), (ClaudeAdapter, "anthropic")])
def test_reports_missing_provider(monkeypatch, adapter, module):
    monkeypatch.setitem(sys.modules, module, None)
    with pytest.raises(ImportError, match=f"pip install {module}"):
        adapter(api_key="fixture")._get_client()


@pytest.mark.parametrize("adapter,module,name", [
    (OpenAIAdapter, "openai", "OpenAI"),
    (ClaudeAdapter, "anthropic", "Anthropic"),
])
def test_does_not_mask_transport_import_error(monkeypatch, adapter, module, name):
    monkeypatch.delenv(module.upper() + "_BASE_URL", raising=False)
    def missing_dependency(*args, **kwargs):
        raise ModuleNotFoundError("missing dependency", name="httpx2")

    monkeypatch.setitem(sys.modules, module, SimpleNamespace(
        **{name: SimpleNamespace}, DefaultHttpxClient=missing_dependency))
    with pytest.raises(ModuleNotFoundError) as exc:
        adapter(api_key="fixture")._get_client()
    assert exc.value.name == "httpx2"


@pytest.mark.parametrize("http_backend", [None], indirect=True)
@pytest.mark.parametrize("adapter_type,module,name,expected,other", [
    (OpenAIAdapter, "openai", "OpenAI", OPENAI, CLAUDE),
    (ClaudeAdapter, "anthropic", "Anthropic", CLAUDE, OPENAI),
])
def test_adapter_transport(monkeypatch, intercepted, adapter_type, module, http_backend, name, expected, other):
    # Capture constructor options even where the optional vendor SDK is absent.
    monkeypatch.setitem(sys.modules, module, SimpleNamespace(
        **{name: SimpleNamespace}, DefaultHttpxClient=http_backend.Client))
    variable = module.upper() + "_BASE_URL"
    monkeypatch.setenv(variable, "https://offline.invalid")
    assert not adapter_type(api_key="fixture").health_check()
    monkeypatch.delenv(variable)
    options = adapter_type(api_key="fixture")._get_client()
    with options.http_client as client:
        assert not client.trust_env and not client.follow_redirects
        assert options.base_url == expected.rsplit("/", 2)[0]
        for url in (other, expected + "?extra=1", expected + "/other", "https://offline.invalid"):
            with pytest.raises(ValueError, match="destination"):
                client.post(url)
        with pytest.raises(ValueError, match="destination"):
            client.get(expected)
        assert intercepted == []
        assert client.post(expected).status_code == 200
        assert intercepted == [("POST", expected)]

        intercept_redirect(monkeypatch, intercepted, http_backend)
        assert client.post(expected).status_code == 307
        assert intercepted == [("POST", expected)] * 2
