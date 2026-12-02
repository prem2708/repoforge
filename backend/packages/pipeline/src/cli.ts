import fs from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { PrismaClient, type Prisma } from "@prisma/client";
import {
  ArchitectureMapSchema,
  SandboxReportSchema,
  SnapshotSchema,
  renderTasksJson,
  renderTasksMarkdown,
  type ExportBundle,
  type RunStatus,
  type StageName,
  type StageStatus,
} from "@repoforge/shared";
import { GroqClient, PipelineError } from "./groq-client.js";
import {
  createDefaultEmbedder,
  storeTaskEmbedding,
} from "./similarity.js";
import {
  runSingleTaskRegeneration,
  runTaskFactoryPipeline,
} from "./graph.js";

async function sendCallback(
  callbackUrl: string | undefined,
  callbackToken: string | undefined,
  payload: Record<string, unknown>
): Promise<void> {
  if (!callbackUrl || !callbackToken) return;
  try {
    await fetch(callbackUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${callbackToken}`,
      },
      body: JSON.stringify(payload),
    });
  } catch (err) {
    console.warn("Callback ping failed (non-fatal):", err);
  }
}

async function recordStage(
  prisma: PrismaClient,
  runId: string,
  stage: StageName,
  status: StageStatus,
  message?: string,
  callbackUrl?: string,
  callbackToken?: string
): Promise<void> {
  await prisma.stageEvent.create({
    data: {
      runId,
      stage,
      status,
      message,
      ...(status === "SUCCEEDED" || status === "FAILED" || status === "SKIPPED"
        ? { endedAt: new Date() }
        : {}),
    },
  });

  void sendCallback(callbackUrl, callbackToken, {
    stage,
    stageStatus: status,
    message,
  });
}

async function runRetentionAndWatchdog(prisma: PrismaClient): Promise<void> {
  const retentionDays = Number(process.env.RUN_RETENTION_DAYS ?? 30);
  const cutoff = new Date(Date.now() - retentionDays * 24 * 60 * 60 * 1000);
  const staleCutoff = new Date(Date.now() - 45 * 60 * 1000);

  const stale = await prisma.run.updateMany({
    where: {
      status: { in: ["QUEUED", "RUNNING", "RATE_LIMITED"] },
      createdAt: { lt: staleCutoff },
    },
    data: {
      status: "FAILED",
      errorCode: "INTERNAL",
      errorMessage: "Run exceeded maximum execution timeout and was marked failed by watchdog.",
      completedAt: new Date(),
    },
  });

  const purged = await prisma.run.deleteMany({
    where: { createdAt: { lt: cutoff } },
  });

  console.log(
    JSON.stringify({
      action: "maintenance",
      markedStale: stale.count,
      purgedOldRuns: purged.count,
    })
  );
}

async function main(): Promise<void> {
  try {
    process.loadEnvFile?.();
  } catch {
    // .env is optional when env vars are supplied by shell or GitHub Actions
  }

  const command = process.argv[2] ?? "run";

  if (command === "local") {
    const artifactsDir = path.resolve(process.env.ARTIFACTS_DIR ?? "./artifacts");
    const overrideBaseline = process.env.OVERRIDE_BASELINE === "true";

    const snapshot = SnapshotSchema.parse(
      JSON.parse(await fs.readFile(path.join(artifactsDir, "snapshot.json"), "utf8"))
    );
    const architectureBase = ArchitectureMapSchema.parse(
      JSON.parse(
        await fs.readFile(path.join(artifactsDir, "architecture-base.json"), "utf8")
      )
    );
    const sandboxReport = SandboxReportSchema.parse(
      JSON.parse(
        await fs.readFile(path.join(artifactsDir, "sandbox-report.json"), "utf8")
      )
    );

    if (!sandboxReport.passed && !overrideBaseline) {
      console.error(
        JSON.stringify({
          status: "BASELINE_FAILED",
          message:
            "Baseline tests failed. Fix tests or set OVERRIDE_BASELINE=true to continue.",
        })
      );
      process.exitCode = 1;
      return;
    }

    const client = new GroqClient();
    const embedder = createDefaultEmbedder();

    const result = await runTaskFactoryPipeline({
      client,
      embedder,
      architecture: architectureBase,
      snapshot,
      sandboxReport,
      commitSha: snapshot.commitSha,
      overrideBaseline,
      onStage: (stage, status, message) => {
        console.log(JSON.stringify({ stage, status, message }));
      },
    });

    const bundle: ExportBundle = {
      version: "1.0",
      generatedAt: new Date().toISOString(),
      runId: "local-run",
      repoUrl: snapshot.repoUrl,
      commitSha: snapshot.commitSha,
      baselinePassed: sandboxReport.passed,
      baselineWarning: !sandboxReport.passed && overrideBaseline,
      tasks: result.tasks,
    };

    await fs.writeFile(
      path.join(artifactsDir, "architecture.json"),
      JSON.stringify(result.architecture, null, 2),
      "utf8"
    );
    await fs.writeFile(
      path.join(artifactsDir, "tasks.json"),
      renderTasksJson(bundle),
      "utf8"
    );
    await fs.writeFile(
      path.join(artifactsDir, "TASKS.md"),
      renderTasksMarkdown(bundle),
      "utf8"
    );

    console.log(
      JSON.stringify({
        status: "COMPLETED",
        tasksGenerated: result.tasks.length,
        tokensUsed: client.totalTokensUsed,
        outputDir: artifactsDir,
      })
    );
    return;
  }

  const prisma = new PrismaClient();

  try {
    if (command === "maintenance") {
      await runRetentionAndWatchdog(prisma);
      return;
    }

    const runId = process.env.RUN_ID;
    if (!runId) {
      throw new Error("RUN_ID environment variable is required.");
    }

    const mode = process.env.PIPELINE_MODE ?? "full";
    const callbackUrl = process.env.CALLBACK_URL || undefined;
    const callbackToken = process.env.CALLBACK_TOKEN || undefined;
    const overrideBaseline = process.env.OVERRIDE_BASELINE === "true";
    const artifactsDir = path.resolve(process.env.ARTIFACTS_DIR ?? "./artifacts");

    const snapshot = SnapshotSchema.parse(
      JSON.parse(await fs.readFile(path.join(artifactsDir, "snapshot.json"), "utf8"))
    );
    const architectureBase = ArchitectureMapSchema.parse(
      JSON.parse(
        await fs.readFile(path.join(artifactsDir, "architecture-base.json"), "utf8")
      )
    );
    const sandboxReport = SandboxReportSchema.parse(
      JSON.parse(
        await fs.readFile(path.join(artifactsDir, "sandbox-report.json"), "utf8")
      )
    );

    await prisma.run.update({
      where: { id: runId },
      data: {
        status: "RUNNING",
        commitSha: snapshot.commitSha,
        branch: snapshot.branch,
      },
    });

    await prisma.baselineReport.upsert({
      where: { runId },
      create: {
        runId,
        passed: sandboxReport.passed,
        testCommand: sandboxReport.testCommand,
        passedCount: sandboxReport.passedCount,
        failedCount: sandboxReport.failedCount,
        durationMs: sandboxReport.durationMs,
        logExcerpt: sandboxReport.logExcerpt,
      },
      update: {
        passed: sandboxReport.passed,
        testCommand: sandboxReport.testCommand,
        passedCount: sandboxReport.passedCount,
        failedCount: sandboxReport.failedCount,
        durationMs: sandboxReport.durationMs,
        logExcerpt: sandboxReport.logExcerpt,
      },
    });

    await recordStage(
      prisma,
      runId,
      "INGESTION",
      "SUCCEEDED",
      `Checked out commit ${snapshot.commitSha} (${snapshot.fileCount} files)`,
      callbackUrl,
      callbackToken
    );

    if (!sandboxReport.passed && !overrideBaseline) {
      await recordStage(
        prisma,
        runId,
        "BASELINE_VERIFICATION",
        "FAILED",
        sandboxReport.errorCode === "UNSUPPORTED_STACK"
          ? "Unsupported repository stack or missing test script."
          : "Baseline tests failed.",
        callbackUrl,
        callbackToken
      );

      await prisma.run.update({
        where: { id: runId },
        data: {
          status: "BASELINE_FAILED",
          errorCode: sandboxReport.errorCode ?? "BASELINE_FAILED",
          errorMessage:
            "Baseline test suite failed on the checked-out commit. No AI tasks were generated.",
          completedAt: new Date(),
        },
      });
      return;
    }

    await recordStage(
      prisma,
      runId,
      "BASELINE_VERIFICATION",
      sandboxReport.passed ? "SUCCEEDED" : "SKIPPED",
      sandboxReport.passed
        ? `Baseline passed (${sandboxReport.passedCount ?? "all"} tests)`
        : "Baseline failed, proceeding with override warning flag.",
      callbackUrl,
      callbackToken
    );

    const client = new GroqClient({
      onRateLimited: async ({ retryInMs, attempt }) => {
        await prisma.run.update({
          where: { id: runId },
          data: { status: "RATE_LIMITED" },
        });
        await sendCallback(callbackUrl, callbackToken, {
          status: "RATE_LIMITED",
          message: `Groq rate limit hit; waiting ${Math.round(retryInMs / 1000)}s (attempt ${attempt}).`,
        });
      },
    });
    const embedder = createDefaultEmbedder();

    if (mode === "regenerate_task") {
      const ordinal = Number(process.env.REGENERATE_ORDINAL ?? "1");
      const reason = process.env.REGENERATE_REASON || undefined;

      const existing = await prisma.task.findMany({
        where: { runId },
        orderBy: { ordinal: "asc" },
      });
      const existingArch = await prisma.architectureMap.findUnique({
        where: { runId },
      });

      const arch = existingArch
        ? ArchitectureMapSchema.parse(existingArch.data)
        : architectureBase;

      const regen = await runSingleTaskRegeneration({
        client,
        embedder,
        architecture: arch,
        snapshot,
        sandboxReport,
        commitSha: snapshot.commitSha,
        overrideBaseline,
        ordinal,
        existingTasks: existing.map((t) => ({
          ordinal: t.ordinal,
          title: t.title,
          description: t.description,
          expectedBehavior: (t.expectedBehavior as string[]) ?? [],
          modules:
            ((t.repositoryContext as { modules?: string[] })?.modules) ?? [],
        })),
        reason,
      });

      const saved = await prisma.task.upsert({
        where: { runId_ordinal: { runId, ordinal } },
        create: {
          runId,
          ordinal,
          title: regen.task.title,
          category: regen.task.category,
          description: regen.task.description,
          expectedBehavior: regen.task.expectedBehavior,
          acceptanceCriteria: regen.task.acceptanceCriteria,
          repositoryContext: regen.task.repositoryContext,
          implementationHints: regen.task.implementationHints,
          dependencies: regen.task.dependencies,
          validationRequirements: regen.task.validationRequirements,
          validationNotes: regen.task.validationNotes,
          baselineWarning: regen.task.baselineWarning,
          qualityScore: regen.task.qualityScore,
          diversityScore: regen.task.diversityScore,
          status: "REGENERATED",
        },
        update: {
          title: regen.task.title,
          description: regen.task.description,
          expectedBehavior: regen.task.expectedBehavior,
          acceptanceCriteria: regen.task.acceptanceCriteria,
          repositoryContext: regen.task.repositoryContext,
          implementationHints: regen.task.implementationHints,
          dependencies: regen.task.dependencies,
          validationRequirements: regen.task.validationRequirements,
          validationNotes: regen.task.validationNotes,
          baselineWarning: regen.task.baselineWarning,
          qualityScore: regen.task.qualityScore,
          diversityScore: regen.task.diversityScore,
          status: "REGENERATED",
        },
      });

      await storeTaskEmbedding(prisma, saved.id, regen.embedding);

      await prisma.run.update({
        where: { id: runId },
        data: {
          status: "COMPLETED",
          tokenUsage: { increment: client.totalTokensUsed },
          completedAt: new Date(),
        },
      });
      return;
    }

    const result = await runTaskFactoryPipeline({
      client,
      embedder,
      architecture: architectureBase,
      snapshot,
      sandboxReport,
      commitSha: snapshot.commitSha,
      overrideBaseline,
      onStage: async (stage, status, message) => {
        await recordStage(
          prisma,
          runId,
          stage,
          status,
          message,
          callbackUrl,
          callbackToken
        );
      },
    });

    await prisma.architectureMap.upsert({
      where: { runId },
      create: { runId, data: result.architecture as unknown as Prisma.InputJsonValue },
      update: { data: result.architecture as unknown as Prisma.InputJsonValue },
    });

    await prisma.task.deleteMany({ where: { runId } });
    const createdTasks = await Promise.all(
      result.tasks.map((task) =>
        prisma.task.create({
          data: {
            runId,
            ordinal: task.ordinal,
            title: task.title,
            category: task.category,
            description: task.description,
            expectedBehavior: task.expectedBehavior,
            acceptanceCriteria: task.acceptanceCriteria,
            repositoryContext: task.repositoryContext,
            implementationHints: task.implementationHints,
            dependencies: task.dependencies,
            validationRequirements: task.validationRequirements,
            validationNotes: task.validationNotes,
            baselineWarning: task.baselineWarning,
            qualityScore: task.qualityScore,
            diversityScore: task.diversityScore,
            status: "ACTIVE",
          },
        })
      )
    );
    await Promise.all(
      createdTasks.map((created, i) =>
        storeTaskEmbedding(prisma, created.id, result.embeddings[i])
      )
    );

    const bundle: ExportBundle = {
      version: "1.0",
      generatedAt: new Date().toISOString(),
      runId,
      repoUrl: snapshot.repoUrl,
      commitSha: snapshot.commitSha,
      baselinePassed: sandboxReport.passed,
      baselineWarning: !sandboxReport.passed && overrideBaseline,
      tasks: result.tasks,
    };

    await prisma.export.deleteMany({ where: { runId } });
    await prisma.export.createMany({
      data: [
        { runId, format: "MARKDOWN", content: renderTasksMarkdown(bundle) },
        { runId, format: "JSON", content: renderTasksJson(bundle) },
      ],
    });

    await prisma.run.update({
      where: { id: runId },
      data: {
        status: "COMPLETED",
        tokenUsage: client.totalTokensUsed,
        completedAt: new Date(),
      },
    });

    await sendCallback(callbackUrl, callbackToken, {
      status: "COMPLETED" satisfies RunStatus,
      tokenUsageDelta: client.totalTokensUsed,
    });
  } catch (err) {
    const runId = process.env.RUN_ID;
    const code = err instanceof PipelineError ? err.code : "INTERNAL";
    const message = err instanceof Error ? err.message : String(err);
    console.error(JSON.stringify({ error: { code, message } }));
    if (runId) {
      await prisma.run
        .update({
          where: { id: runId },
          data: {
            status: "FAILED",
            errorCode: code,
            errorMessage: message.slice(0, 1500),
            completedAt: new Date(),
          },
        })
        .catch(() => undefined);
    }
    process.exitCode = 1;
  } finally {
    await prisma.$disconnect();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
