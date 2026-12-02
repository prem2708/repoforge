import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { ingestRepository, SandboxError } from "./ingest.js";
import { analyzeCodebase } from "./analyzer.js";
import { runBaselineVerification } from "./baseline.js";
import type { SandboxReport } from "@repoforge/shared";

async function main(): Promise<void> {
  const repoUrl = process.env.REPO_URL ?? "";
  const commitSha = process.env.COMMIT_SHA || undefined;
  const branch = process.env.BRANCH || undefined;
  const testCommand = process.env.TEST_COMMAND || undefined;
  const outDir = path.resolve(process.env.ARTIFACTS_DIR ?? "./artifacts");
  const workDir = await fs.mkdtemp(path.join(os.tmpdir(), "repoforge-repo-"));

  await fs.mkdir(outDir, { recursive: true });

  try {
    console.log(JSON.stringify({ stage: "INGESTION", status: "RUNNING", repoUrl }));
    const ingested = await ingestRepository({
      repoUrl,
      targetDir: workDir,
      commitSha,
      branch,
    });

    console.log(
      JSON.stringify({
        stage: "CODEBASE_INTELLIGENCE",
        status: "RUNNING",
        commitSha: ingested.commitSha,
      })
    );
    const { snapshot, architecture } = await analyzeCodebase({
      workDir: ingested.workDir,
      repoUrl: ingested.repoUrl,
      commitSha: ingested.commitSha,
      branch: ingested.branch,
    });

    await fs.writeFile(
      path.join(outDir, "snapshot.json"),
      JSON.stringify(snapshot, null, 2),
      "utf8"
    );
    await fs.writeFile(
      path.join(outDir, "architecture-base.json"),
      JSON.stringify(architecture, null, 2),
      "utf8"
    );

    console.log(JSON.stringify({ stage: "BASELINE_VERIFICATION", status: "RUNNING" }));
    const report = await runBaselineVerification({
      workDir: ingested.workDir,
      userTestCommand: testCommand,
    });

    await fs.writeFile(
      path.join(outDir, "sandbox-report.json"),
      JSON.stringify(report, null, 2),
      "utf8"
    );
    console.log(
      JSON.stringify({
        stage: "BASELINE_VERIFICATION",
        passed: report.passed,
        durationMs: report.durationMs,
      })
    );
  } catch (err) {
    const code = err instanceof SandboxError ? err.code : "INTERNAL";
    const message = err instanceof Error ? err.message : String(err);
    const fallbackReport: SandboxReport = {
      passed: false,
      stack: "unknown",
      packageManager: "unknown",
      durationMs: 0,
      logExcerpt: message,
      errorCode: code,
    };
    await fs.writeFile(
      path.join(outDir, "sandbox-report.json"),
      JSON.stringify(fallbackReport, null, 2),
      "utf8"
    );
    console.error(JSON.stringify({ error: { code, message } }));
  } finally {
    await fs.rm(workDir, { recursive: true, force: true }).catch(() => undefined);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
