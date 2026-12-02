import crypto from "node:crypto";

const DEFAULT_TTL_MS = 60 * 60 * 1000; // 1 hour

function getSecret(): string {
  const secret = process.env.CALLBACK_SECRET;
  if (!secret) {
    throw new Error("CALLBACK_SECRET is not configured");
  }
  return secret;
}

export function signCallbackToken(
  runId: string,
  ttlMs: number = DEFAULT_TTL_MS
): string {
  const exp = Date.now() + ttlMs;
  const payload = `${runId}.${exp}`;
  const sig = crypto
    .createHmac("sha256", getSecret())
    .update(payload)
    .digest("hex");
  return `${payload}.${sig}`;
}

export function verifyCallbackToken(
  token: string,
  expectedRunId: string
): { valid: boolean; reason?: string } {
  const parts = token.split(".");
  if (parts.length !== 3) {
    return { valid: false, reason: "Malformed token" };
  }
  const [runId, expStr, providedSig] = parts;
  if (!runId || !expStr || !providedSig) {
    return { valid: false, reason: "Incomplete token" };
  }
  if (runId !== expectedRunId) {
    return { valid: false, reason: "Run ID mismatch" };
  }
  const exp = Number(expStr);
  if (!Number.isFinite(exp) || Date.now() > exp) {
    return { valid: false, reason: "Token expired" };
  }

  const payload = `${runId}.${expStr}`;
  const expectedSig = crypto
    .createHmac("sha256", getSecret())
    .update(payload)
    .digest("hex");

  const providedBuf = Buffer.from(providedSig, "hex");
  const expectedBuf = Buffer.from(expectedSig, "hex");
  if (
    providedBuf.length !== expectedBuf.length ||
    !crypto.timingSafeEqual(providedBuf, expectedBuf)
  ) {
    return { valid: false, reason: "Invalid signature" };
  }

  return { valid: true };
}
