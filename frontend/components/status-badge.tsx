import type { RunStatus, StageStatus } from "@repoforge/shared";
import { cn } from "@/lib/utils";

const RUN_BADGE_STYLES: Record<RunStatus, { pill: string; dot: string }> = {
  QUEUED: {
    pill: "border-[#2D3340] bg-[#161920] text-[#A1A6B3]",
    dot: "bg-[#9AA0AD]",
  },
  RUNNING: {
    pill: "border-[#F97316]/40 bg-[#F97316]/10 text-[#FDBA74]",
    dot: "bg-[#F97316] animate-pulse",
  },
  RATE_LIMITED: {
    pill: "border-[#F59E0B]/40 bg-[#F59E0B]/10 text-[#FCD34D]",
    dot: "bg-[#F59E0B] animate-pulse",
  },
  BASELINE_FAILED: {
    pill: "border-[#F43F5E]/40 bg-[#F43F5E]/10 text-[#FDA4AF]",
    dot: "bg-[#F43F5E]",
  },
  FAILED: {
    pill: "border-[#EF4444]/40 bg-[#EF4444]/10 text-[#FCA5A5]",
    dot: "bg-[#EF4444]",
  },
  COMPLETED: {
    pill: "border-[#22C55E]/35 bg-[#22C55E]/10 text-[#86EFAC]",
    dot: "bg-[#22C55E]",
  },
};

const STAGE_BADGE_STYLES: Record<StageStatus, string> = {
  PENDING: "border-[#272C36] bg-[#14171C] text-[#6B7280]",
  RUNNING: "border-[#F97316]/40 bg-[#F97316]/12 text-[#FDBA74]",
  SUCCEEDED: "border-[#22C55E]/35 bg-[#22C55E]/10 text-[#86EFAC]",
  FAILED: "border-[#EF4444]/40 bg-[#EF4444]/10 text-[#FCA5A5]",
  SKIPPED: "border-[#F59E0B]/40 bg-[#F59E0B]/10 text-[#FCD34D]",
};

export function RunStatusBadge({ status }: { status: RunStatus }) {
  const style = RUN_BADGE_STYLES[status] ?? RUN_BADGE_STYLES.QUEUED;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded border px-2 py-0.5 font-mono text-[11px] font-medium uppercase tracking-wider",
        style.pill
      )}
    >
      <span className={cn("h-1.5 w-1.5 rounded-full", style.dot)} />
      {status.replace("_", " ")}
    </span>
  );
}

export function StageStatusBadge({ status }: { status: StageStatus }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded border px-1.5 py-0.5 font-mono text-[10px] font-medium uppercase tracking-wider",
        STAGE_BADGE_STYLES[status] ?? STAGE_BADGE_STYLES.PENDING
      )}
    >
      {status}
    </span>
  );
}
