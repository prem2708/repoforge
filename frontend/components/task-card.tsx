"use client";

import { useEffect, useState } from "react";
import type { TaskOutput } from "@repoforge/shared";
import { AnimatePresence, motion } from "motion/react";
import {
  AlertTriangle,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  RefreshCw,
} from "lucide-react";

interface TaskCardProps {
  task: TaskOutput;
  runBusy: boolean;
  forceExpanded?: boolean | null;
  onRegenerate: (ordinal: number, reason?: string) => Promise<void>;
}

function formatTaskMarkdown(task: TaskOutput): string {
  const lines: string[] = [
    `# ${task.id}: ${task.title}`,
    "",
    `- **Category:** ${task.category}`,
    `- **Commit SHA:** \`${task.baselineCommitSha}\``,
    `- **Quality:** ${(task.qualityScore * 100).toFixed(0)}% | **Diversity:** ${(task.diversityScore * 100).toFixed(0)}%`,
    "",
    "## Description",
    task.description,
    "",
    "## Expected Behavior",
    ...task.expectedBehavior.map((b) => `- ${b}`),
    "",
    "## Acceptance Criteria",
    ...task.acceptanceCriteria.map((c) => `- [ ] ${c}`),
    "",
    "## Repository Context",
    `- **Modules:** ${task.repositoryContext.modules.join(", ") || "None"}`,
    `- **Files:** ${task.repositoryContext.files.join(", ") || "None"}`,
    `- **Models:** ${task.repositoryContext.models.join(", ") || "None"}`,
    "",
    "## Implementation Hints",
    ...task.implementationHints.map((h) => `- ${h}`),
    "",
    "## Validation Requirements",
    ...task.validationRequirements.map((r) => `- ${r}`),
  ];
  return lines.join("\n");
}

export function TaskCard({
  task,
  runBusy,
  forceExpanded = null,
  onRegenerate,
}: TaskCardProps) {
  const [expanded, setExpanded] = useState(true);
  const [reason, setReason] = useState("");
  const [showRegenInput, setShowRegenInput] = useState(false);
  const [regenerating, setRegenerating] = useState(false);
  const [copied, setCopied] = useState(false);
  const [copiedChip, setCopiedChip] = useState<string | null>(null);
  const [checkedCriteria, setCheckedCriteria] = useState<Record<number, boolean>>({});

  useEffect(() => {
    if (forceExpanded !== null) {
      setExpanded(forceExpanded);
    }
  }, [forceExpanded]);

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

  async function handleCopyMarkdown() {
    try {
      await navigator.clipboard.writeText(formatTaskMarkdown(task));
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard unavailable
    }
  }

  async function handleCopyChip(value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedChip(value);
      setTimeout(() => setCopiedChip(null), 1400);
    } catch {
      // Clipboard unavailable
    }
  }

  const qualityPct = Math.round(task.qualityScore * 100);
  const diversityPct = Math.round(task.diversityScore * 100);
  const hasDeps =
    task.dependencies.tasks.length > 0 || task.dependencies.libraries.length > 0;

  return (
    <motion.article
      id={task.id}
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28, delay: (task.ordinal - 1) * 0.04, ease: [0.16, 1, 0.3, 1] }}
      className="glass-card scroll-mt-20 overflow-hidden rounded-xl transition-all duration-200 hover:border-white/20 hover:shadow-[0_18px_40px_-18px_rgba(0,0,0,0.85)]"
    >
      {/* Header Bar */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-white/10 bg-white/[0.03] px-5 py-4">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded border border-[#F97316]/35 bg-[#F97316]/12 px-2 py-0.5 font-mono text-xs font-semibold text-[#FB923C]">
              {task.id}
            </span>
            <span className="rounded border border-[#22C55E]/30 bg-[#22C55E]/10 px-2 py-0.5 font-mono text-[11px] font-medium text-[#86EFAC]">
              {task.category}
            </span>
            {task.baselineWarning && (
              <span className="inline-flex items-center gap-1 rounded border border-[#F59E0B]/35 bg-[#F59E0B]/10 px-2 py-0.5 font-mono text-[11px] text-[#FCD34D]">
                <AlertTriangle className="h-3 w-3" />
                Baseline Override
              </span>
            )}
          </div>
          <h3 className="mt-2 font-display text-lg font-semibold leading-snug text-[#F3F1EC]">
            {task.title}
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Quality & Diversity Mini Gauges */}
          <div className="flex items-center gap-4 rounded border border-white/10 bg-black/40 px-3 py-1.5 font-mono text-[11px] tabular-nums transition hover:border-white/20">
            <div>
              <div className="flex items-center justify-between gap-2 text-[#9AA0AD]">
                <span>QUAL</span>
                <span className="font-semibold text-[#F3F1EC]">{qualityPct}%</span>
              </div>
              <div className="mt-1 h-1 w-14 overflow-hidden rounded-full bg-white/10">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${qualityPct}%` }}
                  transition={{ duration: 0.55, ease: "easeOut" }}
                  className="h-full bg-[#22C55E]"
                />
              </div>
            </div>
            <div className="h-6 w-px bg-white/10" />
            <div>
              <div className="flex items-center justify-between gap-2 text-[#9AA0AD]">
                <span>DIV</span>
                <span className="font-semibold text-[#F3F1EC]">{diversityPct}%</span>
              </div>
              <div className="mt-1 h-1 w-14 overflow-hidden rounded-full bg-white/10">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${diversityPct}%` }}
                  transition={{ duration: 0.55, delay: 0.08, ease: "easeOut" }}
                  className="h-full bg-[#F97316]"
                />
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={handleCopyMarkdown}
            title="Copy task as Markdown"
            className="glass-pill inline-flex items-center gap-1.5 rounded px-2.5 py-1.5 font-mono text-xs text-[#D1D5DB] hover:text-[#F3F1EC]"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-[#22C55E]" />
                Copied
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                Copy MD
              </>
            )}
          </button>

          <button
            type="button"
            disabled={runBusy || regenerating}
            onClick={() => setShowRegenInput((v) => !v)}
            className="glass-pill group inline-flex items-center gap-1.5 rounded px-2.5 py-1.5 font-mono text-xs text-[#D1D5DB] hover:border-[#F97316]/50 hover:text-[#F3F1EC] disabled:opacity-50"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 transition-transform duration-300 ${
                regenerating ? "animate-spin" : "group-hover:rotate-90"
              }`}
            />
            Regenerate
          </button>

          <button
            type="button"
            aria-label={expanded ? `Collapse ${task.id}` : `Expand ${task.id}`}
            onClick={() => setExpanded((v) => !v)}
            className="glass-pill rounded p-1.5 text-[#9AA0AD] hover:text-[#F3F1EC]"
          >
            {expanded ? (
              <ChevronUp className="h-4 w-4" />
            ) : (
              <ChevronDown className="h-4 w-4" />
            )}
          </button>
        </div>
      </div>

      <AnimatePresence>
        {showRegenInput && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden border-b border-white/10 bg-black/35"
          >
            <div className="flex flex-col gap-2 px-5 py-3 sm:flex-row">
              <input
                type="text"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Optional guidance (e.g., focus on webhook retries instead)"
                className="flex-1 rounded border border-white/10 bg-[#0B0C0E] px-3 py-1.5 font-mono text-xs text-[#F3F1EC] placeholder-[#4B5563] transition hover:border-white/20 focus:border-[#F97316] focus:outline-none"
              />
              <button
                type="button"
                disabled={regenerating || runBusy}
                onClick={handleRegenerate}
                className="btn-forge rounded px-3.5 py-1.5 text-xs font-semibold disabled:opacity-50"
              >
                {regenerating ? "Queuing..." : "Confirm Regenerate"}
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence initial={false}>
        {expanded && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="overflow-hidden"
          >
            <div className="space-y-5 p-5">
              <p className="text-sm leading-relaxed text-[#D1D5DB]">{task.description}</p>

              <div className="grid gap-6 md:grid-cols-2">
                <div className="rounded-md border border-white/10 bg-black/30 p-4 transition hover:border-white/15">
                  <h4 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#9AA0AD]">
                    Expected Behavior
                  </h4>
                  <ul className="mt-3 space-y-1.5 text-sm text-[#D1D5DB]">
                    {task.expectedBehavior.map((item, idx) => (
                      <li
                        key={idx}
                        className="group flex items-start gap-2.5 rounded px-1.5 py-1 transition hover:bg-white/[0.04]"
                      >
                        <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#F97316] transition-transform duration-150 group-hover:scale-125" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="rounded-md border border-white/10 bg-black/30 p-4 transition hover:border-white/15">
                  <h4 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#9AA0AD]">
                    Acceptance Criteria
                  </h4>
                  <ul className="mt-3 space-y-1.5 text-sm text-[#D1D5DB]">
                    {task.acceptanceCriteria.map((item, idx) => {
                      const isChecked = Boolean(checkedCriteria[idx]);
                      return (
                        <li key={idx}>
                          <label className="flex cursor-pointer items-start gap-2.5 rounded px-1.5 py-1 transition hover:bg-white/[0.04]">
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={() =>
                                setCheckedCriteria((prev) => ({
                                  ...prev,
                                  [idx]: !prev[idx],
                                }))
                              }
                              className="mt-1 h-3.5 w-3.5 shrink-0 rounded border-white/20 bg-[#121417] accent-[#22C55E]"
                            />
                            <span
                              className={
                                isChecked
                                  ? "text-[#6B7280] line-through"
                                  : "text-[#D1D5DB]"
                              }
                            >
                              {item}
                            </span>
                          </label>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              </div>

              {/* Grounded Codebase Footprint (click to copy) */}
              <div className="grid gap-4 rounded-md border border-white/10 bg-black/40 p-4 sm:grid-cols-3">
                <div>
                  <div className="font-mono text-[10px] uppercase tracking-wider text-[#6B7280]">
                    Modules (click to copy)
                  </div>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {task.repositoryContext.modules.map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => handleCopyChip(m)}
                        className="chip-hover inline-flex items-center gap-1 rounded border border-white/10 bg-[#14171C] px-2 py-0.5 font-mono text-[11px] text-[#F3F1EC]"
                      >
                        <span>{m}</span>
                        {copiedChip === m && <Check className="h-3 w-3 text-[#22C55E]" />}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <div className="font-mono text-[10px] uppercase tracking-wider text-[#6B7280]">
                    Target Files (click to copy)
                  </div>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {task.repositoryContext.files.map((f) => (
                      <button
                        key={f}
                        type="button"
                        onClick={() => handleCopyChip(f)}
                        className="chip-hover inline-flex items-center gap-1 rounded border border-white/10 bg-[#14171C] px-2 py-0.5 font-mono text-[11px] text-[#FB923C]"
                      >
                        <span>{f}</span>
                        {copiedChip === f && <Check className="h-3 w-3 text-[#22C55E]" />}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <div className="font-mono text-[10px] uppercase tracking-wider text-[#6B7280]">
                    Models
                  </div>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {task.repositoryContext.models.length > 0 ? (
                      task.repositoryContext.models.map((m) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() => handleCopyChip(m)}
                          className="chip-hover inline-flex items-center gap-1 rounded border border-white/10 bg-[#14171C] px-2 py-0.5 font-mono text-[11px] text-[#86EFAC]"
                        >
                          <span>{m}</span>
                          {copiedChip === m && <Check className="h-3 w-3 text-[#22C55E]" />}
                        </button>
                      ))
                    ) : (
                      <span className="font-mono text-xs text-[#6B7280]">None</span>
                    )}
                  </div>
                </div>
              </div>

              {hasDeps && (
                <div className="flex flex-wrap items-center gap-2 rounded-md border border-white/10 bg-white/[0.02] px-4 py-2.5 font-mono text-[11px]">
                  <span className="uppercase tracking-wider text-[#6B7280]">
                    Dependencies:
                  </span>
                  {task.dependencies.tasks.map((depTask) => (
                    <a
                      key={depTask}
                      href={`#${depTask}`}
                      className="chip-hover rounded border border-white/10 bg-black/40 px-2 py-0.5 text-[#FB923C]"
                    >
                      {depTask}
                    </a>
                  ))}
                  {task.dependencies.libraries.map((lib) => (
                    <span
                      key={lib}
                      className="chip-hover rounded border border-white/10 bg-black/40 px-2 py-0.5 text-[#D1D5DB]"
                    >
                      {lib}
                    </span>
                  ))}
                </div>
              )}

              <div className="grid gap-5 border-t border-white/10 pt-4 md:grid-cols-2">
                <div>
                  <h4 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#9AA0AD]">
                    Implementation Hints
                  </h4>
                  <ul className="mt-2 list-disc space-y-1.5 pl-4 text-xs leading-relaxed text-[#9AA0AD]">
                    {task.implementationHints.map((hint, idx) => (
                      <li key={idx} className="transition-colors hover:text-[#D1D5DB]">
                        {hint}
                      </li>
                    ))}
                  </ul>
                </div>

                <div>
                  <h4 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#9AA0AD]">
                    Validation Requirements
                  </h4>
                  <ul className="mt-2 list-disc space-y-1.5 pl-4 text-xs leading-relaxed text-[#9AA0AD]">
                    {task.validationRequirements.map((req, idx) => (
                      <li key={idx} className="transition-colors hover:text-[#D1D5DB]">
                        {req}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              {task.validationNotes.length > 0 && (
                <div className="rounded border border-white/10 bg-white/[0.03] px-3.5 py-2.5 font-mono text-xs text-[#9AA0AD]">
                  <span className="font-semibold text-[#F3F1EC]">QA Notes: </span>
                  {task.validationNotes.join(" · ")}
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.article>
  );
}
