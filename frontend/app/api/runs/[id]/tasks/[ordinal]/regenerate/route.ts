import { NextRequest, NextResponse } from "next/server";
import { RegenerateTaskSchema, createApiError } from "@repoforge/shared";
import { requireAuthenticatedUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { dispatchRunnerWorkflow } from "@/lib/github-dispatch";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string; ordinal: string }> }
) {
  const authResult = await requireAuthenticatedUser();
  if (!authResult.ok) return authResult.response;

  const { id, ordinal: ordinalParam } = await context.params;
  const ordinal = Number(ordinalParam);
  if (!Number.isInteger(ordinal) || ordinal < 1 || ordinal > 5) {
    return NextResponse.json(
      createApiError("VALIDATION_ERROR", "Task ordinal must be between 1 and 5."),
      { status: 400 }
    );
  }

  let body: unknown = {};
  try {
    body = await req.json();
  } catch {
    body = {};
  }

  const parsed = RegenerateTaskSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      createApiError("VALIDATION_ERROR", "Invalid regeneration parameters."),
      { status: 400 }
    );
  }

  const run = await prisma.run.findUnique({
    where: { id },
    select: {
      id: true,
      userId: true,
      repoUrl: true,
      commitSha: true,
      branch: true,
      testCommand: true,
      overrideBaseline: true,
      status: true,
    },
  });

  if (!run) {
    return NextResponse.json(createApiError("NOT_FOUND"), { status: 404 });
  }
  if (run.userId !== authResult.userId) {
    return NextResponse.json(createApiError("FORBIDDEN"), { status: 403 });
  }
  if (run.status === "QUEUED" || run.status === "RUNNING") {
    return NextResponse.json(
      createApiError("ACTIVE_RUN_EXISTS", "Wait for the current run to finish before regenerating a task."),
      { status: 409 }
    );
  }

  await prisma.run.update({
    where: { id: run.id },
    data: { status: "RUNNING" },
  });

  await prisma.stageEvent.create({
    data: {
      runId: run.id,
      stage: "TASK_GENERATION",
      status: "RUNNING",
      message: `Regenerating TASK-${String(ordinal).padStart(3, "0")}`,
    },
  });

  await dispatchRunnerWorkflow({
    runId: run.id,
    repoUrl: run.repoUrl,
    commitSha: run.commitSha ?? undefined,
    branch: run.branch ?? undefined,
    testCommand: run.testCommand ?? undefined,
    overrideBaseline: run.overrideBaseline,
    mode: "regenerate_task",
    regenerateOrdinal: ordinal,
    regenerateReason: parsed.data.reason,
  });

  return NextResponse.json({
    runId: run.id,
    ordinal,
    status: "RUNNING",
  });
}
