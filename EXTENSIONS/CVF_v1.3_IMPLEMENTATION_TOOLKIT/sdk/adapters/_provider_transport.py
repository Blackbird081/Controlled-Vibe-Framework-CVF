"""Destination checks for the standalone SDK's two credentialed adapters."""

import os


_ROUTES = {
    "openai": ("https://api.openai.com/v1", "/chat/completions"),
    "anthropic": ("https://api.anthropic.com", "/v1/messages"),
}


def provider_options(provider: str, *, client_factory) -> dict:
    """Apply the same destination checks to each SDK's own HTTP client."""
    base_url, path = _ROUTES[provider]
    configured = os.environ.get(f"{provider.upper()}_BASE_URL")
    if configured not in (None, base_url, base_url + "/"):
        raise ValueError("Provider destination denied")
    if os.environ.get(f"{provider.upper()}_CUSTOM_HEADERS"):
        raise ValueError("Provider custom headers from the environment are not supported")

    def check_request(request):
        # Check the final URL assembled by the vendor SDK before transport.
        if request.method != "POST" or str(request.url) != base_url + path:
            raise ValueError("Provider destination denied")

    return {
        "base_url": base_url,
        "http_client": client_factory(
            trust_env=False,
            # Anthropic 1.17 builds proxy mounts even with trust_env=False.
            # Explicit None mounts route these schemes to the direct transport.
            mounts={"http://": None, "https://": None, "all://": None},
            follow_redirects=False,
            event_hooks={"request": [check_request]},
        ),
    }
