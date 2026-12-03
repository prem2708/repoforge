"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  STAGE_LABELS,
  STAGE_NAMES,
  type ArchitectureMap,
  type RunStatus,
  type StageName,
  type StageStatus,
  type TaskOutput,
} from "@repoforge/shared";
import { AnimatePresence, motion } from "motion/react";
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  FileCode2,
  RefreshCw,
  Terminal,
  XCircle,
} from "lucide-react";
import type { LiveRunnerActivity } from "@/lib/runner-status";
import { RunStatusBadge, StageStatusBadge } from "./status-badge";
import { TaskCard } from "./task-card";
import { ArchitectureView } from "./architecture-view";
import { formatDuration, shortSha } from "@/lib/utils";

export interface RunDetailPayload {
  id: string;
  repoUrl: string;
  commitSha: string | null;
  branch: string | null;
  testCommand: string | null;
  overrideBaseline: boolean;
  status: RunStatus;
  errorCode: string | null;
  errorMessage: string | null;
  tokenUsage: number;
  createdAt: string;
  completedAt: string | null;
  hasArchitecture: boolean;
  stages: Array<{
    id: string;
    stage: StageName;
    status: StageStatus;
    message: string | null;
    startedAt: string;
    endedAt: string | null;
  }>;
  baseline: {
    passed: boolean;
    testCommand: string | null;
    passedCount: number | null;
    failedCount: number | null;
    durationMs: number | null;
    logExcerpt: string | null;
  } | null;
  tasks: TaskOutput[];
  runnerActivity?: LiveRunnerActivity | null;
}

function formatRepoDisplay(url: string): string {
  return url.replace(/^https?:\/\/(www\.)?github\.com\//i, "").replace(/\.git$/, "");
}

export function RunDetailClient({ initialRun }: { initialRun: RunDetailPayload }) {
  const [run, setRun] = useState<RunDetailPayload>(initialRun);
  const [tab, setTab] = useState<"tasks" | "architecture" | "logs">("tasks");
  const [architecture, setArchitecture] = useState<ArchitectureMap | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [forceExpanded, setForceExpanded] = useState<boolean | null>(null);
  const [copiedSha, setCopiedSha] = useState(false);
  const [copiedLog, setCopiedLog] = useState(false);
  const [elapsedSec, setElapsedSec] = useState<number>(() =>
    Math.max(0, Math.round((Date.now() - new Date(initialRun.createdAt).getTime()) / 1000))
  );

  const isBusy =
    run.status === "QUEUED" ||
    run.status === "RUNNING" ||
    run.status === "RATE_LIMITED";

  useEffect(() => {
    if (!isBusy) return;
    const t = setInterval(() => {
      setElapsedSec(
        Math.max(0, Math.round((Date.now() - new Date(run.createdAt).getTime()) / 1000))
      );
    }, 1000);
    return () => clearInterval(t);
  }, [isBusy, run.createdAt]);

  const refreshRun = useCallback(async () => {
    try {
      const res = await fetch(`/api/runs/${run.id}`, { cache: "no-store" });
      if (res.ok) {
        const next = (await res.json()) as RunDetailPayload;
        setRun(next);
      }
    } catch {
      // Ignore transient poll errors
    }
  }, [run.id]);

  useEffect(() => {
    if (!isBusy) return;
    const timer = setInterval(refreshRun, 2500);
    return () => clearInterval(timer);
  }, [isBusy, refreshRun]);

  useEffect(() => {
    if (run.hasArchitecture && !architecture) {
      fetch(`/api/runs/${run.id}/architecture`)
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (data) setArchitecture(data as ArchitectureMap);
        })
        .catch(() => undefined);
    }
  }, [run.hasArchitecture, run.id, architecture]);

  async function handleRegenerate(ordinal: number, reason?: string) {
    setActionError(null);
    const res = await fetch(`/api/runs/${run.id}/tasks/${ordinal}/regenerate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reason }),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setActionError(data?.error?.message ?? "Failed to regenerate task.");
      return;
    }
    await refreshRun();
  }

  async function handleCopySha() {
    if (!run.commitSha) return;
    try {
      await navigator.clipboard.writeText(run.commitSha);
      setCopiedSha(true);
      setTimeout(() => setCopiedSha(false), 1500);
    } catch {
      // Ignore clipboard failure
    }
  }

  async function handleCopyLog() {
    if (!run.baseline?.logExcerpt) return;
    try {
      await navigator.clipboard.writeText(run.baseline.logExcerpt);
      setCopiedLog(true);
      setTimeout(() => setCopiedLog(false), 1500);
    } catch {
      // Ignore clipboard failure
    }
  }

  const latestByStage = new Map<StageName, RunDetailPayload["stages"][number]>();
  for (const s of run.stages) {
    latestByStage.set(s.stage, s);
  }

  const tabs = [
    { id: "tasks" as const, label: `Generated Tasks (${run.tasks.length})`, icon: null },
    { id: "architecture" as const, label: "Architecture Map", icon: FileCode2 },
    { id: "logs" as const, label: "Stage & Sandbox Logs", icon: Terminal },
  ];

  return (
    <div className="space-y-6">
      {/* Command Header */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-white/10 pb-6">
        <div>
          <Link
            href="/dashboard"
            className="group mb-3 inline-flex items-center gap-1.5 font-mono text-xs text-[#9AA0AD] transition hover:text-[#F3F1EC]"
          >
            <ArrowLeft className="h-3.5 w-3.5 transition-transform duration-200 group-hover:-translate-x-0.5" />
            Dashboard
          </Link>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="font-display text-2xl font-bold text-[#F3F1EC]">
              {formatRepoDisplay(run.repoUrl)}
            </h1>
            <RunStatusBadge status={run.status} />
          </div>
          <div className="mt-2.5 flex flex-wrap items-center gap-3 font-mono text-xs text-[#9AA0AD]">
            <button
              type="button"
              onClick={handleCopySha}
              title="Copy full commit SHA"
              className="glass-pill inline-flex items-center gap-1.5 rounded px-2 py-0.5 text-[#F3F1EC]"
            >
              <span>sha:{shortSha(run.commitSha)}</span>
              {copiedSha ? (
                <Check className="h-3 w-3 text-[#22C55E]" />
              ) : (
                <Copy className="h-3 w-3 text-[#6B7280]" />
              )}
            </button>
            {run.branch && (
              <span className="glass-pill rounded px-2 py-0.5 text-[#D1D5DB]">
                branch:{run.branch}
              </span>
            )}
            <span className="tabular-nums">
              {run.tokenUsage.toLocaleString()} tokens
            </span>
            <a
              href={run.repoUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="group inline-flex items-center gap-1 text-[#FB923C] transition hover:text-[#FDBA74]"
            >
              GitHub
              <ExternalLink className="h-3 w-3 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </a>
          </div>
        </div>

        {run.tasks.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <a
              href={`/api/runs/${run.id}/export?format=md`}
              className="glass-pill group inline-flex items-center gap-1.5 rounded-md px-3 py-2 font-mono text-xs font-medium text-[#D1D5DB] hover:text-[#F3F1EC]"
            >
              <Download className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-y-0.5" />
              MD
            </a>
            <a
              href={`/api/runs/${run.id}/export?format=json`}
              className="glass-pill group inline-flex items-center gap-1.5 rounded-md px-3 py-2 font-mono text-xs font-medium text-[#D1D5DB] hover:text-[#F3F1EC]"
            >
              <Download className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-y-0.5" />
              JSON
            </a>
            <a
              href={`/api/runs/${run.id}/export?format=pdf`}
              className="group inline-flex items-center gap-1.5 rounded-md border border-[#F97316]/40 bg-[#F97316]/10 px-3 py-2 font-mono text-xs font-medium text-[#FB923C] transition hover:-translate-y-0.5 hover:bg-[#F97316]/20"
            >
              <Download className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-y-0.5" />
              PDF
            </a>
            <a
              href={`/api/runs/${run.id}/export?format=zip`}
              className="btn-forge group inline-flex items-center gap-1.5 rounded-md px-3.5 py-2 font-mono text-xs font-semibold"
            >
              <Download className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-y-0.5" />
              ZIP Bundle
            </a>
          </div>
        )}
      </div>

      {actionError && (
        <div className="rounded-md border border-[#EF4444]/35 bg-[#EF4444]/10 p-3 text-xs text-[#FCA5A5]">
          {actionError}
        </div>
      )}

      {isBusy && (
        <motion.div
          initial={{ opacity: 0, y: -6 }}
          animate={{ opacity: 1, y: 0 }}
          className="glass-panel flex flex-wrap items-center justify-between gap-3 rounded-xl border-[#F97316]/40 px-4 py-3.5 text-sm"
        >
          <div className="flex items-center gap-3">
            <span className="relative flex h-2.5 w-2.5">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#22C55E] opacity-75" />
              <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-[#22C55E]" />
            </span>
            <div>
              <div className="flex items-center gap-2 font-medium text-[#F3F1EC]">
                <Activity className="h-4 w-4 text-[#F97316]" />
                <span>
                  {run.runnerActivity?.jobName
                    ? `${run.runnerActivity.jobName}${run.runnerActivity.stepName ? ` — ${run.runnerActivity.stepName}` : ""}`
                    : run.status === "QUEUED"
                      ? "Waiting for GitHub Actions runner to start..."
                      : "Pipeline is actively running..."}
                </span>
              </div>
              <div className="mt-0.5 font-mono text-xs text-[#FDBA74]/85">
                Elapsed: {Math.floor(elapsedSec / 60)}m {elapsedSec % 60}s · Polling 2.5s
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {run.runnerActivity?.htmlUrl && (
              <a
                href={run.runnerActivity.htmlUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="group inline-flex items-center gap-1.5 rounded border border-[#F97316]/40 bg-black/45 px-3 py-1.5 font-mono text-xs text-[#FDBA74] transition hover:border-[#F97316]"
              >
                Live Runner Logs
                <ExternalLink className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </a>
            )}
            <button
              type="button"
              onClick={refreshRun}
              className="glass-pill group inline-flex items-center gap-1 rounded px-2.5 py-1.5 font-mono text-xs text-[#D1D5DB] hover:text-[#F3F1EC]"
            >
              <RefreshCw className="h-3.5 w-3.5 transition-transform duration-300 group-hover:rotate-90" />
              Refresh
            </button>
          </div>
        </motion.div>
      )}

      {run.errorMessage && (
        <div className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-[#F43F5E]/35 bg-[#F43F5E]/10 p-4 text-sm text-[#FECDD3] backdrop-blur-md">
          <div className="flex items-start gap-2.5">
            <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-[#F43F5E]" />
            <div>
              <div className="font-mono text-xs font-semibold uppercase tracking-wider">
                {run.errorCode ?? "RUN_ERROR"}
              </div>
              <p className="mt-1 text-sm text-[#FFE4E6]">{run.errorMessage}</p>
            </div>
          </div>
          {run.runnerActivity?.htmlUrl && (
            <a
              href={run.runnerActivity.htmlUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded border border-[#F43F5E]/40 bg-black/45 px-3 py-1.5 font-mono text-xs text-[#FECDD3] transition hover:border-[#F43F5E]"
            >
              Open Runner Logs
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          )}
        </div>
      )}

      {/* 7-Stage Pipeline Rail */}
      <section className="glass-panel overflow-hidden rounded-xl">
        <div className="flex items-center justify-between border-b border-white/10 bg-white/[0.03] px-5 py-3">
          <h2 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#9AA0AD]">
            Pipeline Stage Rail
          </h2>
          <span className="font-mono text-[11px] text-[#6B7280]">
            {STAGE_NAMES.filter((s) => latestByStage.get(s)?.status === "SUCCEEDED").length}/
            {STAGE_NAMES.length} complete
          </span>
        </div>
        <div className="grid divide-y divide-white/10 sm:grid-cols-2 sm:divide-x lg:grid-cols-4">
          {STAGE_NAMES.map((stageName, i) => {
            const ev = latestByStage.get(stageName);
            const st: StageStatus = ev?.status ?? "PENDING";
            return (
              <div
                key={stageName}
                className="group p-3.5 transition duration-150 hover:bg-white/[0.04]"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[10px] text-[#6B7280] transition-colors group-hover:text-[#F97316]">
                    0{i + 1}
                  </span>
                  <StageStatusBadge status={st} />
                </div>
                <div className="mt-1.5 text-xs font-medium text-[#F3F1EC]">
                  {STAGE_LABELS[stageName]}
                </div>
                {ev?.message && (
                  <p className="mt-1 line-clamp-2 text-[11px] leading-snug text-[#9AA0AD]">
                    {ev.message}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Baseline Summary */}
      {run.baseline && (
        <section className="glass-card flex flex-wrap items-center justify-between gap-3 rounded-xl px-5 py-3.5 transition hover:border-white/15">
          <div className="flex items-center gap-2.5">
            {run.baseline.passed ? (
              <CheckCircle2 className="h-4 w-4 text-[#22C55E]" />
            ) : (
              <AlertTriangle className="h-4 w-4 text-[#F43F5E]" />
            )}
            <h2 className="font-display text-sm font-semibold text-[#F3F1EC]">
              Baseline Verification:{" "}
              <span className={run.baseline.passed ? "text-[#4ADE80]" : "text-[#FDA4AF]"}>
                {run.baseline.passed ? "Verified Passing" : "Failed"}
              </span>
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-4 font-mono text-xs text-[#9AA0AD] tabular-nums">
            {run.baseline.testCommand && (
              <code className="chip-hover rounded border border-white/10 bg-black/45 px-2 py-0.5 text-[#F3F1EC]">
                $ {run.baseline.testCommand}
              </code>
            )}
            {run.baseline.passedCount !== null && (
              <span className="text-[#86EFAC]">{run.baseline.passedCount} passed</span>
            )}
            {run.baseline.failedCount !== null && (
              <span className={run.baseline.failedCount > 0 ? "text-[#FDA4AF]" : ""}>
                {run.baseline.failedCount} failed
              </span>
            )}
            <span>{formatDuration(run.baseline.durationMs)}</span>
          </div>
        </section>
      )}

      {/* Workspace Tabs with Animated Indicator */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10">
        <div className="flex gap-6">
          {tabs.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`relative inline-flex items-center gap-1.5 pb-3 font-mono text-xs font-semibold uppercase tracking-wider transition ${
                  active ? "text-[#F3F1EC]" : "text-[#6B7280] hover:text-[#D1D5DB]"
                }`}
              >
                {Icon && <Icon className="h-3.5 w-3.5" />}
                {item.label}
                {active && (
                  <motion.span
                    layoutId="run-detail-tab-underline"
                    transition={{ type: "spring", stiffness: 450, damping: 34 }}
                    className="absolute inset-x-0 -bottom-px h-[2px] bg-[#F97316]"
                  />
                )}
              </button>
            );
          })}
        </div>

        {tab === "tasks" && run.tasks.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 pb-2">
            <div className="flex items-center gap-1">
              {run.tasks.map((t) => (
                <a
                  key={t.id}
                  href={`#${t.id}`}
                  className="chip-hover glass-pill rounded px-2 py-1 font-mono text-[10px] text-[#9AA0AD] hover:text-[#F3F1EC]"
                >
                  {t.id}
                </a>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setForceExpanded((prev) => (prev === false ? true : false))}
              className="glass-pill rounded px-2.5 py-1 font-mono text-[10px] text-[#D1D5DB]"
            >
              {forceExpanded === false ? "Expand All" : "Collapse All"}
            </button>
          </div>
        )}
      </div>

      <AnimatePresence mode="wait">
        {tab === "tasks" && (
          <motion.div
            key="tab-tasks"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.18 }}
            className="space-y-4"
          >
            {run.tasks.length === 0 ? (
              <div className="glass-panel rounded-xl p-10 text-center text-sm text-[#9AA0AD]">
                {isBusy
                  ? "Pipeline is currently running. Generated tasks will appear here automatically."
                  : "No tasks were generated for this run."}
              </div>
            ) : (
              run.tasks.map((task) => (
                <TaskCard
                  key={task.id}
                  task={task}
                  runBusy={isBusy}
                  forceExpanded={forceExpanded}
                  onRegenerate={handleRegenerate}
                />
              ))
            )}
          </motion.div>
        )}

        {tab === "architecture" && (
          <motion.div
            key="tab-architecture"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.18 }}
          >
            {architecture ? (
              <ArchitectureView arch={architecture} />
            ) : (
              <div className="glass-panel rounded-xl p-10 text-center text-sm text-[#9AA0AD]">
                Architecture map is not available yet.
              </div>
            )}
          </motion.div>
        )}

        {tab === "logs" && (
          <motion.div
            key="tab-logs"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.18 }}
            className="space-y-4"
          >
            <div className="glass-panel overflow-hidden rounded-xl">
              <div className="border-b border-white/10 bg-white/[0.03] px-5 py-3">
                <h3 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#9AA0AD]">
                  Stage Event Timeline
                </h3>
              </div>
              <div className="divide-y divide-white/10 text-xs">
                {run.stages.map((ev) => (
                  <div
                    key={ev.id}
                    className="row-hover flex flex-wrap items-center justify-between gap-2 px-5 py-3"
                  >
                    <div className="font-mono">
                      <span className="text-[#F3F1EC]">{ev.stage}</span>
                      {ev.message && (
                        <span className="ml-2 text-[#9AA0AD]">— {ev.message}</span>
                      )}
                    </div>
                    <StageStatusBadge status={ev.status} />
                  </div>
                ))}
              </div>
            </div>

            {run.baseline?.logExcerpt && (
              <div className="glass-panel overflow-hidden rounded-xl">
                <div className="flex items-center justify-between border-b border-white/10 bg-white/[0.03] px-5 py-3">
                  <h3 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#9AA0AD]">
                    Sandbox Baseline Log Excerpt
                  </h3>
                  <button
                    type="button"
                    onClick={handleCopyLog}
                    className="glass-pill inline-flex items-center gap-1.5 rounded px-2.5 py-1 font-mono text-[11px] text-[#D1D5DB] hover:text-[#F3F1EC]"
                  >
                    {copiedLog ? (
                      <>
                        <Check className="h-3 w-3 text-[#22C55E]" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" />
                        Copy Log
                      </>
                    )}
                  </button>
                </div>
                <pre className="max-h-96 overflow-auto whitespace-pre-wrap bg-black/45 p-5 font-mono text-xs leading-relaxed text-[#D1D5DB]">
                  {run.baseline.logExcerpt}
                </pre>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
