import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  FileCode2,
  GitCommit,
  Layers,
  ShieldCheck,
  Sparkles,
  Users,
} from "lucide-react";
import { PublicNav } from "@/components/public-nav";
import { PublicFooter } from "@/components/public-footer";

const PIPELINE_STEPS = [
  {
    step: "01",
    title: "Ingest & Checkout",
    desc: "Shallow-clones your public GitHub repo at the exact branch or commit SHA inside an isolated workspace.",
  },
  {
    step: "02",
    title: "Codebase Intelligence",
    desc: "Parses TypeScript, JavaScript, Python, Prisma, and SQL schemas to map modules, routes, models, and tests.",
  },
  {
    step: "03",
    title: "Baseline Verification",
    desc: "Installs dependencies and runs existing tests with zero secrets. Halts cleanly if baseline checks fail.",
  },
  {
    step: "04",
    title: "Discovery & Generation",
    desc: "LangGraph agents discover 10–15 missing capabilities and draft grounded feature tasks in parallel.",
  },
  {
    step: "05",
    title: "Diversity & Scope Gate",
    desc: "384-dim embeddings, module Jaccard checks, and classifiers reject bug fixes, refactors, and duplicates.",
  },
  {
    step: "06",
    title: "QA & Export",
    desc: "Verifies referenced modules exist, scores quality & diversity, and exports Markdown, JSON, and ZIP.",
  },
];

const PERSONAS = [
  {
    role: "Engineering Leads",
    desc: "Generate realistic backlog-style feature exercises for onboarding and technical interviews grounded in real services.",
  },
  {
    role: "Benchmark Designers",
    desc: "Produce diverse, non-overlapping feature specifications tied to verified passing commits for evaluation datasets.",
  },
  {
    role: "Educators & Bootcamps",
    desc: "Turn sample repositories into structured multi-part extension assignments with clear acceptance criteria.",
  },
  {
    role: "OSS Maintainers",
    desc: "Surface well-scoped 'good first feature' ideas mapped directly to existing modules and test suites.",
  },
];

export default function HomePage() {
  return (
    <div className="flex min-h-screen flex-col bg-zinc-950 text-zinc-50">
      <PublicNav active="home" />

      <main className="flex-1">
        {/* Hero */}
        <section className="mx-auto max-w-6xl px-4 pb-16 pt-16 sm:px-6 sm:pt-24">
          <div className="grid gap-12 lg:grid-cols-12 lg:items-center">
            <div className="lg:col-span-7">
              <div className="inline-flex items-center gap-2 rounded-full border border-indigo-500/30 bg-indigo-500/10 px-3 py-1 text-xs font-medium text-indigo-300">
                <Sparkles className="h-3.5 w-3.5" />
                AI-Powered Task Factory Engine
              </div>
              <h1 className="mt-5 text-4xl font-bold tracking-tight text-white sm:text-5xl">
                Turn any passing GitHub commit into five implementation-ready feature tasks.
              </h1>
              <p className="mt-4 text-lg leading-relaxed text-zinc-400">
                RepoForge AI clones your repository in an isolated sandbox, verifies that baseline tests pass, maps modules and schemas, and synthesizes five diverse, non-overlapping feature development tasks with acceptance criteria.
              </p>

              <div className="mt-8 flex flex-wrap gap-4">
                <Link
                  href="/dashboard"
                  className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-indigo-500"
                >
                  Start a Run
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  href="/docs"
                  className="inline-flex items-center gap-2 rounded-lg border border-zinc-700 bg-zinc-900 px-5 py-3 text-sm font-semibold text-zinc-200 transition hover:bg-zinc-800"
                >
                  <BookOpen className="h-4 w-4" />
                  How It Works
                </Link>
                <Link
                  href="/about"
                  className="inline-flex items-center gap-2 rounded-lg px-4 py-3 text-sm font-medium text-zinc-400 transition hover:text-zinc-100"
                >
                  About RepoForge
                </Link>
              </div>
            </div>

            {/* Sample Output Preview */}
            <div className="lg:col-span-5">
              <div className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-6 shadow-xl">
                <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
                  <div className="flex items-center gap-2">
                    <span className="rounded bg-indigo-500/20 px-2 py-0.5 font-mono text-xs font-semibold text-indigo-300">
                      TASK-001
                    </span>
                    <span className="rounded border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-xs text-emerald-300">
                      New Feature
                    </span>
                  </div>
                  <span className="font-mono text-xs text-zinc-500">Quality 94% · Div 91%</span>
                </div>
                <h3 className="mt-3 text-base font-semibold text-white">
                  Add Per-Route Rate Limiter Middleware
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-zinc-400">
                  Introduce a configurable token-bucket rate limiter integrated with existing router hooks and response headers.
                </p>
                <div className="mt-4 space-y-1.5 text-xs text-zinc-300">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                    <span>Returns HTTP 429 with Retry-After header</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                    <span>Baseline tests at verified SHA continue passing</span>
                  </div>
                </div>
                <div className="mt-4 flex flex-wrap gap-1.5 border-t border-zinc-800 pt-3">
                  <code className="rounded bg-zinc-800 px-2 py-0.5 text-[11px] text-zinc-300">
                    lib/router
                  </code>
                  <code className="rounded bg-zinc-800 px-2 py-0.5 text-[11px] text-zinc-300">
                    lib/middleware
                  </code>
                  <code className="rounded bg-zinc-800 px-2 py-0.5 text-[11px] text-zinc-300">
                    test/rate-limit.js
                  </code>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Core Pillars */}
        <section className="border-t border-zinc-800/80 bg-zinc-900/20 py-16">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="grid gap-6 sm:grid-cols-3">
              <div className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-6">
                <GitCommit className="h-6 w-6 text-indigo-400" />
                <h2 className="mt-3 text-base font-semibold text-zinc-100">
                  Verified Baseline First
                </h2>
                <p className="mt-2 text-sm text-zinc-400">
                  Untrusted repository code runs in a secret-free sandbox. If baseline tests fail, no low-quality tasks are generated.
                </p>
              </div>

              <div className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-6">
                <Layers className="h-6 w-6 text-emerald-400" />
                <h2 className="mt-3 text-base font-semibold text-zinc-100">
                  Guaranteed Diversity & Scope
                </h2>
                <p className="mt-2 text-sm text-zinc-400">
                  384-dim embeddings in pgvector, module Jaccard overlap checks, and LLM classifiers reject duplicates, bug fixes, and refactors.
                </p>
              </div>

              <div className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-6">
                <ShieldCheck className="h-6 w-6 text-amber-400" />
                <h2 className="mt-3 text-base font-semibold text-zinc-100">
                  Two-Job Security Split
                </h2>
                <p className="mt-2 text-sm text-zinc-400">
                  Repository execution is isolated from API secrets and database credentials, and source code is never persisted.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Pipeline Overview */}
        <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-indigo-400">
                <FileCode2 className="h-4 w-4" />
                Architecture Pipeline
              </div>
              <h2 className="mt-2 text-2xl font-bold text-white">
                Six automated stages from commit SHA to verified tasks
              </h2>
            </div>
            <Link
              href="/docs"
              className="text-sm font-medium text-indigo-400 hover:text-indigo-300"
            >
              Read full technical docs →
            </Link>
          </div>

          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {PIPELINE_STEPS.map((item) => (
              <div
                key={item.step}
                className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-5"
              >
                <span className="font-mono text-xs font-semibold text-indigo-400">
                  STAGE {item.step}
                </span>
                <h3 className="mt-1.5 text-base font-semibold text-zinc-100">
                  {item.title}
                </h3>
                <p className="mt-2 text-sm text-zinc-400">{item.desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Target Users */}
        <section className="border-t border-zinc-800/80 bg-zinc-900/20 py-16">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-emerald-400">
              <Users className="h-4 w-4" />
              Who Uses RepoForge AI
            </div>
            <h2 className="mt-2 text-2xl font-bold text-white">
              Built for teams that need real codebase-grounded tasks
            </h2>
            <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {PERSONAS.map((p) => (
                <div
                  key={p.role}
                  className="rounded-xl border border-zinc-800 bg-zinc-950/70 p-5"
                >
                  <h3 className="text-sm font-semibold text-zinc-100">{p.role}</h3>
                  <p className="mt-2 text-xs leading-relaxed text-zinc-400">{p.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      <PublicFooter />
    </div>
  );
}
