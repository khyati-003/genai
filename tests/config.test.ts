import { describe, expect, it } from "bun:test";
import { loadConfig } from "../server/config";

describe("environment configuration", () => {
  it("uses local defaults with no environment at all", () => {
    const config = loadConfig({});
    expect(config.port).toBe(8787);
    expect(config.ollamaBaseUrl).toBe("http://127.0.0.1:11434");
    expect(config.ollamaModel).toBe("llama3.2");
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
    expect(loadConfig({ OLLAMA_MODEL: "qwen2.5:7b" }).ollamaModel).toBe("qwen2.5:7b");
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
