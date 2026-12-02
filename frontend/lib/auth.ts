import { auth, currentUser } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import { createApiError } from "@repoforge/shared";
import { prisma } from "./prisma";

export async function requireAuthenticatedUser(): Promise<
  | { ok: true; userId: string }
  | { ok: false; response: NextResponse }
> {
  const { userId } = await auth();
  if (!userId) {
    return {
      ok: false,
      response: NextResponse.json(createApiError("UNAUTHORIZED"), { status: 401 }),
    };
  }

  // Lazy upsert so first-time users work even before webhook fires
  await prisma.user.upsert({
    where: { id: userId },
    create: { id: userId },
    update: {},
  });

  return { ok: true, userId };
}

export async function syncCurrentUserEmail(userId: string): Promise<void> {
  try {
    const user = await currentUser();
    const email = user?.emailAddresses?.[0]?.emailAddress;
    if (email) {
      await prisma.user.update({
        where: { id: userId },
        data: { email },
      });
    }
  } catch {
    // Non-fatal metadata enrichment
  }
}
