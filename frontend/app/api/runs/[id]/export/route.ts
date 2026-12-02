import { NextRequest, NextResponse } from "next/server";
import { createApiError } from "@repoforge/shared";
import { requireAuthenticatedUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { generateExportPayload } from "@/lib/export";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const authResult = await requireAuthenticatedUser();
  if (!authResult.ok) return authResult.response;

  const { id } = await context.params;
  const formatParam = new URL(req.url).searchParams.get("format") ?? "json";
  if (
    formatParam !== "md" &&
    formatParam !== "json" &&
    formatParam !== "zip" &&
    formatParam !== "pdf"
  ) {
    return NextResponse.json(
      createApiError("VALIDATION_ERROR", "format must be md, json, zip, or pdf."),
      { status: 400 }
    );
  }

  const run = await prisma.run.findUnique({
    where: { id },
    include: {
      baseline: {
        select: {
          passed: true,
          testCommand: true,
          passedCount: true,
          failedCount: true,
          durationMs: true,
        },
      },
      architecture: { select: { data: true } },
      tasks: { orderBy: { ordinal: "asc" } },
    },
  });

  if (!run) {
    return NextResponse.json(createApiError("NOT_FOUND"), { status: 404 });
  }
  if (run.userId !== authResult.userId) {
    return NextResponse.json(createApiError("FORBIDDEN"), { status: 403 });
  }
  if (run.tasks.length === 0) {
    return NextResponse.json(
      createApiError("NOT_FOUND", "No tasks are available to export for this run."),
      { status: 404 }
    );
  }

  const payload = await generateExportPayload(run, formatParam);
  const responseBody =
    typeof payload.body === "string"
      ? payload.body
      : Buffer.from(payload.body);

  return new NextResponse(responseBody, {
    status: 200,
    headers: {
      "Content-Type": payload.contentType,
      "Content-Disposition": `attachment; filename="${payload.filename}"`,
      "Cache-Control": "no-store",
    },
  });
}
