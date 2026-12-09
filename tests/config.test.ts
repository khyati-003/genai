import { describe, expect, it } from "bun:test";
import { loadConfig } from "../server/config";

describe("environment configuration", () => {
  it("uses local defaults with no environment at all", () => {
    const config = loadConfig({});
    expect(config.port).toBe(8787);
    expect(config.llmProvider).toBe("ollama");
    expect(config.llmBaseUrl).toBe("http://127.0.0.1:11434");
    expect(config.llmModel).toBe("llama3.2");
    expect(config.llmApiKey).toBeUndefined();
    expect(config.travelApiBaseUrl).toBeUndefined();
    expect(config.travelApiBookingEnabled).toBe(false);
  });

  it("binds to loopback by default and allows an explicit host", () => {
    expect(loadConfig({}).host).toBe("127.0.0.1");
    expect(loadConfig({ MERIDIAN_HOST: "0.0.0.0" }).host).toBe("0.0.0.0");
    expect(() => loadConfig({ MERIDIAN_HOST: "http://evil" })).toThrow(/MERIDIAN_HOST/);
  });

  it("ignores an ambient PORT=0 but honours an explicit valid PORT", () => {
    expect(loadConfig({ PORT: "0" }).port).toBe(8787);
    expect(loadConfig({ PORT: "3000" }).port).toBe(3000);
    expect(loadConfig({ MERIDIAN_PORT: "9000", PORT: "0" }).port).toBe(9000);
  });

  it("reads the model name from the environment, never hard-coded", () => {
    expect(loadConfig({ OLLAMA_MODEL: "qwen2.5:7b" }).llmModel).toBe("qwen2.5:7b");
    expect(loadConfig({ LLM_MODEL: "llama3.1:8b" }).llmModel).toBe("llama3.1:8b");
  });

  it("supports an authenticated OpenAI-compatible endpoint", () => {
    const config = loadConfig({
      LLM_PROVIDER: "openai",
      LLM_BASE_URL: "https://models.example.test/v1",
      LLM_MODEL: "small-model",
      LLM_API_KEY: "test-key-value",
    });
    expect(config.llmProvider).toBe("openai");
    expect(config.llmBaseUrl).toBe("https://models.example.test/v1");
    expect(config.llmModel).toBe("small-model");
    expect(config.llmApiKey).toBe("test-key-value");
  });

  it("refuses an OpenAI provider without a base URL, model or key", () => {
    expect(() => loadConfig({ LLM_PROVIDER: "openai" })).toThrow(
      /LLM_BASE_URL, LLM_MODEL, LLM_API_KEY required/,
    );
  });

  it("accepts an optional bearer key for a protected Ollama endpoint", () => {
    expect(loadConfig({ OLLAMA_API_KEY: "proxy-token" }).llmApiKey).toBe("proxy-token");
  });

  it("fails without echoing secret values when the config is invalid", () => {
    let message = "";
    try {
      loadConfig({ OLLAMA_BASE_URL: "file:///etc/passwd", TRAVEL_API_KEY: "super-secret-key" });
    } catch (error) {
      message = error instanceof Error ? error.message : String(error);
    }
    expect(message).toContain("OLLAMA_BASE_URL");
    expect(message).not.toContain("super-secret-key");
  });

  it("marks the live adapter as unconfigured by default", () => {
    const config = loadConfig({ TRAVEL_API_BASE_URL: "", TRAVEL_API_KEY: "" });
    expect(config.travelApiBaseUrl).toBeUndefined();
    expect(config.travelApiKey).toBeUndefined();
  });
});
