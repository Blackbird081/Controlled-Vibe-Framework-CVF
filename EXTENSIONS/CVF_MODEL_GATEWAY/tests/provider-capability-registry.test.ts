import { describe, expect, it } from "vitest";
import type { ProviderCapabilityModel } from "../src/provider-method-contract";
import {
  PROVIDER_CAPABILITY_OWNER_REFS,
  PROVIDER_CAPABILITY_REGISTRY,
  REVIEW_CVF_PROVIDER_METHODS,
} from "../src/provider-capability-registry";
import {
  ALIBABA_FREE_QUOTA_LEDGER_REFERENCE,
  ALIBABA_FREE_QUOTA_MODELS,
  ALIBABA_T6_FREE_QUOTA_TARGET_MODEL,
  ALIBABA_T6_FREE_QUOTA_TARGET_SNAPSHOT,
  getAlibabaFreeQuotaStatus,
} from "../src/alibaba-free-quota-model-ledger";
import {
  assertRegistryProviderMethodSupported,
  getProviderMethodContract,
  listRegistrySupportedMethods,
  normalizeProviderMethodName,
  UnsupportedMethodError,
} from "../src/provider-method-gate";

describe("provider capability registry", () => {
  it("declares the Review-CVF provider methods as the canonical matrix axis", () => {
    expect(REVIEW_CVF_PROVIDER_METHODS).toEqual([
      "complete",
      "stream",
      "tool_call",
      "reasoning",
      "json_mode",
      "vision",
      "embedding",
      "receipt",
    ]);
  });

  it("keeps retry, cost, and risk as owner references instead of provider methods", () => {
    expect(PROVIDER_CAPABILITY_OWNER_REFS.map((entry) => entry.name)).toEqual(["retry", "cost", "risk"]);
    expect(PROVIDER_CAPABILITY_OWNER_REFS.every((entry) => entry.status === "existing_owner_surface")).toBe(true);
    expect(REVIEW_CVF_PROVIDER_METHODS).not.toContain("retry");
    expect(REVIEW_CVF_PROVIDER_METHODS).not.toContain("cost");
    expect(REVIEW_CVF_PROVIDER_METHODS).not.toContain("risk");
  });

  it("returns registry-backed method contracts for known provider models", () => {
    expect(getProviderMethodContract(PROVIDER_CAPABILITY_REGISTRY, "alibaba", "qwen-flash")).toEqual({
      providerId: "alibaba",
      modelId: "qwen-flash",
      supportedMethods: ["complete", "chat", "stream"],
      defaultMethod: "complete",
      capabilityRef: "provider-capability/alibaba/qwen-flash",
    });
    expect(listRegistrySupportedMethods(PROVIDER_CAPABILITY_REGISTRY, "deepseek", "deepseek-chat"))
      .toEqual(["complete", "chat", "json_mode"]);
    expect(getProviderMethodContract(PROVIDER_CAPABILITY_REGISTRY, "openai", "gpt-4o")).toEqual({
      providerId: "openai",
      modelId: "gpt-4o",
      supportedMethods: ["complete", "chat", "json_mode", "vision"],
      defaultMethod: "complete",
      capabilityRef: "provider-capability/openai/gpt-4o",
    });
  });

  it("preserves legacy chat as an alias for complete", () => {
    expect(normalizeProviderMethodName("chat")).toBe("complete");
    expect(() => assertRegistryProviderMethodSupported(
      PROVIDER_CAPABILITY_REGISTRY,
      "alibaba",
      "qwen-flash",
      "chat",
    )).not.toThrow();
    expect(() => assertRegistryProviderMethodSupported(
      PROVIDER_CAPABILITY_REGISTRY,
      "alibaba",
      "qwen-flash",
      "complete",
    )).not.toThrow();
  });

  it("fails deterministically for unsupported provider methods before adapter calls", () => {
    expect(() => assertRegistryProviderMethodSupported(
      PROVIDER_CAPABILITY_REGISTRY,
      "alibaba",
      "qwen-flash",
      "tool_call",
    )).toThrow(UnsupportedMethodError);
    expect(() => assertRegistryProviderMethodSupported(
      PROVIDER_CAPABILITY_REGISTRY,
      "deepseek",
      "deepseek-chat",
      "stream",
    )).toThrow("deepseek/deepseek-chat does not support stream");
    expect(() => assertRegistryProviderMethodSupported(
      PROVIDER_CAPABILITY_REGISTRY,
      "missing",
      "unknown-model",
      "complete",
    )).toThrow("missing/unknown-model does not support complete");
  });

  it("records bounded vision support without claiming all-provider parity", () => {
    expect(listRegistrySupportedMethods(PROVIDER_CAPABILITY_REGISTRY, "alibaba", "qwen-vl-plus")).toEqual(["vision"]);
    expect(() => assertRegistryProviderMethodSupported(
      PROVIDER_CAPABILITY_REGISTRY,
      "alibaba",
      "qwen-vl-plus",
      "vision",
    )).not.toThrow();
    expect(() => assertRegistryProviderMethodSupported(
      PROVIDER_CAPABILITY_REGISTRY,
      "deepseek",
      "deepseek-chat",
      "vision",
    )).toThrow(UnsupportedMethodError);
  });

  it("registers bounded Alibaba Qwen3 models without broad provider parity claims", () => {
    expect(getProviderMethodContract(PROVIDER_CAPABILITY_REGISTRY, "alibaba", "qwen3-32b")).toEqual({
      providerId: "alibaba",
      modelId: "qwen3-32b",
      supportedMethods: ["complete", "chat"],
      defaultMethod: "complete",
      capabilityRef: "provider-capability/alibaba/qwen3-32b",
    });
    expect(getProviderMethodContract(PROVIDER_CAPABILITY_REGISTRY, "alibaba", "qwen3-235b-a22b-thinking-2507")).toEqual({
      providerId: "alibaba",
      modelId: "qwen3-235b-a22b-thinking-2507",
      supportedMethods: ["complete", "chat", "reasoning"],
      defaultMethod: "complete",
      capabilityRef: "provider-capability/alibaba/qwen3-235b-a22b-thinking-2507",
    });
    expect(() => assertRegistryProviderMethodSupported(
      PROVIDER_CAPABILITY_REGISTRY,
      "alibaba",
      "qwen3-32b",
      "complete",
    )).not.toThrow();
    expect(() => assertRegistryProviderMethodSupported(
      PROVIDER_CAPABILITY_REGISTRY,
      "alibaba",
      "qwen3-235b-a22b-thinking-2507",
      "complete",
    )).not.toThrow();
    expect(() => assertRegistryProviderMethodSupported(
      PROVIDER_CAPABILITY_REGISTRY,
      "alibaba",
      "qwen3-32b",
      "reasoning",
    )).toThrow(UnsupportedMethodError);
  });

  it("registers OpenAI gpt-4o as the bounded third provider without broad parity claims", () => {
    expect(listRegistrySupportedMethods(PROVIDER_CAPABILITY_REGISTRY, "openai", "gpt-4o"))
      .toEqual(["complete", "chat", "json_mode", "vision"]);
    expect(() => assertRegistryProviderMethodSupported(
      PROVIDER_CAPABILITY_REGISTRY,
      "openai",
      "gpt-4o",
      "complete",
    )).not.toThrow();
    expect(() => assertRegistryProviderMethodSupported(
      PROVIDER_CAPABILITY_REGISTRY,
      "openai",
      "gpt-4o",
      "embedding",
    )).toThrow(UnsupportedMethodError);
  });

  it("registers the three Claude API-key lane models for text generation only", () => {
    for (const modelId of ["claude-opus-5-5", "claude-sonnet-5-5", "claude-haiku-5-5"]) {
      expect(getProviderMethodContract(PROVIDER_CAPABILITY_REGISTRY, "claude", modelId)).toEqual({
        providerId: "claude",
        modelId,
        supportedMethods: ["complete", "chat"],
        defaultMethod: "complete",
        capabilityRef: `provider-capability/claude/${modelId}`,
      });
      expect(() => assertRegistryProviderMethodSupported(PROVIDER_CAPABILITY_REGISTRY, "claude", modelId, "complete")).not.toThrow();
      expect(() => assertRegistryProviderMethodSupported(PROVIDER_CAPABILITY_REGISTRY, "claude", modelId, "vision")).toThrow(UnsupportedMethodError);
    }
    expect(getProviderMethodContract(PROVIDER_CAPABILITY_REGISTRY, "claude", "claude-opus-4-1")).toBeNull();
  });

  it("registers the three Gemini API-key lane models for text generation only", () => {
    for (const modelId of ["gemini-4-carbon", "gemini-4-neon", "gemini-4-hydrogen"]) {
      expect(getProviderMethodContract(PROVIDER_CAPABILITY_REGISTRY, "gemini", modelId)).toEqual({
        providerId: "gemini",
        modelId,
        supportedMethods: ["complete", "chat"],
        defaultMethod: "complete",
        capabilityRef: `provider-capability/gemini/${modelId}`,
      });
      expect(() => assertRegistryProviderMethodSupported(PROVIDER_CAPABILITY_REGISTRY, "gemini", modelId, "complete")).not.toThrow();
      expect(() => assertRegistryProviderMethodSupported(PROVIDER_CAPABILITY_REGISTRY, "gemini", modelId, "vision")).toThrow(UnsupportedMethodError);
    }
    expect(getProviderMethodContract(PROVIDER_CAPABILITY_REGISTRY, "gemini", "gemini-2.5-flash")).toBeNull();
  });

  it("registers all bounded Alibaba free-quota LLM ledger models as chat candidates", () => {
    const alibaba = PROVIDER_CAPABILITY_REGISTRY.find((entry) => entry.providerId === "alibaba");
    expect(alibaba).toBeDefined();
    const registeredModelIds = new Set(alibaba?.models.map((model) => model.modelId));
    for (const ledgerEntry of ALIBABA_FREE_QUOTA_MODELS.filter(entry => entry.modelFamily === "text")) {
      expect(registeredModelIds.has(ledgerEntry.modelId)).toBe(true);
      expect(listRegistrySupportedMethods(
        PROVIDER_CAPABILITY_REGISTRY,
        "alibaba",
        ledgerEntry.modelId,
      )).toEqual(["complete", "chat"]);
      const contract = getProviderMethodContract(
        PROVIDER_CAPABILITY_REGISTRY,
        "alibaba",
        ledgerEntry.modelId,
      );
      expect(contract?.capabilityRef).toBe(`provider-capability/alibaba/${ledgerEntry.modelId}`);
    }
  });

  it("keeps Alibaba free-quota metadata bounded to the governed ledger reference", () => {
    const alibaba = PROVIDER_CAPABILITY_REGISTRY.find((entry) => entry.providerId === "alibaba");
    const currentText = alibaba?.models.find(
      (model): model is ProviderCapabilityModel => model.modelId === "qwen-flash-character",
    );
    expect(currentText?.metadata).toMatchObject({
      freeQuotaLedgerRef: ALIBABA_FREE_QUOTA_LEDGER_REFERENCE,
      expirationDate: "2027-02-09",
      stopOnExhaustAtCapture: true,
      defaultEndpointHost: "ws-pxgeef9hg5vwddtl.ap-southeast-1.maas.aliyuncs.com",
    });
    expect(currentText?.metadata?.claimBoundary).toContain("no provider parity");
    for (const [modelId, expirationDate] of [["qwen4-max", "2027-02-13"], ["glm-5.4", "2027-03-04"], ["decision-model", "2027-02-23"], ["qwen4-35b-a3b", "2027-03-04"]]) {
      expect(alibaba?.models.find((model): model is ProviderCapabilityModel => model.modelId === modelId)?.metadata).toMatchObject({
        freeQuotaLedgerRef: ALIBABA_FREE_QUOTA_LEDGER_REFERENCE, expirationDate, stopOnExhaustAtCapture: true,
      });
    }
  });

  it("classifies Alibaba free-quota model usability by expiration before live use", () => {
    expect(ALIBABA_T6_FREE_QUOTA_TARGET_MODEL).toBe("qwen3.7-flash");
    expect(ALIBABA_T6_FREE_QUOTA_TARGET_SNAPSHOT).toBe("qwen3.7-flash-2026-07-15");
    expect(getAlibabaFreeQuotaStatus(
      "qwen-flash-character",
      new Date("2026-11-11T00:00:00Z"),
    )).toBe("usable");
    expect(getAlibabaFreeQuotaStatus(
      "qwen-flash-character",
      new Date("2027-02-09T00:00:00Z"),
    )).toBe("expired");
    expect(getAlibabaFreeQuotaStatus(
      "unknown-model",
      new Date("2026-06-18T00:00:00Z"),
    )).toBe("unknown");
  });
});


it('adds only the native TypeSafe system_one method and preserves historical parity',()=>{
  const contract=getProviderMethodContract(PROVIDER_CAPABILITY_REGISTRY,'typesafe','jev-latest');
  expect(contract?.supportedMethods).toEqual(['system_one']);
  expect(contract?.defaultMethod).toBe('system_one');
  expect(REVIEW_CVF_PROVIDER_METHODS).not.toContain('system_one');
  expect(listRegistrySupportedMethods(PROVIDER_CAPABILITY_REGISTRY,'typesafe','jev-latest')).not.toContain('complete');
});


it("registers only the fixed OpenRouter System One candidate",()=>{
  expect(getProviderMethodContract(PROVIDER_CAPABILITY_REGISTRY,"openrouter","typesafe/jev-1.14")).toMatchObject({supportedMethods:["system_one"],defaultMethod:"system_one"});
  expect(getProviderMethodContract(PROVIDER_CAPABILITY_REGISTRY,"openrouter","typesafe/jev-1.14-20261014")).toBeNull();
  expect(()=>assertRegistryProviderMethodSupported(PROVIDER_CAPABILITY_REGISTRY,"openrouter","typesafe/jev-1.14","complete")).toThrow();
});
