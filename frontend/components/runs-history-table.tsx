"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { RunStatus } from "@repoforge/shared";
import { motion } from "motion/react";
import { ArrowUpRight, Search, Trash2 } from "lucide-react";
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

type FilterTab = "ALL" | "COMPLETED" | "ACTIVE" | "FAILED";

function formatRepoDisplay(url: string): string {
  return url.replace(/^https?:\/\/(www\.)?github\.com\//i, "").replace(/\.git$/, "");
}

export function RunsHistoryTable({ initialRuns }: { initialRuns: RunHistoryRow[] }) {
  const router = useRouter();
  const [runs, setRuns] = useState(initialRuns);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<FilterTab>("ALL");

  const counts = useMemo(() => {
    let completed = 0;
    let active = 0;
    let failed = 0;
    for (const r of runs) {
      if (r.status === "COMPLETED") completed++;
      else if (r.status === "QUEUED" || r.status === "RUNNING" || r.status === "RATE_LIMITED")
        active++;
      else if (r.status === "FAILED" || r.status === "BASELINE_FAILED") failed++;
    }
    return { ALL: runs.length, COMPLETED: completed, ACTIVE: active, FAILED: failed };
  }, [runs]);

  const filteredRuns = useMemo(() => {
    const q = query.trim().toLowerCase();
    return runs.filter((r) => {
      if (filter === "COMPLETED" && r.status !== "COMPLETED") return false;
      if (
        filter === "ACTIVE" &&
        r.status !== "QUEUED" &&
        r.status !== "RUNNING" &&
        r.status !== "RATE_LIMITED"
      ) {
        return false;
      }
      if (
        filter === "FAILED" &&
        r.status !== "FAILED" &&
        r.status !== "BASELINE_FAILED"
      ) {
        return false;
      }
      if (!q) return true;
      return (
        r.repoUrl.toLowerCase().includes(q) ||
        (r.commitSha ?? "").toLowerCase().includes(q)
      );
    });
  }, [runs, query, filter]);

  async function handleDelete(id: string) {
    setDeletingId(id);
    try {
      const res = await fetch(`/api/runs/${id}`, { method: "DELETE" });
      if (res.ok) {
        setRuns((prev) => prev.filter((r) => r.id !== id));
        setConfirmDeleteId(null);
        router.refresh();
      }
    } finally {
      setDeletingId(null);
    }
  }

  if (runs.length === 0) {
    return (
      <div className="glass-panel rounded-xl p-10 text-center text-sm text-[#9AA0AD]">
        No runs found in your history.{" "}
        <Link href="/dashboard" className="text-[#FB923C] hover:underline">
          Start a run →
        </Link>
      </div>
    );
  }

  return (
    <div className="glass-panel overflow-hidden rounded-xl">
      {/* Filter Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 bg-white/[0.03] px-4 py-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {(["ALL", "COMPLETED", "ACTIVE", "FAILED"] as const).map((tab) => {
            const active = filter === tab;
            return (
              <button
                key={tab}
                type="button"
                onClick={() => setFilter(tab)}
                className={`relative rounded px-2.5 py-1 font-mono text-[11px] uppercase tracking-wider transition ${
                  active
                    ? "font-semibold text-[#0B0C0E]"
                    : "text-[#9AA0AD] hover:bg-white/[0.04] hover:text-[#F3F1EC]"
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="runs-filter-pill"
                    transition={{ type: "spring", stiffness: 440, damping: 32 }}
                    className="absolute inset-0 -z-10 rounded bg-[#F97316]"
                  />
                )}
                {tab} ({counts[tab]})
              </button>
            );
          })}
        </div>
        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#6B7280]" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter by repo or SHA..."
            className="w-full rounded border border-white/10 bg-black/45 py-1.5 pl-8 pr-3 font-mono text-xs text-[#F3F1EC] placeholder-[#4B5563] transition hover:border-white/20 focus:border-[#F97316] focus:outline-none"
          />
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-white/10 bg-black/30 font-mono text-[10px] uppercase tracking-wider text-[#6B7280]">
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
          <tbody className="divide-y divide-white/10 text-[#D1D5DB]">
            {filteredRuns.length === 0 ? (
              <tr>
                <td
                  colSpan={7}
                  className="px-4 py-8 text-center font-mono text-xs text-[#6B7280]"
                >
                  No runs match the current filter.
                </td>
              </tr>
            ) : (
              filteredRuns.map((run) => (
                <tr key={run.id} className="row-hover group">
                  <td className="px-4 py-3 font-mono text-xs font-medium text-[#F3F1EC]">
                    <Link
                      href={`/runs/${run.id}`}
                      className="transition group-hover:text-[#FB923C]"
                    >
                      {formatRepoDisplay(run.repoUrl)}
                    </Link>
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-[#9AA0AD]">
                    <code className="chip-hover rounded border border-white/10 bg-black/45 px-1.5 py-0.5 text-[#D1D5DB]">
                      {shortSha(run.commitSha)}
                    </code>
                  </td>
                  <td className="px-4 py-3">
                    <RunStatusBadge status={run.status} />
                  </td>
                  <td className="px-4 py-3 font-mono text-xs tabular-nums text-[#9AA0AD]">
                    {run.taskCount}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs tabular-nums text-[#9AA0AD]">
                    {run.tokenUsage.toLocaleString()}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs tabular-nums text-[#6B7280]">
                    {run.createdAt.slice(0, 10)}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-2">
                      <Link
                        href={`/runs/${run.id}`}
                        className="glass-pill group/btn inline-flex items-center gap-1 rounded px-2.5 py-1 font-mono text-xs text-[#D1D5DB] hover:text-[#F3F1EC]"
                      >
                        Open
                        <ArrowUpRight className="h-3 w-3 transition-transform duration-200 group-hover/btn:translate-x-0.5 group-hover/btn:-translate-y-0.5" />
                      </Link>
                      {confirmDeleteId === run.id ? (
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            disabled={deletingId === run.id}
                            onClick={() => handleDelete(run.id)}
                            className="rounded bg-[#EF4444] px-2 py-1 font-mono text-[11px] font-semibold text-white transition hover:bg-[#DC2626] disabled:opacity-50"
                          >
                            {deletingId === run.id ? "..." : "Confirm"}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="rounded border border-white/15 px-2 py-1 font-mono text-[11px] text-[#9AA0AD] transition hover:text-[#F3F1EC]"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          aria-label={`Delete run ${run.id}`}
                          onClick={() => setConfirmDeleteId(run.id)}
                          className="rounded border border-white/10 bg-black/40 p-1.5 text-[#6B7280] transition hover:-translate-y-0.5 hover:border-[#EF4444]/40 hover:bg-[#EF4444]/10 hover:text-[#FCA5A5]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
