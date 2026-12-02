import { describe, expect, it, beforeAll } from "vitest";
import { signCallbackToken, verifyCallbackToken } from "../lib/callback-token";

describe("HMAC callback token verification", () => {
  beforeAll(() => {
    process.env.CALLBACK_SECRET = "test-secret-32-chars-minimum-12345";
  });

  it("verifies a validly signed token for the matching runId", () => {
    const token = signCallbackToken("run_abc123", 60_000);
    const result = verifyCallbackToken(token, "run_abc123");
    expect(result.valid).toBe(true);
  });

  it("rejects token for a different runId", () => {
    const token = signCallbackToken("run_abc123", 60_000);
    const result = verifyCallbackToken(token, "run_other");
    expect(result.valid).toBe(false);
  });

  it("rejects expired or tampered tokens", () => {
    const expired = signCallbackToken("run_abc123", -1000);
    expect(verifyCallbackToken(expired, "run_abc123").valid).toBe(false);

    const valid = signCallbackToken("run_abc123", 60_000);
    const tampered = valid.slice(0, -4) + "ffff";
    expect(verifyCallbackToken(tampered, "run_abc123").valid).toBe(false);
  });
});
