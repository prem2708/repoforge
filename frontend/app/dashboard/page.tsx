import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@clerk/nextjs/server";
import type { RunStatus } from "@repoforge/shared";
import { Navbar } from "@/components/navbar";
import { NewRunForm } from "@/components/new-run-form";
import { RunStatusBadge } from "@/components/status-badge";
import { prisma } from "@/lib/prisma";
import { getQuotaStatus } from "@/lib/quota";
import { getRunnerReadinessSummary } from "@/lib/runner-status";
import { shortSha } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const { userId } = await auth();
  if (!userId) redirect("/sign-in");

  // Run all lookups in a single parallel batch
  const [quota, existingUser, recentRuns, runnerHealth] = await Promise.all([
    getQuotaStatus(userId),
    prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, defaultBranch: true },
    }),
    prisma.run.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: 6,
      select: {
        id: true,
        repoUrl: true,
        commitSha: true,
        status: true,
        createdAt: true,
        _count: { select: { tasks: true } },
      },
    }),
    getRunnerReadinessSummary(),
  ]);

  if (!existingUser) {
    await prisma.user.upsert({
      where: { id: userId },
      create: { id: userId },
      update: {},
    });
  }

  let disabledReason: string | undefined;
  if (quota.hasActiveRun) {
    disabledReason = "You have an active run in progress. Wait for it to finish before starting another.";
  } else if (quota.userUsedToday >= quota.userDailyLimit) {
    disabledReason = `Daily user quota reached (${quota.userUsedToday}/${quota.userDailyLimit} runs today).`;
  } else if (quota.globalUsedToday >= quota.globalDailyLimit) {
    disabledReason = "Global daily capacity reached. Try again tomorrow (UTC).";
  }

  return (
    <div className="min-h-screen bg-zinc-950">
      <Navbar />
      <main className="mx-auto max-w-6xl space-y-8 px-4 py-8 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-xl font-bold text-zinc-50">Task Factory Dashboard</h1>
          <div
            className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-medium ${
              runnerHealth.ready
                ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                : "border-amber-500/30 bg-amber-500/10 text-amber-300"
            }`}
          >
            <span
              className={`h-2 w-2 rounded-full ${
                runnerHealth.ready ? "bg-emerald-400" : "bg-amber-400"
              }`}
            />
            {runnerHealth.label}
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-4 transition hover:border-zinc-700">
            <div className="text-xs text-zinc-400">Your Daily Runs</div>
            <div className="mt-1 text-2xl font-bold text-zinc-100">
              {quota.userUsedToday} / {quota.userDailyLimit}
            </div>
          </div>
          <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-4 transition hover:border-zinc-700">
            <div className="text-xs text-zinc-400">Global Free-Tier Capacity</div>
            <div className="mt-1 text-2xl font-bold text-zinc-100">
              {quota.globalUsedToday} / {quota.globalDailyLimit}
            </div>
          </div>
          <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-4 transition hover:border-zinc-700">
            <div className="text-xs text-zinc-400">Active Pipeline Slot</div>
            <div className="mt-1 text-2xl font-bold text-zinc-100">
              {quota.hasActiveRun ? "In Use (1/1)" : "Available"}
            </div>
          </div>
        </div>

        <NewRunForm
          disabled={Boolean(disabledReason)}
          disabledReason={disabledReason}
          defaultBranch={existingUser?.defaultBranch ?? ""}
        />

        <section className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-semibold text-zinc-100">Recent Runs</h2>
            <Link
              href="/runs"
              className="text-xs font-medium text-indigo-400 transition hover:text-indigo-300"
            >
              View all runs
            </Link>
          </div>

          {recentRuns.length === 0 ? (
            <p className="text-sm text-zinc-400">
              No runs yet. Submit a public GitHub repository above to generate your first five tasks.
            </p>
          ) : (
            <div className="divide-y divide-zinc-800">
              {recentRuns.map((run) => (
                <div
                  key={run.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3 transition hover:bg-zinc-900/40"
                >
                  <div>
                    <Link
                      href={`/runs/${run.id}`}
                      className="text-sm font-medium text-zinc-100 transition hover:text-indigo-400"
                    >
                      {run.repoUrl}
                    </Link>
                    <div className="mt-0.5 flex items-center gap-3 text-xs text-zinc-500">
                      <code>{shortSha(run.commitSha)}</code>
                      <span>{run._count.tasks} tasks</span>
                      <span>{run.createdAt.toISOString().slice(0, 10)}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <RunStatusBadge status={run.status as RunStatus} />
                    <Link
                      href={`/runs/${run.id}`}
                      className="rounded-md border border-zinc-700 px-2.5 py-1 text-xs text-zinc-300 transition hover:bg-zinc-800"
                    >
                      Inspect
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
