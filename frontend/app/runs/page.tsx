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
    <div className="min-h-screen bg-zinc-950">
      <Navbar />
      <main className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6">
        <div>
          <h1 className="text-2xl font-bold text-zinc-50">Run History</h1>
          <p className="mt-1 text-sm text-zinc-400">
            Reopen past repository analyses, export tasks, or delete completed runs.
          </p>
        </div>
        <RunsHistoryTable initialRuns={rows} />
      </main>
    </div>
  );
}
