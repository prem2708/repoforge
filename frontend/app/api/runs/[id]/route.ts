import { NextRequest, NextResponse } from "next/server";
import { createApiError } from "@repoforge/shared";
import { requireAuthenticatedUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { mapDbTasksToOutputs } from "@/lib/export";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const authResult = await requireAuthenticatedUser();
  if (!authResult.ok) return authResult.response;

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

  if (!run) {
    return NextResponse.json(createApiError("NOT_FOUND"), { status: 404 });
  }
  if (run.userId !== authResult.userId) {
    return NextResponse.json(createApiError("FORBIDDEN"), { status: 403 });
  }

  return NextResponse.json({
    id: run.id,
    repoUrl: run.repoUrl,
    commitSha: run.commitSha,
    branch: run.branch,
    testCommand: run.testCommand,
    overrideBaseline: run.overrideBaseline,
    status: run.status,
    errorCode: run.errorCode,
    errorMessage: run.errorMessage,
    tokenUsage: run.tokenUsage,
    createdAt: run.createdAt,
    completedAt: run.completedAt,
    hasArchitecture: Boolean(run.architecture),
    stages: run.stages,
    baseline: run.baseline,
    tasks: mapDbTasksToOutputs(run.tasks, run.commitSha ?? "unknown"),
  });
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const authResult = await requireAuthenticatedUser();
  if (!authResult.ok) return authResult.response;

  const { id } = await context.params;
  const existing = await prisma.run.findUnique({
    where: { id },
    select: { id: true, userId: true },
  });

  if (!existing) {
    return NextResponse.json(createApiError("NOT_FOUND"), { status: 404 });
  }
  if (existing.userId !== authResult.userId) {
    return NextResponse.json(createApiError("FORBIDDEN"), { status: 403 });
  }

  await prisma.run.delete({ where: { id } });
  return NextResponse.json({ deleted: true, id });
}
