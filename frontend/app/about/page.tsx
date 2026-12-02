import Link from "next/link";
import { ArrowRight, Cpu, Database, Lock, Shield, Sparkles } from "lucide-react";
import { PublicNav } from "@/components/public-nav";
import { PublicFooter } from "@/components/public-footer";

export default function AboutPage() {
  return (
    <div className="flex min-h-screen flex-col bg-zinc-950 text-zinc-50">
      <PublicNav active="about" />

      <main className="mx-auto w-full max-w-4xl flex-1 space-y-12 px-4 py-14 sm:px-6">
        <section>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-500/30 bg-indigo-500/10 px-3 py-1 text-xs font-medium text-indigo-300">
            <Sparkles className="h-3.5 w-3.5" />
            About RepoForge AI
          </span>
          <h1 className="mt-4 text-3xl font-bold tracking-tight text-white sm:text-4xl">
            Why generic AI task generators fall short—and how RepoForge fixes it.
          </h1>
          <p className="mt-4 text-base leading-relaxed text-zinc-400">
            Writing realistic feature tasks for an existing codebase by hand is slow and inconsistent. Most AI prompt generators invent generic tickets from a short README summary—producing overlapping ideas, bug fixes disguised as features, or tasks detached from a working test suite.
          </p>
          <p className="mt-3 text-base leading-relaxed text-zinc-400">
            RepoForge AI is a **Task Factory Engine**: it inspects the actual repository at a verified passing commit first, maps modules, APIs, schemas, and tests, and then synthesizes five distinct, implementation-ready feature tasks with measurable acceptance criteria.
          </p>
        </section>

        <section className="grid gap-6 sm:grid-cols-2">
          <div className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-6">
            <Lock className="h-5 w-5 text-indigo-400" />
            <h2 className="mt-3 text-base font-semibold text-zinc-100">
              Two-Job Trust Split
            </h2>
            <p className="mt-2 text-sm text-zinc-400">
              Untrusted repository code runs only in Job A with zero secrets and strict timeouts. Job B runs the AI pipeline on sanitized snapshots and never executes cloned repository code.
            </p>
          </div>

          <div className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-6">
            <Shield className="h-5 w-5 text-emerald-400" />
            <h2 className="mt-3 text-base font-semibold text-zinc-100">
              Prompt-Injection Defense
            </h2>
            <p className="mt-2 text-sm text-zinc-400">
              External source excerpts and README text are wrapped as untrusted data blocks, and every agent response is enforced against strict Zod schemas with automatic JSON repair.
            </p>
          </div>

          <div className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-6">
            <Database className="h-5 w-5 text-amber-400" />
            <h2 className="mt-3 text-base font-semibold text-zinc-100">
              pgvector Diversity Engine
            </h2>
            <p className="mt-2 text-sm text-zinc-400">
              384-dimensional local sentence embeddings stored in Neon Postgres (`pgvector`), combined with module Jaccard overlap and scope classifiers, ensure zero duplicate tasks or bug-fix drift.
            </p>
          </div>

          <div className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-6">
            <Cpu className="h-5 w-5 text-purple-400" />
            <h2 className="mt-3 text-base font-semibold text-zinc-100">
              Zero-Cost MVP Stack
            </h2>
            <p className="mt-2 text-sm text-zinc-400">
              Designed to operate entirely on free tiers: Next.js on Vercel Hobby, Neon Postgres + pgvector, Clerk OAuth, Groq inference, local CPU embeddings, and GitHub Actions runners.
            </p>
          </div>
        </section>

        <section className="rounded-2xl border border-indigo-500/20 bg-indigo-500/5 p-6 sm:p-8">
          <h2 className="text-xl font-semibold text-white">Ready to try it on a repository?</h2>
          <p className="mt-2 text-sm text-zinc-400">
            Sign in with GitHub or Google and submit any public GitHub repository URL.
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-indigo-500"
            >
              Go to Dashboard
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/docs"
              className="inline-flex items-center gap-2 rounded-lg border border-zinc-700 bg-zinc-900 px-4 py-2.5 text-sm font-medium text-zinc-200 hover:bg-zinc-800"
            >
              Read Documentation
            </Link>
          </div>
        </section>
      </main>

      <PublicFooter />
    </div>
  );
}
