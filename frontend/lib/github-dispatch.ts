import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { signCallbackToken } from "./callback-token";
import { prisma } from "./prisma";

export interface DispatchPipelineInput {
  runId: string;
  repoUrl: string;
  commitSha?: string;
  branch?: string;
  testCommand?: string;
  overrideBaseline?: boolean;
  mode?: "full" | "regenerate_task";
  regenerateOrdinal?: number;
  regenerateReason?: string;
}

function isPlaceholder(value: string | undefined): boolean {
  if (!value) return true;
  const trimmed = value.trim();
  return (
    trimmed === "" ||
    trimmed.includes("...") ||
    trimmed.startsWith("your-org/") ||
    trimmed.startsWith("replace-with-")
  );
}

function buildMinimalSandboxSpawnEnv(extra: Record<string, string>): NodeJS.ProcessEnv {
  const allowedKeys = [
    "PATH",
    "Path",
    "HOME",
    "USERPROFILE",
    "SYSTEMROOT",
    "SystemRoot",
    "COMSPEC",
    "ComSpec",
    "TEMP",
    "TMP",
    "TMPDIR",
    "APPDATA",
    "LOCALAPPDATA",
    "PATHEXT",
  ];
  const clean: Record<string, string | undefined> = { NODE_ENV: "test" };
  for (const k of allowedKeys) {
    if (process.env[k] !== undefined) clean[k] = process.env[k];
  }
  return { ...clean, ...extra } as NodeJS.ProcessEnv;
}

function spawnNodeScript(
  scriptPath: string,
  cwd: string,
  env: NodeJS.ProcessEnv
): Promise<{ code: number; stderr: string }> {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, [scriptPath], {
      cwd,
      env,
      stdio: ["ignore", "pipe", "pipe"],
    });

    let stderr = "";
    child.stdout?.on("data", (chunk: Buffer) => {
      console.log(`[local-runner] ${chunk.toString("utf8").trimEnd()}`);
    });
    child.stderr?.on("data", (chunk: Buffer) => {
      const text = chunk.toString("utf8");
      stderr = (stderr + text).slice(-4000);
      console.error(`[local-runner] ${text.trimEnd()}`);
    });
    child.on("close", (code) => resolve({ code: code ?? 1, stderr }));
    child.on("error", (err) => resolve({ code: 1, stderr: err.message }));
  });
}

async function runLocalRunnerBackground(input: DispatchPipelineInput): Promise<void> {
  const backendDir = path.resolve(process.cwd(), "../backend");
  const sandboxCli = path.join(backendDir, "packages/sandbox/dist/cli.js");
  const pipelineCli = path.join(backendDir, "packages/pipeline/dist/cli.js");

  if (!fs.existsSync(sandboxCli) || !fs.existsSync(pipelineCli)) {
    throw new Error(
      `Local runner build artifacts not found in ${backendDir}. Run "npm run build" in backend/.`
    );
  }

  const artifactsDir = path.join(os.tmpdir(), `repoforge-artifacts-${input.runId}`);

  // Fire-and-forget background sequence so POST /api/runs returns immediately
  void (async () => {
    try {
      const sandboxRes = await spawnNodeScript(
        sandboxCli,
        backendDir,
        buildMinimalSandboxSpawnEnv({
          REPO_URL: input.repoUrl,
          COMMIT_SHA: input.commitSha ?? "",
          BRANCH: input.branch ?? "",
          TEST_COMMAND: input.testCommand ?? "",
          ARTIFACTS_DIR: artifactsDir,
        })
      );

      const reportPath = path.join(artifactsDir, "sandbox-report.json");
      if (!fs.existsSync(reportPath)) {
        throw new Error(
          `Sandbox exited with code ${sandboxRes.code} without producing sandbox-report.json: ${sandboxRes.stderr}`
        );
      }

      const callbackSecret = process.env.CALLBACK_SECRET;
      const appBaseUrl = process.env.APP_BASE_URL ?? "";
      const canCallback = !isPlaceholder(callbackSecret) && Boolean(appBaseUrl);

      const pipelineRes = await spawnNodeScript(pipelineCli, backendDir, {
        ...process.env,
        RUN_ID: input.runId,
        OVERRIDE_BASELINE: String(Boolean(input.overrideBaseline)),
        PIPELINE_MODE: input.mode ?? "full",
        REGENERATE_ORDINAL:
          input.regenerateOrdinal !== undefined
            ? String(input.regenerateOrdinal)
            : "",
        REGENERATE_REASON: input.regenerateReason ?? "",
        ARTIFACTS_DIR: artifactsDir,
        ...(canCallback
          ? {
              CALLBACK_URL: `${appBaseUrl.replace(/\/$/, "")}/api/internal/runs/${input.runId}/callback`,
              CALLBACK_TOKEN: signCallbackToken(input.runId),
            }
          : {}),
      });

      if (pipelineRes.code !== 0) {
        await prisma.run
          .updateMany({
            where: {
              id: input.runId,
              status: { in: ["QUEUED", "RUNNING", "RATE_LIMITED"] },
            },
            data: {
              status: "FAILED",
              errorCode: "INTERNAL",
              errorMessage:
                pipelineRes.stderr || `Pipeline exited with code ${pipelineRes.code}`,
              completedAt: new Date(),
            },
          })
          .catch(() => undefined);
      }
    } catch (err) {
      await prisma.run
        .update({
          where: { id: input.runId },
          data: {
            status: "FAILED",
            errorCode: "INTERNAL",
            errorMessage: err instanceof Error ? err.message : String(err),
            completedAt: new Date(),
          },
        })
        .catch(() => undefined);
    } finally {
      await fs.promises
        .rm(artifactsDir, { recursive: true, force: true })
        .catch(() => undefined);
    }
  })();
}

export async function dispatchRunnerWorkflow(
  input: DispatchPipelineInput
): Promise<{ dispatched: boolean; mode: "cloudflare" | "github" | "local" }> {
  const workerUrl =
    process.env.BACKEND_WORKER_URL ||
    "https://repoforge.preminnovator2708.workers.dev";
  const workerSecret = process.env.BACKEND_WORKER_SECRET;
  const appBaseUrl = process.env.APP_BASE_URL ?? "";

  const callbackToken =
    !isPlaceholder(process.env.CALLBACK_SECRET) && appBaseUrl
      ? signCallbackToken(input.runId)
      : "";
  const callbackUrl =
    callbackToken && appBaseUrl
      ? `${appBaseUrl.replace(/\/$/, "")}/api/internal/runs/${input.runId}/callback`
      : "";

  // 1. Prefer Cloudflare Worker backend gateway when configured
  if (!isPlaceholder(workerUrl) && !isPlaceholder(workerSecret)) {
    const endpoint = `${workerUrl.replace(/\/$/, "")}/dispatch`;
    const res = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${workerSecret}`,
      },
      body: JSON.stringify({
        runId: input.runId,
        repoUrl: input.repoUrl,
        commitSha: input.commitSha,
        branch: input.branch,
        testCommand: input.testCommand,
        overrideBaseline: input.overrideBaseline,
        mode: input.mode ?? "full",
        regenerateOrdinal: input.regenerateOrdinal,
        regenerateReason: input.regenerateReason,
        callbackUrl,
        callbackToken,
      }),
    });

    if (!res.ok) {
      const body = await res.text().catch(() => "");
      throw new Error(
        `Cloudflare Worker dispatch failed (${res.status}): ${body}`
      );
    }

    return { dispatched: true, mode: "cloudflare" };
  }

  // 2. Direct GitHub Actions workflow_dispatch fallback
  const token = process.env.GITHUB_DISPATCH_TOKEN;
  const runnerRepo = process.env.RUNNER_REPO;
  const workflowFile = process.env.RUNNER_WORKFLOW_FILE ?? "pipeline.yml";
  const ref = process.env.RUNNER_REF ?? "main";

  const remoteConfigured = !isPlaceholder(token) && !isPlaceholder(runnerRepo);

  if (!remoteConfigured) {
    if (process.env.NODE_ENV !== "production") {
      console.info(
        `[dispatch] Remote backend not configured; running local ../backend pipeline for run ${input.runId}.`
      );
      await runLocalRunnerBackground(input);
      return { dispatched: true, mode: "local" };
    }
    const missing: string[] = [];
    if (isPlaceholder(workerSecret)) missing.push("BACKEND_WORKER_SECRET");
    if (isPlaceholder(workerUrl)) missing.push("BACKEND_WORKER_URL");
    throw new Error(
      `Missing ${missing.join(", ")} in Vercel Environment Variables (redeploy after adding).`
    );
  }

  const response = await fetch(
    `https://api.github.com/repos/${runnerRepo}/actions/workflows/${workflowFile}/dispatches`,
    {
      method: "POST",
      headers: {
        Accept: "application/vnd.github+json",
        Authorization: `Bearer ${token}`,
        "X-GitHub-Api-Version": "2022-11-28",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        ref,
        inputs: {
          runId: input.runId,
          repoUrl: input.repoUrl,
          commitSha: input.commitSha ?? "",
          branch: input.branch ?? "",
          testCommand: input.testCommand ?? "",
          overrideBaseline: String(Boolean(input.overrideBaseline)),
          mode: input.mode ?? "full",
          regenerateOrdinal:
            input.regenerateOrdinal !== undefined
              ? String(input.regenerateOrdinal)
              : "",
          regenerateReason: input.regenerateReason ?? "",
          callbackUrl,
          callbackToken,
        },
      }),
    }
  );

  if (!response.ok) {
    const body = await response.text().catch(() => "");
    throw new Error(
      `GitHub workflow_dispatch failed (${response.status}): ${body}`
    );
  }

  return { dispatched: true, mode: "github" };
}
