import { NextRequest, NextResponse } from "next/server";
import { CreateRunSchema, createApiError } from "@repoforge/shared";
import { requireAuthenticatedUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getQuotaStatus, getUtcDayDate, reserveRunQuota } from "@/lib/quota";
import { dispatchRunnerWorkflow } from "@/lib/github-dispatch";

export async function POST(req: NextRequest) {
  const authResult = await requireAuthenticatedUser();
  if (!authResult.ok) return authResult.response;

  let rawBody: unknown;
  try {
    rawBody = await req.json();
  } catch {
    return NextResponse.json(
      createApiError("VALIDATION_ERROR", "Request body must be valid JSON."),
      { status: 400 }
    );
  }

  const parsed = CreateRunSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      createApiError(
        "VALIDATION_ERROR",
        parsed.error.issues[0]?.message ?? "Invalid input",
        parsed.error.flatten()
      ),
      { status: 400 }
    );
  }

  const quota = await reserveRunQuota(authResult.userId);
  if (!quota.allowed) {
    return NextResponse.json(createApiError(quota.code, quota.message), {
      status: 429,
    });
  }

  const run = await prisma.run.create({
    data: {
      userId: authResult.userId,
      repoUrl: parsed.data.repoUrl,
      commitSha: parsed.data.commitSha ?? null,
      branch: parsed.data.branch ?? null,
      testCommand: parsed.data.testCommand ?? null,
      overrideBaseline: parsed.data.overrideBaseline,
      status: "QUEUED",
      stages: {
        create: {
          stage: "INGESTION",
          status: "PENDING",
          message: "Queued for isolated GitHub Actions runner",
        },
      },
    },
  });

  try {
    await dispatchRunnerWorkflow({
      runId: run.id,
      repoUrl: parsed.data.repoUrl,
      commitSha: parsed.data.commitSha,
      branch: parsed.data.branch,
      testCommand: parsed.data.testCommand,
      overrideBaseline: parsed.data.overrideBaseline,
      mode: "full",
    });
  } catch (err) {
    const reason =
      err instanceof Error ? err.message : "Failed to dispatch runner workflow";
    await prisma.$transaction([
      prisma.run.update({
        where: { id: run.id },
        data: {
          status: "FAILED",
          errorCode: "INTERNAL",
          errorMessage: reason,
          completedAt: new Date(),
        },
      }),
      prisma.dailyUsage.updateMany({
        where: {
          userId: authResult.userId,
          day: getUtcDayDate(),
          runs: { gt: 0 },
        },
        data: { runs: { decrement: 1 } },
      }),
    ]);
    return NextResponse.json(
      createApiError("INTERNAL", `Failed to dispatch pipeline job: ${reason}`),
      { status: 502 }
    );
  }

  return NextResponse.json({ runId: run.id }, { status: 201 });
}

export async function GET(req: NextRequest) {
  const authResult = await requireAuthenticatedUser();
  if (!authResult.ok) return authResult.response;

  const { searchParams } = new URL(req.url);
  const page = Math.max(1, Number(searchParams.get("page") ?? "1") || 1);
  const limit = Math.min(50, Math.max(1, Number(searchParams.get("limit") ?? "15") || 15));
  const skip = (page - 1) * limit;

  const [runs, total, quota] = await Promise.all([
    prisma.run.findMany({
      where: { userId: authResult.userId },
      orderBy: { createdAt: "desc" },
      skip,
      take: limit,
      include: {
        baseline: {
          select: { passed: true, passedCount: true, failedCount: true, durationMs: true },
        },
        _count: { select: { tasks: true } },
      },
    }),
    prisma.run.count({ where: { userId: authResult.userId } }),
    getQuotaStatus(authResult.userId),
  ]);

  return NextResponse.json({
    runs,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
    quota,
  });
}
