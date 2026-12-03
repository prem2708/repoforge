import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@clerk/nextjs/server";
import type { RunStatus } from "@repoforge/shared";
import { ArrowUpRight, Layers, ShieldCheck, Terminal } from "lucide-react";
import { Navbar } from "@/components/navbar";
import { NewRunForm } from "@/components/new-run-form";
import { SpotlightCard } from "@/components/spotlight-card";
import { RunStatusBadge } from "@/components/status-badge";
import { prisma } from "@/lib/prisma";
import { getQuotaStatus } from "@/lib/quota";
import { getRunnerReadinessSummary } from "@/lib/runner-status";
import { shortSha } from "@/lib/utils";

export const dynamic = "force-dynamic";

function formatRepoDisplay(url: string): string {
  return url.replace(/^https?:\/\/(www\.)?github\.com\//i, "").replace(/\.git$/, "");
}

export default async function DashboardPage() {
  const { userId } = await auth();
  if (!userId) redirect("/sign-in");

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
    disabledReason =
      "You have an active run in progress. Wait for it to finish before starting another.";
  } else if (quota.userUsedToday >= quota.userDailyLimit) {
    disabledReason = `Daily user quota reached (${quota.userUsedToday}/${quota.userDailyLimit} runs today).`;
  } else if (quota.globalUsedToday >= quota.globalDailyLimit) {
    disabledReason = "Global daily capacity reached. Try again tomorrow (UTC).";
  }

  const userPct =
    quota.userDailyLimit > 0
      ? Math.min(100, Math.round((quota.userUsedToday / quota.userDailyLimit) * 100))
      : 0;
  const globalPct =
    quota.globalDailyLimit > 0
      ? Math.min(100, Math.round((quota.globalUsedToday / quota.globalDailyLimit) * 100))
      : 0;

  return (
    <div className="bg-drafting-grid relative min-h-screen overflow-hidden bg-[#0B0C0E]">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-32 right-0 h-[420px] w-[420px] rounded-full bg-[#F97316]/[0.06] blur-[120px]"
      />
      <Navbar />
      <main className="relative z-10 mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6">
        {/* Control Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-5">
          <div>
            <div className="font-mono text-[11px] uppercase tracking-widest text-[#F97316]">
              Control Plane
            </div>
            <h1 className="mt-1 font-display text-2xl font-bold text-[#F3F1EC]">
              Task Factory Workbench
            </h1>
          </div>
          <div
            className={`glass-pill inline-flex items-center gap-2 rounded-md px-3 py-1.5 font-mono text-xs ${
              runnerHealth.ready
                ? "border-[#22C55E]/35 text-[#86EFAC]"
                : "border-[#F59E0B]/35 text-[#FDE68A]"
            }`}
          >
            <span
              className={`h-2 w-2 rounded-full ${
                runnerHealth.ready
                  ? "bg-[#22C55E] shadow-[0_0_8px_#22C55E]"
                  : "bg-[#F59E0B]"
              }`}
            />
            {runnerHealth.label}
          </div>
        </div>

        {/* Segmented Glass Telemetry Strip */}
        <div className="glass-panel grid divide-y divide-white/10 overflow-hidden rounded-xl sm:grid-cols-3 sm:divide-x sm:divide-y-0">
          <div className="group p-4 transition hover:bg-white/[0.03]">
            <div className="flex items-center justify-between font-mono text-[11px] uppercase tracking-wider text-[#9AA0AD]">
              <span>Your Daily Quota</span>
              <span className="tabular-nums text-[#F3F1EC]">
                {quota.userUsedToday}/{quota.userDailyLimit}
              </span>
            </div>
            <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full bg-[#F97316] transition-all duration-300 group-hover:brightness-110"
                style={{ width: `${userPct}%` }}
              />
            </div>
            <div className="mt-1.5 font-mono text-[11px] text-[#6B7280]">
              Resets daily at 00:00 UTC
            </div>
          </div>

          <div className="group p-4 transition hover:bg-white/[0.03]">
            <div className="flex items-center justify-between font-mono text-[11px] uppercase tracking-wider text-[#9AA0AD]">
              <span>Global Pool Capacity</span>
              <span className="tabular-nums text-[#F3F1EC]">
                {quota.globalUsedToday}/{quota.globalDailyLimit}
              </span>
            </div>
            <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full bg-[#38BDF8] transition-all duration-300 group-hover:brightness-110"
                style={{ width: `${globalPct}%` }}
              />
            </div>
            <div className="mt-1.5 font-mono text-[11px] text-[#6B7280]">
              Shared free-tier runner budget
            </div>
          </div>

          <div className="group p-4 transition hover:bg-white/[0.03]">
            <div className="flex items-center justify-between font-mono text-[11px] uppercase tracking-wider text-[#9AA0AD]">
              <span>Concurrency Slot</span>
              <span
                className={`font-semibold ${
                  quota.hasActiveRun ? "text-[#FB923C]" : "text-[#4ADE80]"
                }`}
              >
                {quota.hasActiveRun ? "1 / 1 BUSY" : "AVAILABLE"}
              </span>
            </div>
            <div className="mt-2.5 flex items-center gap-2 font-mono text-xs text-[#D1D5DB]">
              <span
                className={`h-2 w-2 rounded-full ${
                  quota.hasActiveRun ? "bg-[#F97316] animate-pulse" : "bg-[#22C55E]"
                }`}
              />
              <span>
                {quota.hasActiveRun
                  ? "Pipeline execution in flight"
                  : "Ready for immediate dispatch"}
              </span>
            </div>
            <div className="mt-1.5 font-mono text-[11px] text-[#6B7280]">
              1 concurrent run per account
            </div>
          </div>
        </div>

        <NewRunForm
          disabled={Boolean(disabledReason)}
          disabledReason={disabledReason}
          defaultBranch={existingUser?.defaultBranch ?? ""}
        />

        {/* Recent Runs Ledger */}
        <section className="glass-panel overflow-hidden rounded-xl">
          <div className="flex items-center justify-between border-b border-white/10 bg-white/[0.03] px-5 py-3.5">
            <div className="flex items-center gap-2">
              <h2 className="font-display text-sm font-semibold text-[#F3F1EC]">
                Recent Runs
              </h2>
              <span className="rounded border border-white/10 bg-black/40 px-1.5 py-0.5 font-mono text-[10px] text-[#9AA0AD]">
                {recentRuns.length}
              </span>
            </div>
            <Link
              href="/runs"
              className="group inline-flex items-center gap-1 font-mono text-xs text-[#FB923C] transition hover:text-[#FDBA74]"
            >
              All runs
              <ArrowUpRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </Link>
          </div>

          {recentRuns.length === 0 ? (
            <div className="p-8 text-center text-sm text-[#9AA0AD]">
              No runs yet. Submit a public GitHub repository above to generate your first five tasks.
            </div>
          ) : (
            <div className="divide-y divide-white/10">
              {recentRuns.map((run) => (
                <div
                  key={run.id}
                  className="row-hover group flex flex-wrap items-center justify-between gap-3 px-5 py-3.5"
                >
                  <div className="min-w-0">
                    <Link
                      href={`/runs/${run.id}`}
                      className="block truncate font-mono text-sm font-medium text-[#F3F1EC] transition group-hover:text-[#FB923C]"
                    >
                      {formatRepoDisplay(run.repoUrl)}
                    </Link>
                    <div className="mt-1 flex flex-wrap items-center gap-3 font-mono text-[11px] text-[#6B7280]">
                      <code className="chip-hover rounded border border-white/10 bg-black/40 px-1.5 py-0.5 text-[#D1D5DB]">
                        {shortSha(run.commitSha)}
                      </code>
                      <span className="tabular-nums">{run._count.tasks} tasks</span>
                      <span className="tabular-nums">
                        {run.createdAt.toISOString().slice(0, 10)}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <RunStatusBadge status={run.status as RunStatus} />
                    <Link
                      href={`/runs/${run.id}`}
                      className="glass-pill group/btn inline-flex items-center gap-1 rounded px-2.5 py-1 font-mono text-xs text-[#D1D5DB] hover:text-[#F3F1EC]"
                    >
                      Inspect
                      <ArrowUpRight className="h-3 w-3 transition-transform duration-200 group-hover/btn:translate-x-0.5 group-hover/btn:-translate-y-0.5" />
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Quick Workbench Guardrails */}
        <div className="grid gap-4 sm:grid-cols-3">
          <SpotlightCard accent="copper" className="group p-4">
            <div className="flex items-center gap-2 font-mono text-xs font-semibold text-[#F3F1EC]">
              <Terminal className="h-3.5 w-3.5 text-[#F97316] transition-transform duration-200 group-hover:scale-110" />
              Allowlisted Verification
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-[#9AA0AD]">
              Runs <code className="text-[#D1D5DB]">npm/pnpm/yarn/bun test</code> or{" "}
              <code className="text-[#D1D5DB]">pytest</code> in Job A before AI synthesis starts.
            </p>
          </SpotlightCard>

          <SpotlightCard accent="green" className="group p-4">
            <div className="flex items-center gap-2 font-mono text-xs font-semibold text-[#F3F1EC]">
              <Layers className="h-3.5 w-3.5 text-[#22C55E] transition-transform duration-200 group-hover:scale-110" />
              Vector Diversity Gate
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-[#9AA0AD]">
              Cosine similarity ≤ 0.82 and module Jaccard checks enforce five distinct features.
            </p>
          </SpotlightCard>

          <SpotlightCard accent="copper" className="group p-4">
            <div className="flex items-center gap-2 font-mono text-xs font-semibold text-[#F3F1EC]">
              <ShieldCheck className="h-3.5 w-3.5 text-[#F97316] transition-transform duration-200 group-hover:scale-110" />
              Zero Source Retention
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-[#9AA0AD]">
              Cloned repos are wiped right after Job A; only sanitized maps & specs persist.
            </p>
          </SpotlightCard>
        </div>
      </main>
    </div>
  );
}
