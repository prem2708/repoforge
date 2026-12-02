import { NextRequest, NextResponse } from "next/server";
import { createApiError } from "@repoforge/shared";
import { requireAuthenticatedUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const authResult = await requireAuthenticatedUser();
  if (!authResult.ok) return authResult.response;

  const { id } = await context.params;
  const run = await prisma.run.findUnique({
    where: { id },
    select: { userId: true, architecture: { select: { data: true } } },
  });

  if (!run) {
    return NextResponse.json(createApiError("NOT_FOUND"), { status: 404 });
  }
  if (run.userId !== authResult.userId) {
    return NextResponse.json(createApiError("FORBIDDEN"), { status: 403 });
  }
  if (!run.architecture) {
    return NextResponse.json(
      createApiError("NOT_FOUND", "Architecture map is not ready yet."),
      { status: 404 }
    );
  }

  return NextResponse.json(run.architecture.data);
}
