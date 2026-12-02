import Link from "next/link";
import { ArrowRight, CheckCircle2, Code2, Terminal } from "lucide-react";
import { PublicNav } from "@/components/public-nav";
import { PublicFooter } from "@/components/public-footer";

const STAGES = [
  {
    name: "1. Repository Ingestion",
    detail:
      "Shallow clones the public GitHub repository, checks out the exact commit SHA or branch, rejects git submodules, and enforces repository size/file limits.",
  },
  {
    name: "2. Codebase Intelligence",
    detail:
      "Extracts exports, classes, functions, HTTP routes, and Prisma/SQL/Python models using AST and structural parsers, then enriches module purposes via Groq.",
  },
  {
    name: "3. Baseline Verification",
    detail:
      "Detects Node (npm/pnpm/yarn/bun) or Python (pip/poetry) and runs the allowlisted test command inside a secret-free environment.",
  },
  {
    name: "4. Feature Discovery",
    detail:
      "Identifies 10–15 net-new feature opportunities grounded in existing modules, APIs, and extension points.",
  },
  {
    name: "5. Task Generation",
    detail:
      "Produces structured candidate tasks in parallel batches with expected behavior, acceptance criteria, implementation hints, and validation requirements.",
  },
  {
    name: "6. Diversity & Scope Validation",
    detail:
      "Runs rule-based + LLM scope checks to reject bug fixes/refactors/docs, embeds tasks locally (384-dim), checks cosine similarity (≤ 0.82) and module overlap, and selects the 5 most diverse tasks.",
  },
  {
    name: "7. QA, Packaging & Export",
    detail:
      "Verifies module/file grounding, attaches quality & diversity scores, persists tasks + pgvector embeddings, and renders Markdown, JSON, and ZIP exports.",
  },
];

const API_ENDPOINTS = [
  { method: "POST", path: "/api/runs", desc: "Validate repo URL, reserve daily quota, and dispatch pipeline" },
  { method: "GET", path: "/api/runs", desc: "List paginated run history and current quota status" },
  { method: "GET", path: "/api/runs/:id", desc: "Fetch live run status, stage events, baseline report, and tasks" },
  { method: "GET", path: "/api/runs/:id/architecture", desc: "Fetch structured ArchitectureMap JSON" },
  { method: "POST", path: "/api/runs/:id/tasks/:ordinal/regenerate", desc: "Regenerate a single task (1..5) through diversity gates" },
  { method: "GET", path: "/api/runs/:id/export?format=md|json|zip", desc: "Download Markdown, JSON, or ZIP task bundle" },
];

export default function DocsPage() {
  return (
    <div className="flex min-h-screen flex-col bg-zinc-950 text-zinc-50">
      <PublicNav active="docs" />

      <main className="mx-auto w-full max-w-5xl flex-1 space-y-12 px-4 py-14 sm:px-6">
        <section>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-indigo-400">
            <Terminal className="h-4 w-4" />
            Documentation
          </div>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-white sm:text-4xl">
            How RepoForge AI Works
          </h1>
          <p className="mt-3 max-w-3xl text-base text-zinc-400">
            End-to-end guide to the 7-stage Task Factory pipeline, supported stacks, task output schema, and REST API endpoints.
          </p>
        </section>

        <section className="space-y-4">
          <h2 className="text-xl font-semibold text-white">Pipeline Stages</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            {STAGES.map((stage) => (
              <div
                key={stage.name}
                className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-5"
              >
                <h3 className="text-sm font-semibold text-indigo-300">{stage.name}</h3>
                <p className="mt-2 text-sm text-zinc-400">{stage.detail}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="grid gap-6 md:grid-cols-2">
          <div className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-6">
            <h2 className="text-base font-semibold text-white">Supported Stacks</h2>
            <ul className="mt-3 space-y-2 text-sm text-zinc-300">
              <li className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                <span>TypeScript & JavaScript (`npm`, `pnpm`, `yarn`, `bun`, Vitest, Jest, Node test)</span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                <span>Python (`pip`, `poetry`, `pytest`, FastAPI, Flask, Pydantic, SQLAlchemy)</span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                <span>Schemas (`schema.prisma`, `.sql` migrations)</span>
              </li>
            </ul>
          </div>

          <div className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-6">
            <h2 className="text-base font-semibold text-white">Task Output Contract</h2>
            <p className="mt-2 text-sm text-zinc-400">
              Every delivered task includes `ID` (`TASK-001`..`TASK-005`), `Title`, `Category` (`New Feature`), `Description`, `Expected Behavior`, `Acceptance Criteria`, `Repository Context` (modules, files, models), `Implementation Hints`, `Dependencies`, `Validation Requirements`, `Baseline Commit SHA`, `Quality Score`, and `Diversity Score`.
            </p>
          </div>
        </section>

        <section className="space-y-4">
          <div className="flex items-center gap-2">
            <Code2 className="h-5 w-5 text-indigo-400" />
            <h2 className="text-xl font-semibold text-white">REST API Reference</h2>
          </div>
          <div className="overflow-x-auto rounded-xl border border-zinc-800 bg-zinc-900/60">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-zinc-800 text-xs uppercase tracking-wider text-zinc-400">
                <tr>
                  <th className="px-4 py-3">Method</th>
                  <th className="px-4 py-3">Endpoint</th>
                  <th className="px-4 py-3">Description</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/80 text-zinc-300">
                {API_ENDPOINTS.map((ep) => (
                  <tr key={ep.path + ep.method}>
                    <td className="px-4 py-3 font-mono text-xs font-semibold text-emerald-400">
                      {ep.method}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-zinc-100">
                      {ep.path}
                    </td>
                    <td className="px-4 py-3 text-xs text-zinc-400">{ep.desc}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <div className="flex justify-end">
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-indigo-500"
          >
            Open Dashboard
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </main>

      <PublicFooter />
    </div>
  );
}
