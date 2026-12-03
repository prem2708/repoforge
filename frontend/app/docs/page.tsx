import Link from "next/link";
import { ArrowRight, Check, Terminal } from "lucide-react";
import { PublicNav } from "@/components/public-nav";
import { PublicFooter } from "@/components/public-footer";
import { SpotlightCard } from "@/components/spotlight-card";

const STAGES = [
  {
    step: "01",
    name: "Repository Ingestion",
    detail:
      "Shallow clones the public GitHub repository, checks out the exact commit SHA or branch, rejects git submodules, and enforces repository size and file limits.",
  },
  {
    step: "02",
    name: "Codebase Intelligence",
    detail:
      "Extracts exports, classes, functions, HTTP routes, and Prisma/SQL/Python models using AST and structural parsers, then enriches module purposes via Groq.",
  },
  {
    step: "03",
    name: "Baseline Verification",
    detail:
      "Detects Node (npm/pnpm/yarn/bun) or Python (pip/poetry) and runs the allowlisted test command inside a secret-free environment.",
  },
  {
    step: "04",
    name: "Feature Discovery",
    detail:
      "Identifies 10–15 net-new feature opportunities grounded in existing modules, APIs, and extension points.",
  },
  {
    step: "05",
    name: "Task Generation",
    detail:
      "Produces structured candidate tasks in parallel batches with expected behavior, acceptance criteria, implementation hints, and validation requirements.",
  },
  {
    step: "06",
    name: "Diversity & Scope Validation",
    detail:
      "Runs rule-based + LLM scope checks to reject bug fixes, refactors, and docs, embeds tasks locally (384-dim), checks cosine similarity (≤ 0.82) and module overlap, and selects the 5 most diverse tasks.",
  },
  {
    step: "07",
    name: "QA, Packaging & Export",
    detail:
      "Verifies module and file grounding, attaches quality & diversity scores, persists tasks + pgvector embeddings, and renders Markdown, JSON, PDF, and ZIP exports.",
  },
];

const API_ENDPOINTS = [
  { method: "POST", path: "/api/runs", desc: "Validate repo URL, reserve daily quota, and dispatch pipeline" },
  { method: "GET", path: "/api/runs", desc: "List paginated run history and current quota status" },
  { method: "GET", path: "/api/runs/:id", desc: "Fetch live run status, stage events, baseline report, and tasks" },
  { method: "GET", path: "/api/runs/:id/architecture", desc: "Fetch structured ArchitectureMap JSON" },
  { method: "POST", path: "/api/runs/:id/tasks/:ordinal/regenerate", desc: "Regenerate a single task (1..5) through diversity gates" },
  { method: "GET", path: "/api/runs/:id/export?format=md|json|pdf|zip", desc: "Download Markdown, JSON, PDF report, or ZIP task bundle" },
];

export default function DocsPage() {
  return (
    <div className="bg-drafting-grid relative flex min-h-screen flex-col overflow-hidden bg-[#0B0C0E] text-[#F3F1EC]">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 right-1/4 h-[380px] w-[380px] rounded-full bg-[#F97316]/[0.06] blur-[120px]"
      />
      <PublicNav active="docs" />

      <main className="relative z-10 mx-auto w-full max-w-5xl flex-1 space-y-14 px-4 py-14 sm:px-6">
        <section className="border-b border-white/10 pb-10">
          <div className="inline-flex items-center gap-2 font-mono text-xs uppercase tracking-widest text-[#F97316]">
            <Terminal className="h-3.5 w-3.5" />
            Technical Reference
          </div>
          <h1 className="mt-3 font-display text-3xl font-bold tracking-tight text-[#F3F1EC] sm:text-4xl">
            How RepoForge AI Works
          </h1>
          <p className="mt-3 max-w-3xl text-base leading-relaxed text-[#9AA0AD]">
            End-to-end guide to the 7-stage Task Factory pipeline, supported stacks, task output schema, and REST API endpoints.
          </p>
          <div className="mt-6 flex flex-wrap gap-2 font-mono text-xs">
            <a href="#stages" className="glass-pill rounded px-3 py-1.5 text-[#D1D5DB]">
              01 · Pipeline Stages
            </a>
            <a href="#stacks" className="glass-pill rounded px-3 py-1.5 text-[#D1D5DB]">
              02 · Stacks & Contract
            </a>
            <a href="#api" className="glass-pill rounded px-3 py-1.5 text-[#D1D5DB]">
              03 · REST API
            </a>
          </div>
        </section>

        <section id="stages" className="space-y-5">
          <div className="flex items-baseline justify-between">
            <h2 className="font-display text-xl font-semibold text-[#F3F1EC]">
              Pipeline Stages
            </h2>
            <span className="font-mono text-xs text-[#6B7280]">7 sequential gates</span>
          </div>
          <div className="glass-panel divide-y divide-white/10 overflow-hidden rounded-xl">
            {STAGES.map((stage) => (
              <div
                key={stage.step}
                className="row-hover group grid gap-2 p-5 sm:grid-cols-12 sm:gap-4"
              >
                <div className="flex items-center gap-3 sm:col-span-4">
                  <span className="font-mono text-xs font-semibold text-[#F97316] transition-transform duration-200 group-hover:scale-110">
                    {stage.step}
                  </span>
                  <h3 className="font-display text-sm font-semibold text-[#F3F1EC]">
                    {stage.name}
                  </h3>
                </div>
                <p className="text-sm leading-relaxed text-[#9AA0AD] transition-colors group-hover:text-[#D1D5DB] sm:col-span-8">
                  {stage.detail}
                </p>
              </div>
            ))}
          </div>
        </section>

        <section id="stacks" className="grid gap-6 md:grid-cols-2">
          <SpotlightCard accent="green" className="p-6">
            <div className="font-mono text-[11px] uppercase tracking-wider text-[#22C55E]">
              Runtime Support
            </div>
            <h2 className="mt-1 font-display text-lg font-semibold text-[#F3F1EC]">
              Supported Stacks
            </h2>
            <ul className="mt-4 space-y-3 text-sm text-[#D1D5DB]">
              <li className="flex items-start gap-2.5 rounded px-1.5 py-1 transition hover:bg-white/[0.04]">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#22C55E]" />
                <span>
                  TypeScript & JavaScript (<code className="text-[#F3F1EC]">npm</code>,{" "}
                  <code className="text-[#F3F1EC]">pnpm</code>,{" "}
                  <code className="text-[#F3F1EC]">yarn</code>,{" "}
                  <code className="text-[#F3F1EC]">bun</code>, Vitest, Jest, Node test)
                </span>
              </li>
              <li className="flex items-start gap-2.5 rounded px-1.5 py-1 transition hover:bg-white/[0.04]">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#22C55E]" />
                <span>
                  Python (<code className="text-[#F3F1EC]">pip</code>,{" "}
                  <code className="text-[#F3F1EC]">poetry</code>,{" "}
                  <code className="text-[#F3F1EC]">pytest</code>, FastAPI, Flask, Pydantic, SQLAlchemy)
                </span>
              </li>
              <li className="flex items-start gap-2.5 rounded px-1.5 py-1 transition hover:bg-white/[0.04]">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#22C55E]" />
                <span>
                  Schemas (<code className="text-[#F3F1EC]">schema.prisma</code>,{" "}
                  <code className="text-[#F3F1EC]">.sql</code> migrations)
                </span>
              </li>
            </ul>
          </SpotlightCard>

          <SpotlightCard accent="copper" className="p-6">
            <div className="font-mono text-[11px] uppercase tracking-wider text-[#F97316]">
              Schema Guarantee
            </div>
            <h2 className="mt-1 font-display text-lg font-semibold text-[#F3F1EC]">
              Task Output Contract
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#9AA0AD]">
              Every delivered task strictly validates against{" "}
              <code className="rounded border border-white/10 bg-black/45 px-1.5 py-0.5 text-xs text-[#F3F1EC]">
                TaskOutputSchema
              </code>{" "}
              with <code className="text-[#F3F1EC]">TASK-001</code>..
              <code className="text-[#F3F1EC]">TASK-005</code> IDs,{" "}
              <code className="text-[#F3F1EC]">Expected Behavior</code>,{" "}
              <code className="text-[#F3F1EC]">Acceptance Criteria</code>, grounded{" "}
              <code className="text-[#F3F1EC]">Repository Context</code> (modules, files, models),{" "}
              <code className="text-[#F3F1EC]">Implementation Hints</code>,{" "}
              <code className="text-[#F3F1EC]">Validation Requirements</code>,{" "}
              <code className="text-[#F3F1EC]">Baseline Commit SHA</code>, and{" "}
              <code className="text-[#F3F1EC]">Quality / Diversity</code> scores.
            </p>
          </SpotlightCard>
        </section>

        <section id="api" className="space-y-4">
          <div className="flex items-baseline justify-between">
            <h2 className="font-display text-xl font-semibold text-[#F3F1EC]">
              REST API Reference
            </h2>
            <span className="font-mono text-xs text-[#6B7280]">Authenticated routes</span>
          </div>
          <div className="glass-panel overflow-x-auto rounded-xl">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-white/10 bg-white/[0.03] font-mono text-[11px] uppercase tracking-wider text-[#9AA0AD]">
                <tr>
                  <th className="px-4 py-3">Method</th>
                  <th className="px-4 py-3">Endpoint</th>
                  <th className="px-4 py-3">Description</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10 text-[#D1D5DB]">
                {API_ENDPOINTS.map((ep) => (
                  <tr key={ep.path + ep.method} className="row-hover">
                    <td className="px-4 py-3 font-mono text-xs font-semibold">
                      <span
                        className={`inline-block rounded border px-1.5 py-0.5 text-[10px] ${
                          ep.method === "POST"
                            ? "border-[#F97316]/35 bg-[#F97316]/10 text-[#FB923C]"
                            : "border-[#38BDF8]/35 bg-[#38BDF8]/10 text-[#7DD3FC]"
                        }`}
                      >
                        {ep.method}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-[#F3F1EC]">
                      {ep.path}
                    </td>
                    <td className="px-4 py-3 text-xs text-[#9AA0AD]">{ep.desc}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <div className="flex items-center justify-between border-t border-white/10 pt-8">
          <Link
            href="/about"
            className="group font-mono text-xs text-[#9AA0AD] transition hover:text-[#F3F1EC]"
          >
            <span className="inline-block transition-transform duration-200 group-hover:-translate-x-1">
              ←
            </span>{" "}
            Read Why RepoForge
          </Link>
          <Link
            href="/dashboard"
            className="btn-forge group inline-flex items-center gap-2 rounded-md px-5 py-2.5 text-sm font-semibold"
          >
            Open Workbench
            <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
          </Link>
        </div>
      </main>

      <PublicFooter />
    </div>
  );
}
