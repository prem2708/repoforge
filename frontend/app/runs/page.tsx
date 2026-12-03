import { redirect } from "next/navigation";
import { auth } from "@clerk/nextjs/server";
import type { RunStatus } from "@repoforge/shared";
import { Navbar } from "@/components/navbar";
import { RunsHistoryTable } from "@/components/runs-history-table";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function RunsHistoryPage() {
  const { userId } = await auth();
  if (!userId) redirect("/sign-in");

  const runs = await prisma.run.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    take: 50,
    include: {
      _count: { select: { tasks: true } },
    },
  });

  const rows = runs.map((r) => ({
    id: r.id,
    repoUrl: r.repoUrl,
    commitSha: r.commitSha,
    status: r.status as RunStatus,
    tokenUsage: r.tokenUsage,
    createdAt: r.createdAt.toISOString(),
    taskCount: r._count.tasks,
  }));

  return (
    <div className="min-h-screen bg-[#0B0C0E]">
      <Navbar />
      <main className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6">
        <div className="border-b border-[#232730] pb-5">
          <div className="font-mono text-[11px] uppercase tracking-widest text-[#F97316]">
            Archive
          </div>
          <h1 className="mt-1 font-display text-2xl font-bold text-[#F3F1EC]">
            Run History
          </h1>
          <p className="mt-1 text-sm text-[#9AA0AD]">
            Reopen past repository analyses, export task bundles, or purge completed runs.
          </p>
        </div>
        <RunsHistoryTable initialRuns={rows} />
      </main>
    </div>
  );
}
