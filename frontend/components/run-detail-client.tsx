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
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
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

export function RunDetailClient({ initialRun }: { initialRun: RunDetailPayload }) {
  const [run, setRun] = useState<RunDetailPayload>(initialRun);
  const [tab, setTab] = useState<"tasks" | "architecture" | "logs">("tasks");
  const [architecture, setArchitecture] = useState<ArchitectureMap | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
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

  const latestByStage = new Map<StageName, RunDetailPayload["stages"][number]>();
  for (const s of run.stages) {
    latestByStage.set(s.stage, s);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <Link
            href="/dashboard"
            className="mb-2 inline-flex items-center gap-1 text-xs text-zinc-400 hover:text-zinc-200"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Dashboard
          </Link>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-xl font-bold text-zinc-50">{run.repoUrl}</h1>
            <RunStatusBadge status={run.status} />
          </div>
          <div className="mt-1.5 flex flex-wrap items-center gap-3 text-xs text-zinc-400">
            <span>
              Commit:{" "}
              <code className="rounded bg-zinc-800 px-1.5 py-0.5 text-zinc-200">
                {shortSha(run.commitSha)}
              </code>
            </span>
            {run.branch && <span>Branch: {run.branch}</span>}
            <span>Tokens: {run.tokenUsage.toLocaleString()}</span>
          </div>
        </div>

        {run.tasks.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <a
              href={`/api/runs/${run.id}/export?format=md`}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs font-medium text-zinc-200 hover:bg-zinc-800"
            >
              <Download className="h-3.5 w-3.5" />
              Markdown
            </a>
            <a
              href={`/api/runs/${run.id}/export?format=json`}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs font-medium text-zinc-200 hover:bg-zinc-800"
            >
              <Download className="h-3.5 w-3.5" />
              JSON
            </a>
            <a
              href={`/api/runs/${run.id}/export?format=pdf`}
              className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-500/40 bg-indigo-500/15 px-3 py-2 text-xs font-medium text-indigo-200 hover:bg-indigo-500/25"
            >
              <Download className="h-3.5 w-3.5" />
              PDF Report
            </a>
            <a
              href={`/api/runs/${run.id}/export?format=zip`}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-medium text-white hover:bg-indigo-500"
            >
              <Download className="h-3.5 w-3.5" />
              ZIP Bundle
            </a>
          </div>
        )}
      </div>

      {actionError && (
        <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-200">
          {actionError}
        </div>
      )}

      {isBusy && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-indigo-500/30 bg-indigo-500/10 px-4 py-3 text-sm">
          <div className="flex items-center gap-3">
            <span className="relative flex h-2.5 w-2.5">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-500" />
            </span>
            <div>
              <div className="flex items-center gap-2 font-medium text-indigo-100">
                <Activity className="h-4 w-4 text-indigo-300" />
                <span>
                  {run.runnerActivity?.jobName
                    ? `${run.runnerActivity.jobName}${run.runnerActivity.stepName ? ` — ${run.runnerActivity.stepName}` : ""}`
                    : run.status === "QUEUED"
                      ? "Waiting for GitHub Actions runner to start..."
                      : "Pipeline is actively running..."}
                </span>
              </div>
              <div className="mt-0.5 text-xs text-indigo-200/80">
                Elapsed: {Math.floor(elapsedSec / 60)}m {elapsedSec % 60}s · Auto-refreshing every 2.5s
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {run.runnerActivity?.htmlUrl && (
              <a
                href={run.runnerActivity.htmlUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-400/30 bg-indigo-950/60 px-3 py-1.5 text-xs font-medium text-indigo-200 hover:bg-indigo-900/60"
              >
                View Live Runner Logs
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}
            <button
              type="button"
              onClick={refreshRun}
              className="inline-flex items-center gap-1 rounded-lg border border-zinc-700 bg-zinc-900 px-2.5 py-1.5 text-xs text-zinc-200 hover:bg-zinc-800"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Refresh
            </button>
          </div>
        </div>
      )}

      {run.errorMessage && (
        <div className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-sm text-rose-200">
          <div className="flex items-start gap-2.5">
            <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-400" />
            <div>
              <div className="font-semibold">{run.errorCode ?? "RUN_ERROR"}</div>
              <p className="mt-0.5 text-rose-200/90">{run.errorMessage}</p>
            </div>
          </div>
          {run.runnerActivity?.htmlUrl && (
            <a
              href={run.runnerActivity.htmlUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-rose-400/30 bg-rose-950/50 px-3 py-1.5 text-xs font-medium text-rose-200 hover:bg-rose-900/50"
            >
              Open Runner Logs
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          )}
        </div>
      )}

      {/* Pipeline Stages */}
      <section className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-5">
        <h2 className="mb-3 text-sm font-semibold text-zinc-200">
          Pipeline Progress
        </h2>
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          {STAGE_NAMES.map((stageName) => {
            const ev = latestByStage.get(stageName);
            const st: StageStatus = ev?.status ?? "PENDING";
            return (
              <div
                key={stageName}
                className="rounded-lg border border-zinc-800 bg-zinc-950/70 p-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-zinc-200">
                    {STAGE_LABELS[stageName]}
                  </span>
                  <StageStatusBadge status={st} />
                </div>
                {ev?.message && (
                  <p className="mt-1.5 line-clamp-2 text-[11px] text-zinc-400">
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
        <section className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              {run.baseline.passed ? (
                <CheckCircle2 className="h-5 w-5 text-emerald-400" />
              ) : (
                <AlertTriangle className="h-5 w-5 text-rose-400" />
              )}
              <h2 className="text-sm font-semibold text-zinc-100">
                Baseline Verification:{" "}
                {run.baseline.passed ? "Verified Passing" : "Failed"}
              </h2>
            </div>
            <div className="flex flex-wrap items-center gap-4 text-xs text-zinc-400">
              {run.baseline.testCommand && (
                <span>
                  Command:{" "}
                  <code className="text-zinc-200">{run.baseline.testCommand}</code>
                </span>
              )}
              {run.baseline.passedCount !== null && (
                <span>Passed: {run.baseline.passedCount}</span>
              )}
              {run.baseline.failedCount !== null && (
                <span>Failed: {run.baseline.failedCount}</span>
              )}
              <span>Duration: {formatDuration(run.baseline.durationMs)}</span>
            </div>
          </div>
        </section>
      )}

      {/* Tabs */}
      <div className="border-b border-zinc-800">
        <div className="flex gap-4">
          <button
            type="button"
            onClick={() => setTab("tasks")}
            className={`border-b-2 pb-2.5 text-sm font-medium transition ${
              tab === "tasks"
                ? "border-indigo-500 text-indigo-400"
                : "border-transparent text-zinc-400 hover:text-zinc-200"
            }`}
          >
            Generated Tasks ({run.tasks.length})
          </button>
          <button
            type="button"
            onClick={() => setTab("architecture")}
            className={`inline-flex items-center gap-1.5 border-b-2 pb-2.5 text-sm font-medium transition ${
              tab === "architecture"
                ? "border-indigo-500 text-indigo-400"
                : "border-transparent text-zinc-400 hover:text-zinc-200"
            }`}
          >
            <FileCode2 className="h-4 w-4" />
            Architecture Map
          </button>
          <button
            type="button"
            onClick={() => setTab("logs")}
            className={`inline-flex items-center gap-1.5 border-b-2 pb-2.5 text-sm font-medium transition ${
              tab === "logs"
                ? "border-indigo-500 text-indigo-400"
                : "border-transparent text-zinc-400 hover:text-zinc-200"
            }`}
          >
            <Terminal className="h-4 w-4" />
            Stage & Sandbox Logs
          </button>
        </div>
      </div>

      {tab === "tasks" && (
        <div className="space-y-4">
          {run.tasks.length === 0 ? (
            <div className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-8 text-center text-sm text-zinc-400">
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
                onRegenerate={handleRegenerate}
              />
            ))
          )}
        </div>
      )}

      {tab === "architecture" && (
        <div>
          {architecture ? (
            <ArchitectureView arch={architecture} />
          ) : (
            <div className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-8 text-center text-sm text-zinc-400">
              Architecture map is not available yet.
            </div>
          )}
        </div>
      )}

      {tab === "logs" && (
        <div className="space-y-4">
          <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-4">
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-zinc-400">
              Stage Event Timeline
            </h3>
            <div className="space-y-2 text-xs">
              {run.stages.map((ev) => (
                <div
                  key={ev.id}
                  className="flex items-center justify-between border-b border-zinc-800/60 pb-1.5"
                >
                  <div>
                    <span className="font-mono text-zinc-200">{ev.stage}</span>
                    {ev.message && (
                      <span className="ml-2 text-zinc-400">— {ev.message}</span>
                    )}
                  </div>
                  <StageStatusBadge status={ev.status} />
                </div>
              ))}
            </div>
          </div>

          {run.baseline?.logExcerpt && (
            <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-4">
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-zinc-400">
                Sandbox Baseline Log Excerpt
              </h3>
              <pre className="max-h-96 overflow-auto whitespace-pre-wrap text-xs text-zinc-300">
                {run.baseline.logExcerpt}
              </pre>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
