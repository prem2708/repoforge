import Groq from "groq-sdk";
import type { z } from "zod";

export type ModelTier = "large" | "small";

export interface LLMCompletionRequest {
  model: string;
  systemPrompt: string;
  userPrompt: string;
  temperature: number;
  maxTokens?: number;
}

export interface LLMCompletionResponse {
  content: string;
  totalTokens: number;
}

export interface LLMTransport {
  complete(req: LLMCompletionRequest): Promise<LLMCompletionResponse>;
}

export class RateLimitHttpError extends Error {
  constructor(
    message: string,
    public readonly retryAfterMs?: number
  ) {
    super(message);
    this.name = "RateLimitHttpError";
  }
}

export class PipelineError extends Error {
  constructor(
    public readonly code: "RATE_LIMITED" | "INVALID_LLM_OUTPUT" | "INTERNAL",
    message: string
  ) {
    super(message);
    this.name = "PipelineError";
  }
}

class GroqSdkTransport implements LLMTransport {
  private readonly client: Groq;

  constructor(apiKey: string) {
    this.client = new Groq({ apiKey });
  }

  async complete(req: LLMCompletionRequest): Promise<LLMCompletionResponse> {
    const maxTokens = Math.min(Math.max(req.maxTokens ?? 2048, 1200), 2500);
    const callApi = async (useJsonFormat: boolean) =>
      this.client.chat.completions.create({
        model: req.model,
        temperature: req.temperature,
        max_tokens: maxTokens,
        ...(useJsonFormat ? { response_format: { type: "json_object" as const } } : {}),
        messages: [
          { role: "system", content: req.systemPrompt },
          { role: "user", content: req.userPrompt },
        ],
      });

    try {
      let response;
      try {
        response = await callApi(true);
      } catch (innerErr: unknown) {
        const ie = innerErr as { status?: number; message?: string };
        if (
          ie?.status === 400 &&
          ie?.message?.includes("json_validate_failed")
        ) {
          response = await callApi(false);
        } else {
          throw innerErr;
        }
      }

      const content = response.choices[0]?.message?.content ?? "{}";
      const totalTokens =
        response.usage?.total_tokens ??
        estimateTokens(req.systemPrompt + req.userPrompt + content);
      return { content, totalTokens };
    } catch (err: unknown) {
      const e = err as {
        status?: number;
        headers?: Record<string, string> | { get?: (k: string) => string | null };
        message?: string;
      };
      const isTpmLimit413 =
        e?.status === 413 &&
        (e.message?.includes("rate_limit_exceeded") ||
          e.message?.includes("tokens per minute"));
      if (e?.status === 429 || isTpmLimit413) {
        let retryAfterHeader: string | null | undefined;
        if (e.headers && typeof (e.headers as { get?: unknown }).get === "function") {
          retryAfterHeader = (e.headers as { get: (k: string) => string | null }).get(
            "retry-after"
          );
        } else if (e.headers && typeof e.headers === "object") {
          retryAfterHeader = (e.headers as Record<string, string>)["retry-after"];
        }
        const retrySec = retryAfterHeader ? Number(retryAfterHeader) : NaN;
        const retryAfterMs =
          Number.isFinite(retrySec) && retrySec > 0
            ? retrySec * 1000
            : isTpmLimit413
              ? 12_000
              : undefined;
        throw new RateLimitHttpError(
          e.message ?? "Groq rate limit exceeded",
          retryAfterMs
        );
      }
      throw err;
    }
  }
}

export function estimateTokens(text: string): number {
  return Math.ceil(text.length / 4);
}

export function extractJsonSubstring(raw: string): string {
  const trimmed = raw.trim();
  const fenced = /```(?:json)?\s*([\s\S]*?)```/i.exec(trimmed);
  if (fenced && fenced[1]) {
    return fenced[1].trim();
  }
  const firstBrace = trimmed.indexOf("{");
  const lastBrace = trimmed.lastIndexOf("}");
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    return trimmed.slice(firstBrace, lastBrace + 1);
  }
  return trimmed;
}

export interface GroqClientOptions {
  apiKey?: string;
  transport?: LLMTransport;
  largeModel?: string;
  smallModel?: string;
  maxTokensPerRun?: number;
  rpmLimit?: number;
  tpmLimit?: number;
  maxRateLimitRetries?: number;
  baseBackoffMs?: number;
  sleepFn?: (ms: number) => Promise<void>;
  onRateLimited?: (info: { retryInMs: number; attempt: number }) => Promise<void> | void;
}

export class GroqClient {
  private readonly transport: LLMTransport;
  private readonly largeModel: string;
  private readonly smallModel: string;
  private readonly maxTokensPerRun: number;
  private readonly tpmLimit: number;
  private readonly minIntervalMs: number;
  private readonly maxRateLimitRetries: number;
  private readonly baseBackoffMs: number;
  private readonly sleepFn: (ms: number) => Promise<void>;
  private readonly onRateLimited?: GroqClientOptions["onRateLimited"];

  private tokensUsed = 0;
  private lastRequestAt = 0;
  private queue: Promise<void> = Promise.resolve();
  private largeModelExhausted = false;
  private tpmWindow: Array<{ ts: number; tokens: number }> = [];

  constructor(options: GroqClientOptions = {}) {
    if (options.transport) {
      this.transport = options.transport;
    } else {
      const apiKey = options.apiKey ?? process.env.GROQ_API_KEY;
      if (!apiKey) {
        throw new Error("GROQ_API_KEY is required when no custom transport is provided.");
      }
      this.transport = new GroqSdkTransport(apiKey);
    }

    this.largeModel =
      options.largeModel ??
      process.env.GROQ_LARGE_MODEL ??
      "openai/gpt-oss-120b";
    this.smallModel =
      options.smallModel ??
      process.env.GROQ_SMALL_MODEL ??
      "openai/gpt-oss-20b";
    this.maxTokensPerRun =
      options.maxTokensPerRun ??
      Number(process.env.GROQ_MAX_TOKENS_PER_RUN ?? 100_000);
    this.tpmLimit =
      options.tpmLimit ??
      (options.transport ? 0 : Number(process.env.GROQ_TPM_LIMIT ?? 7200));
    const rpm = options.rpmLimit ?? Number(process.env.GROQ_RPM_LIMIT ?? 60);
    this.minIntervalMs = rpm > 0 ? Math.min(400, Math.ceil(60_000 / rpm)) : 0;
    this.maxRateLimitRetries = options.maxRateLimitRetries ?? 4;
    this.baseBackoffMs = options.baseBackoffMs ?? 1000;
    this.sleepFn =
      options.sleepFn ??
      ((ms: number) => new Promise((resolve) => setTimeout(resolve, ms)));
    this.onRateLimited = options.onRateLimited;
  }

  get totalTokensUsed(): number {
    return this.tokensUsed;
  }

  get remainingTokenBudget(): number {
    return Math.max(0, this.maxTokensPerRun - this.tokensUsed);
  }

  private reserveStartSlot(estimatedTokens: number): Promise<void> {
    const slot = this.queue.then(async () => {
      if (this.minIntervalMs > 0) {
        const waitMs = Math.max(0, this.lastRequestAt + this.minIntervalMs - Date.now());
        if (waitMs > 0) {
          await this.sleepFn(waitMs);
        }
      }

      if (this.tpmLimit > 0 && estimatedTokens > 0) {
        const now = Date.now();
        this.tpmWindow = this.tpmWindow.filter((e) => now - e.ts < 62_000);
        const usedInWindow = this.tpmWindow.reduce((sum, e) => sum + e.tokens, 0);
        if (usedInWindow + estimatedTokens > this.tpmLimit && this.tpmWindow.length > 0) {
          const oldest = this.tpmWindow[0];
          const waitForWindowMs = Math.max(1000, oldest.ts + 62_000 - now);
          await this.sleepFn(waitForWindowMs);
          const after = Date.now();
          this.tpmWindow = this.tpmWindow.filter((e) => after - e.ts < 62_000);
        }
      }

      this.lastRequestAt = Date.now();
    });
    this.queue = slot.catch(() => undefined);
    return slot;
  }

  private resolveModel(tier: ModelTier): string {
    if (tier === "large" && !this.largeModelExhausted) {
      return this.largeModel;
    }
    return this.smallModel;
  }

  private async executeWithBackoff(
    tier: ModelTier,
    req: Omit<LLMCompletionRequest, "model">
  ): Promise<LLMCompletionResponse> {
    if (this.tokensUsed >= this.maxTokensPerRun) {
      throw new PipelineError(
        "RATE_LIMITED",
        `Per-run token budget of ${this.maxTokensPerRun} tokens exhausted.`
      );
    }

    const estPromptTokens = estimateTokens(req.systemPrompt + req.userPrompt);
    const estTotal = estPromptTokens + Math.min(req.maxTokens ?? 1800, 2200);

    let activeTier = tier;
    for (let attempt = 0; attempt <= this.maxRateLimitRetries; attempt++) {
      await this.reserveStartSlot(estTotal);
      const model = this.resolveModel(activeTier);
      try {
        const res = await this.transport.complete({ ...req, model });
        this.tokensUsed += res.totalTokens;
        this.tpmWindow.push({ ts: Date.now(), tokens: res.totalTokens });
        return res;
      } catch (err) {
        if (err instanceof RateLimitHttpError) {
          if (activeTier === "large" && !this.largeModelExhausted) {
            this.largeModelExhausted = true;
            activeTier = "small";
          }

          if (attempt >= this.maxRateLimitRetries) {
            throw new PipelineError(
              "RATE_LIMITED",
              "Groq rate limit persisted across all retry attempts."
            );
          }

          const delayMs =
            err.retryAfterMs ?? this.baseBackoffMs * Math.pow(2, attempt);
          if (this.onRateLimited) {
            await this.onRateLimited({ retryInMs: delayMs, attempt: attempt + 1 });
          }
          await this.sleepFn(delayMs);
          continue;
        }
        throw err;
      }
    }

    throw new PipelineError("RATE_LIMITED", "Rate limit retries exhausted.");
  }

  /**
   * Calls Groq and validates the JSON response against a Zod schema.
   * Performs JSON repair via the small model and retries up to maxSchemaRetries (default 2).
   */
  async completeStructured<T>(params: {
    tier: ModelTier;
    schema: z.ZodType<T, z.ZodTypeDef, unknown>;
    systemPrompt: string;
    userPrompt: string;
    temperature: number;
    maxTokens?: number;
    maxSchemaRetries?: number;
  }): Promise<T> {
    const maxRetries = params.maxSchemaRetries ?? 2;
    let lastRaw = "";
    let lastError = "";

    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      const prompt =
        attempt === 0
          ? params.userPrompt
          : `${params.userPrompt}\n\nPrevious output failed validation (${lastError}). Fix the JSON to strictly match the required schema.`;

      const res = await this.executeWithBackoff(
        attempt === 0 ? params.tier : "small",
        {
          systemPrompt:
            params.systemPrompt +
            "\nReturn ONLY valid JSON matching the requested schema. Never include markdown prose outside JSON.",
          userPrompt: prompt,
          temperature: attempt === 0 ? params.temperature : 0.1,
          maxTokens: params.maxTokens,
        }
      );

      lastRaw = res.content;
      const extracted = extractJsonSubstring(lastRaw);
      try {
        const parsed = JSON.parse(extracted);
        const validated = params.schema.safeParse(parsed);
        if (validated.success) {
          return validated.data;
        }
        lastError = validated.error.issues
          .map((i) => `${i.path.join(".")}: ${i.message}`)
          .join("; ");
      } catch (jsonErr) {
        lastError =
          jsonErr instanceof Error ? jsonErr.message : "Invalid JSON syntax";
      }

      // Attempt fast JSON repair once before full retry
      if (attempt < maxRetries) {
        try {
          const repairRes = await this.executeWithBackoff("small", {
            systemPrompt:
              "You repair malformed JSON into valid JSON matching the error description. Return ONLY valid JSON.",
            userPrompt: `Validation error: ${lastError}\n\nMalformed JSON:\n${extracted.slice(0, 6000)}`,
            temperature: 0.0,
            maxTokens: params.maxTokens,
          });
          const repairedExtracted = extractJsonSubstring(repairRes.content);
          const repairedParsed = JSON.parse(repairedExtracted);
          const repairedValidated = params.schema.safeParse(repairedParsed);
          if (repairedValidated.success) {
            return repairedValidated.data;
          }
          lastError = repairedValidated.error.issues
            .map((i) => `${i.path.join(".")}: ${i.message}`)
            .join("; ");
        } catch {
          // Continue to next loop attempt
        }
      }
    }

    throw new PipelineError(
      "INVALID_LLM_OUTPUT",
      `Failed to produce schema-valid JSON after ${maxRetries + 1} attempts: ${lastError}`
    );
  }
}
