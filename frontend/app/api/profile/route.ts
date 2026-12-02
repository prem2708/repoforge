import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createApiError } from "@repoforge/shared";
import { requireAuthenticatedUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const UpdateProfileSchema = z.object({
  name: z.string().trim().min(1, "Name cannot be empty").max(100),
  role: z.string().trim().max(80).optional().default(""),
  organization: z.string().trim().max(100).optional().default(""),
  bio: z.string().trim().max(400).optional().default(""),
  defaultBranch: z.string().trim().max(100).optional().default(""),
  preferredExport: z.enum(["zip", "md", "json"]).optional().default("zip"),
});

export async function GET() {
  const authResult = await requireAuthenticatedUser();
  if (!authResult.ok) return authResult.response;

  const user = await prisma.user.findUnique({
    where: { id: authResult.userId },
    select: {
      name: true,
      email: true,
      role: true,
      organization: true,
      bio: true,
      defaultBranch: true,
      preferredExport: true,
    },
  });

  return NextResponse.json(user ?? {});
}

export async function PATCH(req: NextRequest) {
  const authResult = await requireAuthenticatedUser();
  if (!authResult.ok) return authResult.response;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      createApiError("VALIDATION_ERROR", "Request body must be valid JSON."),
      { status: 400 }
    );
  }

  const parsed = UpdateProfileSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      createApiError(
        "VALIDATION_ERROR",
        parsed.error.issues[0]?.message ?? "Invalid profile details"
      ),
      { status: 400 }
    );
  }

  const updated = await prisma.user.update({
    where: { id: authResult.userId },
    data: {
      name: parsed.data.name,
      role: parsed.data.role || null,
      organization: parsed.data.organization || null,
      bio: parsed.data.bio || null,
      defaultBranch: parsed.data.defaultBranch || null,
      preferredExport: parsed.data.preferredExport,
    },
    select: {
      name: true,
      email: true,
      role: true,
      organization: true,
      bio: true,
      defaultBranch: true,
      preferredExport: true,
    },
  });

  return NextResponse.json(updated);
}
