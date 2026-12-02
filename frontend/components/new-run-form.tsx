"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ALLOWED_TEST_COMMANDS } from "@repoforge/shared";
import { AlertCircle, ChevronDown, ChevronUp, GitBranch, Play } from "lucide-react";

interface NewRunFormProps {
  disabled?: boolean;
  disabledReason?: string;
  defaultBranch?: string;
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
      className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-6 shadow-sm"
    >
      <div className="mb-4 flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-zinc-50">Start New Task Factory Run</h2>
          <p className="text-sm text-zinc-400">
            Submit a public GitHub repository. RepoForge verifies baseline tests, maps the codebase, and generates five distinct feature tasks.
          </p>
        </div>
      </div>

      {disabledReason && (
        <div className="mb-4 flex items-start gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-sm text-amber-200">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{disabledReason}</span>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="mb-4 flex items-start gap-2 rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-200"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="space-y-4">
        <div>
          <label
            htmlFor="repoUrl"
            className="mb-1.5 block text-sm font-medium text-zinc-200"
          >
            Public GitHub Repository URL
          </label>
          <input
            id="repoUrl"
            name="repoUrl"
            type="url"
            required
            placeholder="https://github.com/owner/repository"
            value={repoUrl}
            onChange={(e) => setRepoUrl(e.target.value)}
            disabled={disabled || submitting}
            className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3.5 py-2.5 text-sm text-zinc-100 placeholder-zinc-500 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 disabled:opacity-50"
          />
        </div>

        <button
          type="button"
          onClick={() => setShowAdvanced((v) => !v)}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-400 hover:text-zinc-200"
        >
          {showAdvanced ? (
            <ChevronUp className="h-3.5 w-3.5" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5" />
          )}
          Advanced options (branch, commit SHA, test command, baseline override)
        </button>

        {showAdvanced && (
          <div className="grid gap-4 rounded-lg border border-zinc-800 bg-zinc-950/60 p-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="branch"
                className="mb-1 flex items-center gap-1 text-xs font-medium text-zinc-300"
              >
                <GitBranch className="h-3.5 w-3.5" />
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
                className="w-full rounded-md border border-zinc-800 bg-zinc-900 px-3 py-2 text-sm text-zinc-100 placeholder-zinc-600 focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="commitSha"
                className="mb-1 block text-xs font-medium text-zinc-300"
              >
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
                className="w-full rounded-md border border-zinc-800 bg-zinc-900 px-3 py-2 font-mono text-sm text-zinc-100 placeholder-zinc-600 focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2">
              <label
                htmlFor="testCommand"
                className="mb-1 block text-xs font-medium text-zinc-300"
              >
                Test Command Override (allowlisted)
              </label>
              <select
                id="testCommand"
                name="testCommand"
                value={testCommand}
                onChange={(e) => setTestCommand(e.target.value)}
                disabled={disabled || submitting}
                className="w-full rounded-md border border-zinc-800 bg-zinc-900 px-3 py-2 text-sm text-zinc-100 focus:border-indigo-500 focus:outline-none"
              >
                <option value="">Auto-detect from repository</option>
                {ALLOWED_TEST_COMMANDS.map((cmd) => (
                  <option key={cmd} value={cmd}>
                    {cmd}
                  </option>
                ))}
              </select>
            </div>

            <label className="flex items-start gap-2.5 text-xs text-zinc-300 sm:col-span-2">
              <input
                type="checkbox"
                checked={overrideBaseline}
                onChange={(e) => setOverrideBaseline(e.target.checked)}
                disabled={disabled || submitting}
                className="mt-0.5 rounded border-zinc-700 bg-zinc-900 text-indigo-500 focus:ring-indigo-500"
              />
              <span>
                Allow task generation even if baseline tests fail (attaches a warning flag to all generated tasks).
              </span>
            </label>
          </div>
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={disabled || submitting}
            className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-400 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Play className="h-4 w-4" />
            {submitting ? "Dispatching Runner..." : "Run Task Factory"}
          </button>
        </div>
      </div>
    </form>
  );
}
