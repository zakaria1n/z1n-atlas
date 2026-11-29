import { afterEach, expect, it, vi } from "vitest";
import { externalDevAgentEnabled } from "./external-dev-agent";

afterEach(() => vi.unstubAllEnvs());

it("does not override an explicitly selected Gemini provider", () => {
  vi.stubEnv("NODE_ENV", "development");
  vi.stubEnv("ENABLE_DEV_LLM_KEYS", "true");
  vi.stubEnv("DEV_AGENT_BRIDGE_PATH", "test-bridge");
  vi.stubEnv("AI_DEFAULT_PROVIDER", "google");
  expect(externalDevAgentEnabled()).toBe(false);
  vi.stubEnv("AI_DEFAULT_PROVIDER", "");
  expect(externalDevAgentEnabled()).toBe(true);
});
