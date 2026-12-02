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

  // Only call Clerk's external API if name or email is missing locally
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

  return (
    <div className="min-h-screen bg-zinc-950">
      <Navbar />
      <main className="mx-auto max-w-4xl space-y-6 px-4 py-8 sm:px-6">
        <div>
          <h1 className="text-2xl font-bold text-zinc-50">Settings & Profile</h1>
          <p className="mt-1 text-sm text-zinc-400">
            Manage your profile details, preferences, and daily usage limits.
          </p>
        </div>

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

        <section className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-6 space-y-3">
          <h2 className="text-base font-semibold text-zinc-100">
            Usage & Limits
          </h2>
          <ul className="space-y-2 text-sm text-zinc-300">
            <li>
              Daily user quota:{" "}
              <strong>
                {quota.userUsedToday} / {quota.userDailyLimit}
              </strong>{" "}
              runs used today (UTC)
            </li>
            <li>
              Global daily capacity:{" "}
              <strong>
                {quota.globalUsedToday} / {quota.globalDailyLimit}
              </strong>{" "}
              runs used today (UTC)
            </li>
            <li>Concurrent runs per user: 1 active run at a time</li>
            <li>
              Repository visibility: Public GitHub repositories only in v1
            </li>
            <li>
              Data retention: Runs and derived artifacts are purged automatically after{" "}
              <strong>{retentionDays} days</strong>. Cloned source code is deleted immediately after each job.
            </li>
          </ul>
        </section>
      </main>
    </div>
  );
}
