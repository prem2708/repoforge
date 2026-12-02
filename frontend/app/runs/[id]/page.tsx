import { notFound, redirect } from "next/navigation";
import { auth } from "@clerk/nextjs/server";
import type { RunStatus, StageName, StageStatus } from "@repoforge/shared";
import { Navbar } from "@/components/navbar";
import {
  RunDetailClient,
  type RunDetailPayload,
} from "@/components/run-detail-client";
import { prisma } from "@/lib/prisma";
import { mapDbTasksToOutputs } from "@/lib/export";

export const dynamic = "force-dynamic";

export default async function RunDetailPage(context: {
  params: Promise<{ id: string }>;
}) {
  const { userId } = await auth();
  if (!userId) redirect("/sign-in");

  const { id } = await context.params;
  const run = await prisma.run.findUnique({
    where: { id },
    include: {
      stages: { orderBy: { startedAt: "asc" } },
      baseline: true,
      tasks: { orderBy: { ordinal: "asc" } },
      architecture: { select: { id: true } },
    },
  });

  if (!run || run.userId !== userId) {
    notFound();
  }

  const initialRun: RunDetailPayload = {
    id: run.id,
    repoUrl: run.repoUrl,
    commitSha: run.commitSha,
    branch: run.branch,
    testCommand: run.testCommand,
    overrideBaseline: run.overrideBaseline,
    status: run.status as RunStatus,
    errorCode: run.errorCode,
    errorMessage: run.errorMessage,
    tokenUsage: run.tokenUsage,
    createdAt: run.createdAt.toISOString(),
    completedAt: run.completedAt ? run.completedAt.toISOString() : null,
    hasArchitecture: Boolean(run.architecture),
    stages: run.stages.map((s) => ({
      id: s.id,
      stage: s.stage as StageName,
      status: s.status as StageStatus,
      message: s.message,
      startedAt: s.startedAt.toISOString(),
      endedAt: s.endedAt ? s.endedAt.toISOString() : null,
    })),
    baseline: run.baseline
      ? {
          passed: run.baseline.passed,
          testCommand: run.baseline.testCommand,
          passedCount: run.baseline.passedCount,
          failedCount: run.baseline.failedCount,
          durationMs: run.baseline.durationMs,
          logExcerpt: run.baseline.logExcerpt,
        }
      : null,
    tasks: mapDbTasksToOutputs(run.tasks, run.commitSha ?? "unknown"),
  };

  return (
    <div className="min-h-screen bg-zinc-950">
      <Navbar />
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <RunDetailClient initialRun={initialRun} />
      </main>
    </div>
  );
}
