"use client";

import { useState } from "react";
import type { TaskOutput } from "@repoforge/shared";
import { AlertTriangle, CheckCircle2, RefreshCw } from "lucide-react";

interface TaskCardProps {
  task: TaskOutput;
  runBusy: boolean;
  onRegenerate: (ordinal: number, reason?: string) => Promise<void>;
}

export function TaskCard({ task, runBusy, onRegenerate }: TaskCardProps) {
  const [reason, setReason] = useState("");
  const [showRegenInput, setShowRegenInput] = useState(false);
  const [regenerating, setRegenerating] = useState(false);

  async function handleRegenerate() {
    setRegenerating(true);
    try {
      await onRegenerate(task.ordinal, reason || undefined);
      setShowRegenInput(false);
      setReason("");
    } finally {
      setRegenerating(false);
    }
  }

  return (
    <article className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-6">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-zinc-800/80 pb-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded bg-indigo-500/15 px-2 py-0.5 font-mono text-xs font-semibold text-indigo-300">
              {task.id}
            </span>
            <span className="rounded border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-xs font-medium text-emerald-300">
              {task.category}
            </span>
            {task.baselineWarning && (
              <span className="inline-flex items-center gap-1 rounded border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-xs text-amber-300">
                <AlertTriangle className="h-3 w-3" />
                Baseline Override
              </span>
            )}
          </div>
          <h3 className="mt-2 text-lg font-semibold text-zinc-50">{task.title}</h3>
        </div>

        <div className="flex items-center gap-3">
          <div className="text-right text-xs text-zinc-400">
            <div>Quality: {(task.qualityScore * 100).toFixed(0)}%</div>
            <div>Diversity: {(task.diversityScore * 100).toFixed(0)}%</div>
          </div>
          <button
            type="button"
            disabled={runBusy || regenerating}
            onClick={() => setShowRegenInput((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-1.5 text-xs font-medium text-zinc-200 transition hover:bg-zinc-700 disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${regenerating ? "animate-spin" : ""}`} />
            Regenerate
          </button>
        </div>
      </div>

      {showRegenInput && (
        <div className="mt-4 flex flex-col gap-2 rounded-lg border border-zinc-800 bg-zinc-950 p-3 sm:flex-row">
          <input
            type="text"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Optional guidance (e.g., focus on webhook retries instead)"
            className="flex-1 rounded-md border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-xs text-zinc-100 placeholder-zinc-500 focus:border-indigo-500 focus:outline-none"
          />
          <button
            type="button"
            disabled={regenerating || runBusy}
            onClick={handleRegenerate}
            className="rounded-md bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
          >
            {regenerating ? "Queuing..." : "Confirm Regenerate"}
          </button>
        </div>
      )}

      <p className="mt-4 text-sm leading-relaxed text-zinc-300">{task.description}</p>

      <div className="mt-5 grid gap-5 md:grid-cols-2">
        <div>
          <h4 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
            Expected Behavior
          </h4>
          <ul className="mt-2 list-disc space-y-1.5 pl-4 text-sm text-zinc-300">
            {task.expectedBehavior.map((item, idx) => (
              <li key={idx}>{item}</li>
            ))}
          </ul>
        </div>

        <div>
          <h4 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
            Acceptance Criteria
          </h4>
          <ul className="mt-2 space-y-1.5 text-sm text-zinc-300">
            {task.acceptanceCriteria.map((item, idx) => (
              <li key={idx} className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="mt-5 grid gap-4 rounded-lg border border-zinc-800/80 bg-zinc-950/60 p-4 sm:grid-cols-3">
        <div>
          <div className="text-xs font-semibold text-zinc-400">Modules</div>
          <div className="mt-1 flex flex-wrap gap-1">
            {task.repositoryContext.modules.map((m) => (
              <code
                key={m}
                className="rounded bg-zinc-800 px-1.5 py-0.5 text-xs text-zinc-200"
              >
                {m}
              </code>
            ))}
          </div>
        </div>
        <div>
          <div className="text-xs font-semibold text-zinc-400">Target Files</div>
          <div className="mt-1 flex flex-wrap gap-1">
            {task.repositoryContext.files.map((f) => (
              <code
                key={f}
                className="rounded bg-zinc-800 px-1.5 py-0.5 text-xs text-zinc-200"
              >
                {f}
              </code>
            ))}
          </div>
        </div>
        <div>
          <div className="text-xs font-semibold text-zinc-400">Models</div>
          <div className="mt-1 flex flex-wrap gap-1">
            {task.repositoryContext.models.length > 0 ? (
              task.repositoryContext.models.map((m) => (
                <code
                  key={m}
                  className="rounded bg-zinc-800 px-1.5 py-0.5 text-xs text-zinc-200"
                >
                  {m}
                </code>
              ))
            ) : (
              <span className="text-xs text-zinc-500">None</span>
            )}
          </div>
        </div>
      </div>

      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <div>
          <h4 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
            Implementation Hints
          </h4>
          <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-zinc-300">
            {task.implementationHints.map((hint, idx) => (
              <li key={idx}>{hint}</li>
            ))}
          </ul>
        </div>

        <div>
          <h4 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
            Validation Requirements
          </h4>
          <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-zinc-300">
            {task.validationRequirements.map((req, idx) => (
              <li key={idx}>{req}</li>
            ))}
          </ul>
        </div>
      </div>

      {task.validationNotes.length > 0 && (
        <div className="mt-4 rounded-lg border border-zinc-800 bg-zinc-950/70 p-3 text-xs text-zinc-400">
          <span className="font-semibold text-zinc-300">QA Notes: </span>
          {task.validationNotes.join(" · ")}
        </div>
      )}
    </article>
  );
}
