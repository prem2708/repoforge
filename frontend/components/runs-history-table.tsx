"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { RunStatus } from "@repoforge/shared";
import { Trash2 } from "lucide-react";
import { RunStatusBadge } from "./status-badge";
import { shortSha } from "@/lib/utils";

export interface RunHistoryRow {
  id: string;
  repoUrl: string;
  commitSha: string | null;
  status: RunStatus;
  tokenUsage: number;
  createdAt: string;
  taskCount: number;
}

export function RunsHistoryTable({ initialRuns }: { initialRuns: RunHistoryRow[] }) {
  const router = useRouter();
  const [runs, setRuns] = useState(initialRuns);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  async function handleDelete(id: string) {
    setDeletingId(id);
    try {
      const res = await fetch(`/api/runs/${id}`, { method: "DELETE" });
      if (res.ok) {
        setRuns((prev) => prev.filter((r) => r.id !== id));
        router.refresh();
      }
    } finally {
      setDeletingId(null);
    }
  }

  if (runs.length === 0) {
    return (
      <div className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-8 text-center text-sm text-zinc-400">
        No runs found in your history.
      </div>
    );
  }

  return (
    <div className="overflow-x-auto rounded-xl border border-zinc-800 bg-zinc-900/60">
      <table className="w-full text-left text-sm">
        <thead className="border-b border-zinc-800 text-xs uppercase tracking-wider text-zinc-400">
          <tr>
            <th className="px-4 py-3">Repository</th>
            <th className="px-4 py-3">Commit</th>
            <th className="px-4 py-3">Status</th>
            <th className="px-4 py-3">Tasks</th>
            <th className="px-4 py-3">Tokens</th>
            <th className="px-4 py-3">Created</th>
            <th className="px-4 py-3 text-right">Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-zinc-800/80 text-zinc-200">
          {runs.map((run) => (
            <tr key={run.id} className="hover:bg-zinc-900/90">
              <td className="px-4 py-3 font-medium">
                <Link href={`/runs/${run.id}`} className="hover:text-indigo-400">
                  {run.repoUrl}
                </Link>
              </td>
              <td className="px-4 py-3 font-mono text-xs text-zinc-400">
                {shortSha(run.commitSha)}
              </td>
              <td className="px-4 py-3">
                <RunStatusBadge status={run.status} />
              </td>
              <td className="px-4 py-3 text-xs text-zinc-400">{run.taskCount}</td>
              <td className="px-4 py-3 text-xs text-zinc-400">
                {run.tokenUsage.toLocaleString()}
              </td>
              <td className="px-4 py-3 text-xs text-zinc-400">
                {run.createdAt.slice(0, 10)}
              </td>
              <td className="px-4 py-3 text-right">
                <div className="inline-flex items-center gap-2">
                  <Link
                    href={`/runs/${run.id}`}
                    className="rounded-md border border-zinc-700 px-2.5 py-1 text-xs text-zinc-300 hover:bg-zinc-800"
                  >
                    Open
                  </Link>
                  <button
                    type="button"
                    aria-label={`Delete run ${run.id}`}
                    disabled={deletingId === run.id}
                    onClick={() => handleDelete(run.id)}
                    className="rounded-md border border-zinc-800 p-1.5 text-zinc-400 hover:border-rose-500/40 hover:text-rose-400 disabled:opacity-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
