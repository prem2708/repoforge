export interface Env {
  BACKEND_WORKER_SECRET: string;
  GITHUB_DISPATCH_TOKEN: string;
  RUNNER_REPO: string;
  RUNNER_WORKFLOW_FILE?: string;
  MAINTENANCE_WORKFLOW_FILE?: string;
  RUNNER_REF?: string;
  GROQ_API_KEY?: string;
  ALLOWED_ORIGIN?: string;
}

interface DispatchRequestBody {
  runId: string;
  repoUrl: string;
  commitSha?: string;
  branch?: string;
  testCommand?: string;
  overrideBaseline?: boolean;
  mode?: "full" | "regenerate_task";
  regenerateOrdinal?: number;
  regenerateReason?: string;
  callbackUrl?: string;
  callbackToken?: string;
}

function json(data: unknown, status = 200, corsOrigin = "*"): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Access-Control-Allow-Origin": corsOrigin,
      "Access-Control-Allow-Headers": "Content-Type, Authorization",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    },
  });
}

function timingSafeEqual(a: string, b: string): boolean {
  const enc = new TextEncoder();
  const bufA = enc.encode(a);
  const bufB = enc.encode(b);
  if (bufA.length !== bufB.length) return false;
  let diff = 0;
  for (let i = 0; i < bufA.length; i++) {
    diff |= bufA[i] ^ bufB[i];
  }
  return diff === 0;
}

function isAuthorized(req: Request, env: Env): boolean {
  const secret = env.BACKEND_WORKER_SECRET;
  if (!secret) return false;
  const auth = req.headers.get("authorization") ?? "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7).trim() : "";
  return Boolean(token) && timingSafeEqual(token, secret);
}

async function triggerGitHubWorkflow(
  env: Env,
  workflowFile: string,
  inputs: Record<string, string>
): Promise<Response> {
  const ref = env.RUNNER_REF || "main";
  return fetch(
    `https://api.github.com/repos/${env.RUNNER_REPO}/actions/workflows/${workflowFile}/dispatches`,
    {
      method: "POST",
      headers: {
        Accept: "application/vnd.github+json",
        Authorization: `Bearer ${env.GITHUB_DISPATCH_TOKEN}`,
        "X-GitHub-Api-Version": "2022-11-28",
        "User-Agent": "RepoForge-Cloudflare-Worker",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ ref, inputs }),
    }
  );
}

const worker: ExportedHandler<Env> = {
  async fetch(req: Request, env: Env): Promise<Response> {
    const corsOrigin = env.ALLOWED_ORIGIN || "*";
    const url = new URL(req.url);

    if (req.method === "OPTIONS") {
      return new Response(null, {
        status: 204,
        headers: {
          "Access-Control-Allow-Origin": corsOrigin,
          "Access-Control-Allow-Headers": "Content-Type, Authorization",
          "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
        },
      });
    }

    if ((url.pathname === "/" || url.pathname === "/health") && req.method === "GET") {
      return json(
        {
          ok: true,
          service: "repoforge-backend",
          runtime: "cloudflare-worker",
          runnerConfigured: Boolean(env.GITHUB_DISPATCH_TOKEN && env.RUNNER_REPO),
          endpoints: ["GET /health", "POST /dispatch", "POST /ai/prompt-guard"],
        },
        200,
        corsOrigin
      );
    }

    if (url.pathname === "/dispatch" && req.method === "POST") {
      if (!isAuthorized(req, env)) {
        return json(
          { error: { code: "UNAUTHORIZED", message: "Invalid worker bearer token" } },
          401,
          corsOrigin
        );
      }

      if (!env.GITHUB_DISPATCH_TOKEN || !env.RUNNER_REPO) {
        return json(
          {
            error: {
              code: "INTERNAL",
              message:
                "Cloudflare Worker missing GITHUB_DISPATCH_TOKEN or RUNNER_REPO secrets.",
            },
          },
          500,
          corsOrigin
        );
      }

      let body: DispatchRequestBody;
      try {
        body = (await req.json()) as DispatchRequestBody;
      } catch {
        return json(
          { error: { code: "VALIDATION_ERROR", message: "Invalid JSON body" } },
          400,
          corsOrigin
        );
      }

      if (!body.runId || !body.repoUrl) {
        return json(
          {
            error: {
              code: "VALIDATION_ERROR",
              message: "runId and repoUrl are required",
            },
          },
          400,
          corsOrigin
        );
      }

      const workflowFile = env.RUNNER_WORKFLOW_FILE || "pipeline.yml";
      const ghRes = await triggerGitHubWorkflow(env, workflowFile, {
        runId: body.runId,
        repoUrl: body.repoUrl,
        commitSha: body.commitSha ?? "",
        branch: body.branch ?? "",
        testCommand: body.testCommand ?? "",
        overrideBaseline: String(Boolean(body.overrideBaseline)),
        mode: body.mode ?? "full",
        regenerateOrdinal:
          body.regenerateOrdinal !== undefined ? String(body.regenerateOrdinal) : "",
        regenerateReason: body.regenerateReason ?? "",
        callbackUrl: body.callbackUrl ?? "",
        callbackToken: body.callbackToken ?? "",
      });

      if (!ghRes.ok) {
        const errText = await ghRes.text().catch(() => "");
        return json(
          {
            error: {
              code: "INTERNAL",
              message: `GitHub workflow_dispatch failed (${ghRes.status}): ${errText}`,
            },
          },
          502,
          corsOrigin
        );
      }

      return json({ dispatched: true, via: "cloudflare-worker", runId: body.runId }, 202, corsOrigin);
    }

    if (url.pathname === "/ai/prompt-guard" && req.method === "POST") {
      if (!isAuthorized(req, env)) {
        return json(
          { error: { code: "UNAUTHORIZED", message: "Invalid worker bearer token" } },
          401,
          corsOrigin
        );
      }
      if (!env.GROQ_API_KEY) {
        return json(
          { error: { code: "INTERNAL", message: "GROQ_API_KEY not configured on worker" } },
          500,
          corsOrigin
        );
      }

      const { text } = (await req.json().catch(() => ({ text: "" }))) as { text?: string };
      const groqRes = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${env.GROQ_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: "meta-llama/llama-prompt-guard-2-86m",
          messages: [{ role: "user", content: (text ?? "").slice(0, 1200) }],
        }),
      });
      const data = await groqRes.json();
      return json(data, groqRes.status, corsOrigin);
    }

    return json(
      { error: { code: "NOT_FOUND", message: "Route not found" } },
      404,
      corsOrigin
    );
  },

  async scheduled(_controller: ScheduledController, env: Env): Promise<void> {
    if (!env.GITHUB_DISPATCH_TOKEN || !env.RUNNER_REPO) return;
    const workflowFile = env.MAINTENANCE_WORKFLOW_FILE || "maintenance.yml";
    await triggerGitHubWorkflow(env, workflowFile, {});
  },
};

export default worker;
