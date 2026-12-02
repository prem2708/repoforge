import { NextResponse } from "next/server";
import { requireAuthenticatedUser } from "@/lib/auth";
import { getQuotaStatus } from "@/lib/quota";

export async function GET() {
  const authResult = await requireAuthenticatedUser();
  if (!authResult.ok) return authResult.response;

  const quota = await getQuotaStatus(authResult.userId);
  return NextResponse.json(quota);
}
