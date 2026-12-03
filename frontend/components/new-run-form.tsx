"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ALLOWED_TEST_COMMANDS } from "@repoforge/shared";
import { AnimatePresence, motion } from "motion/react";
import {
  AlertCircle,
  ChevronDown,
  GitBranch,
  GitCommitHorizontal,
  Play,
  SlidersHorizontal,
} from "lucide-react";

interface NewRunFormProps {
  disabled?: boolean;
  disabledReason?: string;
  defaultBranch?: string;
}

const SAMPLE_REPOS = [
  { label: "colinhacks/zod", url: "https://github.com/colinhacks/zod" },
  { label: "expressjs/express", url: "https://github.com/expressjs/express" },
  { label: "pallets/flask", url: "https://github.com/pallets/flask" },
];

function extractOwnerRepo(url: string): string | null {
  try {
    const parsed = new URL(url.trim());
    if (parsed.hostname !== "github.com" && parsed.hostname !== "www.github.com") {
      return null;
    }
    const parts = parsed.pathname.replace(/^\/+|\/+$/g, "").split("/");
    if (parts.length >= 2 && parts[0] && parts[1]) {
      return `${parts[0]}/${parts[1].replace(/\.git$/, "")}`;
    }
    return null;
  } catch {
    return null;
  }
}

export function NewRunForm({
  disabled,
  disabledReason,
  defaultBranch = "",
}: NewRunFormProps) {
  const router = useRouter();
  const [repoUrl, setRepoUrl] = useState("");
  const [branch, setBranch] = useState(defaultBranch);
  const [commitSha, setCommitSha] = useState("");
  const [testCommand, setTestCommand] = useState("");
  const [overrideBaseline, setOverrideBaseline] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const parsedSlug = useMemo(() => extractOwnerRepo(repoUrl), [repoUrl]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const res = await fetch("/api/runs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          repoUrl,
          branch: branch || undefined,
          commitSha: commitSha || undefined,
          testCommand: testCommand || undefined,
          overrideBaseline,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data?.error?.message ?? "Failed to create run.");
        setSubmitting(false);
        return;
      }

      router.push(`/runs/${data.runId}`);
    } catch {
      setError("Network error while submitting run.");
      setSubmitting(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="glass-panel overflow-hidden rounded-xl transition-colors hover:border-white/15"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-white/[0.03] px-5 py-3.5">
        <div>
          <h2 className="font-display text-base font-semibold text-[#F3F1EC]">
            Dispatch New Run
          </h2>
          <p className="text-xs text-[#9AA0AD]">
            Verify baseline tests at a GitHub commit and synthesize five grounded feature tasks.
          </p>
        </div>
        <AnimatePresence>
          {parsedSlug && (
            <motion.span
              initial={{ opacity: 0, scale: 0.92 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.92 }}
              className="inline-flex items-center gap-1.5 rounded border border-[#22C55E]/35 bg-[#22C55E]/10 px-2.5 py-1 font-mono text-[11px] text-[#86EFAC]"
            >
              <span className="h-1.5 w-1.5 rounded-full bg-[#22C55E]" />
              {parsedSlug}
            </motion.span>
          )}
        </AnimatePresence>
      </div>

      <div className="space-y-4 p-5">
        {disabledReason && (
          <div className="flex items-start gap-2.5 rounded-md border border-[#F59E0B]/35 bg-[#F59E0B]/10 p-3 text-xs text-[#FDE68A]">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#F59E0B]" />
            <span>{disabledReason}</span>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-md border border-[#EF4444]/35 bg-[#EF4444]/10 p-3 text-xs text-[#FCA5A5]"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#EF4444]" />
            <span>{error}</span>
          </div>
        )}

        <div>
          <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
            <label
              htmlFor="repoUrl"
              className="font-mono text-xs font-medium uppercase tracking-wider text-[#9AA0AD]"
            >
              Public GitHub Repository URL
            </label>
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-mono text-[10px] text-[#6B7280]">Try:</span>
              {SAMPLE_REPOS.map((sample) => (
                <button
                  key={sample.label}
                  type="button"
                  disabled={disabled || submitting}
                  onClick={() => setRepoUrl(sample.url)}
                  className="chip-hover glass-pill rounded px-2 py-0.5 font-mono text-[10px] text-[#A1A6B3] hover:text-[#F3F1EC] disabled:opacity-40"
                >
                  {sample.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-2.5 sm:flex-row">
            <input
              id="repoUrl"
              name="repoUrl"
              type="url"
              required
              placeholder="https://github.com/owner/repository"
              value={repoUrl}
              onChange={(e) => setRepoUrl(e.target.value)}
              disabled={disabled || submitting}
              className="flex-1 rounded-md border border-white/10 bg-black/45 px-3.5 py-2.5 font-mono text-sm text-[#F3F1EC] placeholder-[#4B5563] transition hover:border-white/20 focus:border-[#F97316] focus:outline-none focus:ring-2 focus:ring-[#F97316]/20 disabled:opacity-50"
            />
            <button
              type="submit"
              disabled={disabled || submitting}
              className="btn-forge group inline-flex shrink-0 items-center justify-center gap-2 rounded-md px-5 py-2.5 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#F97316]/50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Play className="h-4 w-4 fill-current transition-transform duration-200 group-hover:translate-x-0.5" />
              {submitting ? "Dispatching..." : "Run Factory"}
            </button>
          </div>
        </div>

        <div className="border-t border-white/10 pt-3">
          <button
            type="button"
            onClick={() => setShowAdvanced((v) => !v)}
            className="group inline-flex items-center gap-2 rounded px-1.5 py-1 font-mono text-xs text-[#9AA0AD] transition hover:bg-white/[0.04] hover:text-[#F3F1EC]"
          >
            <SlidersHorizontal className="h-3.5 w-3.5 text-[#F97316]" />
            <span>
              {showAdvanced
                ? "Hide run options"
                : "Configure branch, SHA, test command, or baseline override"}
            </span>
            <ChevronDown
              className={`h-3.5 w-3.5 transition-transform duration-200 ${
                showAdvanced ? "rotate-180" : ""
              }`}
            />
          </button>

          <AnimatePresence>
            {showAdvanced && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                className="overflow-hidden"
              >
                <div className="mt-3 grid gap-4 rounded-md border border-white/10 bg-black/40 p-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="branch"
                      className="mb-1 flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-wider text-[#9AA0AD]"
                    >
                      <GitBranch className="h-3.5 w-3.5 text-[#F97316]" />
                      Branch (optional)
                    </label>
                    <input
                      id="branch"
                      name="branch"
                      type="text"
                      placeholder="main"
                      value={branch}
                      onChange={(e) => setBranch(e.target.value)}
                      disabled={disabled || submitting}
                      className="w-full rounded-md border border-white/10 bg-[#121417] px-3 py-2 font-mono text-xs text-[#F3F1EC] placeholder-[#4B5563] transition hover:border-white/20 focus:border-[#F97316] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="commitSha"
                      className="mb-1 flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-wider text-[#9AA0AD]"
                    >
                      <GitCommitHorizontal className="h-3.5 w-3.5 text-[#F97316]" />
                      Commit SHA (optional)
                    </label>
                    <input
                      id="commitSha"
                      name="commitSha"
                      type="text"
                      placeholder="e.g. a1b2c3d"
                      value={commitSha}
                      onChange={(e) => setCommitSha(e.target.value)}
                      disabled={disabled || submitting}
                      className="w-full rounded-md border border-white/10 bg-[#121417] px-3 py-2 font-mono text-xs text-[#F3F1EC] placeholder-[#4B5563] transition hover:border-white/20 focus:border-[#F97316] focus:outline-none"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label
                      htmlFor="testCommand"
                      className="mb-1 block font-mono text-[11px] uppercase tracking-wider text-[#9AA0AD]"
                    >
                      Test Command Override (allowlisted)
                    </label>
                    <select
                      id="testCommand"
                      name="testCommand"
                      value={testCommand}
                      onChange={(e) => setTestCommand(e.target.value)}
                      disabled={disabled || submitting}
                      className="w-full rounded-md border border-white/10 bg-[#121417] px-3 py-2 font-mono text-xs text-[#F3F1EC] transition hover:border-white/20 focus:border-[#F97316] focus:outline-none"
                    >
                      <option value="">Auto-detect from repository</option>
                      {ALLOWED_TEST_COMMANDS.map((cmd) => (
                        <option key={cmd} value={cmd}>
                          {cmd}
                        </option>
                      ))}
                    </select>
                  </div>

                  <label className="flex cursor-pointer items-start gap-2.5 rounded-md p-2 text-xs text-[#D1D5DB] transition hover:bg-white/[0.04] sm:col-span-2">
                    <input
                      type="checkbox"
                      checked={overrideBaseline}
                      onChange={(e) => setOverrideBaseline(e.target.checked)}
                      disabled={disabled || submitting}
                      className="mt-0.5 rounded border-white/20 bg-[#121417] accent-[#F97316]"
                    />
                    <span>
                      Allow task generation even if baseline tests fail (attaches a warning flag to all generated tasks).
                    </span>
                  </label>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </form>
  );
}
