import { NextRequest, NextResponse } from "next/server";
import { CallbackPayloadSchema, createApiError } from "@repoforge/shared";
import { verifyCallbackToken } from "@/lib/callback-token";
import { prisma } from "@/lib/prisma";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const authHeader = req.headers.get("authorization") ?? "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";

  const verified = verifyCallbackToken(token, id);
  if (!verified.valid) {
    return NextResponse.json(
      createApiError("UNAUTHORIZED", verified.reason ?? "Invalid callback token"),
      { status: 401 }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      createApiError("VALIDATION_ERROR", "Invalid JSON payload"),
      { status: 400 }
    );
  }

  const parsed = CallbackPayloadSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      createApiError("VALIDATION_ERROR", "Malformed callback payload"),
      { status: 400 }
    );
  }

  const data = parsed.data;

  if (
    data.status ||
    data.errorMessage ||
    data.tokenUsageDelta ||
    data.commitSha ||
    data.branch
  ) {
    await prisma.run.update({
      where: { id },
      data: {
        ...(data.status ? { status: data.status } : {}),
        ...(data.errorMessage ? { errorMessage: data.errorMessage } : {}),
        ...(data.commitSha ? { commitSha: data.commitSha } : {}),
        ...(data.branch ? { branch: data.branch } : {}),
        ...(data.tokenUsageDelta
          ? { tokenUsage: { increment: data.tokenUsageDelta } }
          : {}),
        ...(data.status === "COMPLETED" ||
        data.status === "FAILED" ||
        data.status === "BASELINE_FAILED"
          ? { completedAt: new Date() }
          : {}),
      },
    });
  }

  if (data.stage && data.stageStatus) {
    await prisma.stageEvent.create({
      data: {
        runId: id,
        stage: data.stage,
        status: data.stageStatus,
        message: data.message,
        ...(data.stageStatus === "SUCCEEDED" ||
        data.stageStatus === "FAILED" ||
        data.stageStatus === "SKIPPED"
          ? { endedAt: new Date() }
          : {}),
      },
    });
  }

  return NextResponse.json({ ok: true });
}
