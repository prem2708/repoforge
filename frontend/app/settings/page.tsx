import { redirect } from "next/navigation";
import { auth, currentUser } from "@clerk/nextjs/server";
import { Navbar } from "@/components/navbar";
import { SettingsProfileForm } from "@/components/settings-profile-form";
import { prisma } from "@/lib/prisma";
import { getQuotaStatus } from "@/lib/quota";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const { userId } = await auth();
  if (!userId) redirect("/sign-in");

  const [existingUser, quota] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
    }),
    getQuotaStatus(userId),
  ]);

  let dbUser = existingUser;

  if (!dbUser || !dbUser.email || !dbUser.name) {
    const clerkUser = await currentUser();
    const clerkEmail = clerkUser?.emailAddresses?.[0]?.emailAddress ?? "";
    const clerkName =
      [clerkUser?.firstName, clerkUser?.lastName].filter(Boolean).join(" ") ||
      clerkUser?.username ||
      clerkEmail.split("@")[0] ||
      "User";

    dbUser = await prisma.user.upsert({
      where: { id: userId },
      create: {
        id: userId,
        email: clerkEmail || null,
        name: clerkName,
      },
      update: {
        ...(clerkEmail && !dbUser?.email ? { email: clerkEmail } : {}),
        ...(!dbUser?.name ? { name: clerkName } : {}),
      },
    });
  }

  const retentionDays = Number(process.env.RUN_RETENTION_DAYS ?? 30);
  const preferredExport =
    dbUser.preferredExport === "md" || dbUser.preferredExport === "json"
      ? dbUser.preferredExport
      : "zip";

  const userPct =
    quota.userDailyLimit > 0
      ? Math.min(100, Math.round((quota.userUsedToday / quota.userDailyLimit) * 100))
      : 0;
  const globalPct =
    quota.globalDailyLimit > 0
      ? Math.min(100, Math.round((quota.globalUsedToday / quota.globalDailyLimit) * 100))
      : 0;

  return (
    <div className="bg-drafting-grid min-h-screen bg-[#0B0C0E]">
      <Navbar />
      <main className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6">
        <div className="border-b border-white/10 pb-5">
          <div className="font-mono text-[11px] uppercase tracking-widest text-[#F97316]">
            Workspace
          </div>
          <h1 className="mt-1 font-display text-2xl font-bold text-[#F3F1EC]">
            Settings & Profile
          </h1>
          <p className="mt-1 text-sm text-[#9AA0AD]">
            Manage your profile details, defaults, and daily free-tier limits.
          </p>
        </div>

        <div className="grid gap-6 lg:grid-cols-12">
          <div className="lg:col-span-8">
            <SettingsProfileForm
              initialValues={{
                name: dbUser.name ?? "User",
                email: dbUser.email ?? "",
                role: dbUser.role ?? "",
                organization: dbUser.organization ?? "",
                bio: dbUser.bio ?? "",
                defaultBranch: dbUser.defaultBranch ?? "",
                preferredExport,
              }}
            />
          </div>

          <section className="glass-panel h-fit overflow-hidden rounded-xl lg:col-span-4">
            <div className="border-b border-white/10 bg-white/[0.03] px-5 py-3.5">
              <h2 className="font-display text-sm font-semibold text-[#F3F1EC]">
                Usage & Retention Policy
              </h2>
            </div>
            <div className="space-y-4 p-5 text-xs text-[#9AA0AD]">
              <div>
                <div className="flex justify-between font-mono text-[#D1D5DB]">
                  <span>Daily User Quota</span>
                  <span className="tabular-nums">
                    {quota.userUsedToday} / {quota.userDailyLimit}
                  </span>
                </div>
                <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full bg-[#F97316]"
                    style={{ width: `${userPct}%` }}
                  />
                </div>
              </div>

              <div>
                <div className="flex justify-between font-mono text-[#D1D5DB]">
                  <span>Global Daily Pool</span>
                  <span className="tabular-nums">
                    {quota.globalUsedToday} / {quota.globalDailyLimit}
                  </span>
                </div>
                <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full bg-[#38BDF8]"
                    style={{ width: `${globalPct}%` }}
                  />
                </div>
              </div>

              <div className="space-y-2.5 border-t border-white/10 pt-4 leading-relaxed">
                <div>
                  <span className="font-mono text-[#F3F1EC]">Concurrency:</span> 1 active run at a time
                </div>
                <div>
                  <span className="font-mono text-[#F3F1EC]">Visibility:</span> Public GitHub repositories only in v1
                </div>
                <div>
                  <span className="font-mono text-[#F3F1EC]">Retention:</span> Runs and artifacts purge after{" "}
                  <strong className="text-[#F3F1EC]">{retentionDays} days</strong>. Cloned source is deleted immediately after Job A.
                </div>
              </div>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
