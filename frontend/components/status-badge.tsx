import type { RunStatus, StageStatus } from "@repoforge/shared";
import { cn } from "@/lib/utils";

const RUN_BADGE_STYLES: Record<RunStatus, string> = {
  QUEUED: "bg-zinc-800 text-zinc-300 border-zinc-700",
  RUNNING: "bg-indigo-500/15 text-indigo-300 border-indigo-500/30 animate-pulse",
  RATE_LIMITED: "bg-amber-500/15 text-amber-300 border-amber-500/30",
  BASELINE_FAILED: "bg-rose-500/15 text-rose-300 border-rose-500/30",
  FAILED: "bg-red-500/15 text-red-300 border-red-500/30",
  COMPLETED: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
};

const STAGE_BADGE_STYLES: Record<StageStatus, string> = {
  PENDING: "bg-zinc-800 text-zinc-400 border-zinc-700",
  RUNNING: "bg-indigo-500/15 text-indigo-300 border-indigo-500/30",
  SUCCEEDED: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  FAILED: "bg-red-500/15 text-red-300 border-red-500/30",
  SKIPPED: "bg-amber-500/15 text-amber-300 border-amber-500/30",
};

export function RunStatusBadge({ status }: { status: RunStatus }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium",
        RUN_BADGE_STYLES[status] ?? RUN_BADGE_STYLES.QUEUED
      )}
    >
      {status.replace("_", " ")}
    </span>
  );
}

export function StageStatusBadge({ status }: { status: StageStatus }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium",
        STAGE_BADGE_STYLES[status] ?? STAGE_BADGE_STYLES.PENDING
      )}
    >
      {status}
    </span>
  );
}
