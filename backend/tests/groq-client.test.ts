import { describe, expect, it } from "vitest";
import { z } from "zod";
import {
  GroqClient,
  PipelineError,
  RateLimitHttpError,
  type LLMCompletionRequest,
  type LLMTransport,
} from "../packages/pipeline/src/groq-client.js";

describe("GroqClient wrapper", () => {
  it("backs off on 429 using retry-after and falls back to small model", async () => {
    const modelsCalled: string[] = [];
    const sleeps: number[] = [];
    let rateLimitedNotified = 0;

    const transport: LLMTransport = {
      async complete(req: LLMCompletionRequest) {
        modelsCalled.push(req.model);
        if (modelsCalled.length === 1) {
          throw new RateLimitHttpError("429 Too Many Requests", 2500);
        }
        return {
          content: JSON.stringify({ ok: true }),
          totalTokens: 120,
        };
      },
    };

    const client = new GroqClient({
      transport,
      largeModel: "llama-70b",
      smallModel: "llama-8b",
      rpmLimit: 0,
      sleepFn: async (ms) => {
        sleeps.push(ms);
      },
      onRateLimited: () => {
        rateLimitedNotified += 1;
      },
    });

    const res = await client.completeStructured({
      tier: "large",
      schema: z.object({ ok: z.boolean() }),
      systemPrompt: "test",
      userPrompt: "test",
      temperature: 0.2,
    });

    expect(res.ok).toBe(true);
    expect(modelsCalled).toEqual(["llama-70b", "llama-8b"]);
    expect(sleeps).toEqual([2500]);
    expect(rateLimitedNotified).toBe(1);
    expect(client.totalTokensUsed).toBe(120);
  });

  it("repairs malformed JSON using the small model", async () => {
    let calls = 0;
    const transport: LLMTransport = {
      async complete() {
        calls += 1;
        if (calls === 1) {
          return { content: "{ bad json", totalTokens: 50 };
        }
        return { content: JSON.stringify({ count: 5 }), totalTokens: 40 };
      },
    };

    const client = new GroqClient({
      transport,
      rpmLimit: 0,
      sleepFn: async () => undefined,
    });

    const data = await client.completeStructured({
      tier: "large",
      schema: z.object({ count: z.number() }),
      systemPrompt: "sys",
      userPrompt: "usr",
      temperature: 0.2,
    });

    expect(data.count).toBe(5);
    expect(calls).toBe(2);
    expect(client.totalTokensUsed).toBe(90);
  });

  it("enforces per-run token budget", async () => {
    const transport: LLMTransport = {
      async complete() {
        return { content: JSON.stringify({ ok: true }), totalTokens: 500 };
      },
    };

    const client = new GroqClient({
      transport,
      maxTokensPerRun: 400,
      rpmLimit: 0,
    });

    await client.completeStructured({
      tier: "small",
      schema: z.object({ ok: z.boolean() }),
      systemPrompt: "s",
      userPrompt: "u",
      temperature: 0.2,
    });

    await expect(
      client.completeStructured({
        tier: "small",
        schema: z.object({ ok: z.boolean() }),
        systemPrompt: "s",
        userPrompt: "u",
        temperature: 0.2,
      })
    ).rejects.toBeInstanceOf(PipelineError);
  });
});
