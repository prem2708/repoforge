import Link from "next/link";
import { ArrowRight, Cpu, Database, Lock, Shield } from "lucide-react";
import { PublicNav } from "@/components/public-nav";
import { PublicFooter } from "@/components/public-footer";
import { SpotlightCard } from "@/components/spotlight-card";

const PRINCIPLES = [
  {
    icon: Lock,
    tag: "Isolation",
    title: "Two-Job Trust Split",
    desc: "Untrusted repository code runs only in Job A with zero secrets and strict timeouts. Job B runs the AI pipeline on sanitized snapshots and never executes cloned repository code.",
  },
  {
    icon: Shield,
    tag: "Defense",
    title: "Prompt-Injection Hardening",
    desc: "External source excerpts and README text are wrapped as untrusted data blocks, and every agent response is enforced against strict Zod schemas with automatic JSON repair.",
  },
  {
    icon: Database,
    tag: "Deduplication",
    title: "pgvector Diversity Engine",
    desc: "384-dimensional local sentence embeddings stored in Neon Postgres (pgvector), combined with module Jaccard overlap and scope classifiers, prevent duplicate tasks or bug-fix drift.",
  },
  {
    icon: Cpu,
    tag: "Efficiency",
    title: "Zero-Cost MVP Stack",
    desc: "Operates on free-tier primitives: Next.js on Vercel Hobby, Neon Postgres + pgvector, Clerk OAuth, Groq inference, local CPU embeddings, and GitHub Actions runners.",
  },
];

export default function AboutPage() {
  return (
    <div className="bg-drafting-grid relative flex min-h-screen flex-col overflow-hidden bg-[#0B0C0E] text-[#F3F1EC]">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 left-1/4 h-[380px] w-[380px] rounded-full bg-[#22C55E]/[0.05] blur-[120px]"
      />
      <PublicNav active="about" />

      <main className="relative z-10 mx-auto w-full max-w-4xl flex-1 space-y-12 px-4 py-14 sm:px-6">
        <section className="border-b border-white/10 pb-10">
          <div className="font-mono text-xs uppercase tracking-widest text-[#F97316]">
            Engineering Manifesto
          </div>
          <h1 className="mt-3 font-display text-3xl font-bold tracking-tight text-[#F3F1EC] sm:text-4xl">
            Why generic AI task generators fall short—and how RepoForge fixes it.
          </h1>
          <p className="mt-5 text-base leading-relaxed text-[#9AA0AD]">
            Writing realistic feature tasks for an existing codebase by hand is slow and inconsistent. Most AI prompt generators invent generic tickets from a short README summary—producing overlapping ideas, bug fixes disguised as features, or tasks detached from a working test suite.
          </p>
          <p className="mt-3 text-base leading-relaxed text-[#9AA0AD]">
            RepoForge AI is a <strong className="font-semibold text-[#F3F1EC]">Task Factory Engine</strong>: it inspects the actual repository at a verified passing commit first, maps modules, APIs, schemas, and tests, and then synthesizes five distinct, implementation-ready feature tasks with measurable acceptance criteria.
          </p>
        </section>

        <section className="grid gap-5 sm:grid-cols-2">
          {PRINCIPLES.map((item, idx) => {
            const Icon = item.icon;
            return (
              <SpotlightCard
                key={item.title}
                accent={idx % 2 === 0 ? "copper" : "green"}
                className="group p-6"
              >
                <div className="flex items-center justify-between">
                  <Icon className="h-4 w-4 text-[#F97316] transition-transform duration-200 group-hover:scale-110" />
                  <span className="font-mono text-[10px] uppercase tracking-wider text-[#6B7280]">
                    {item.tag}
                  </span>
                </div>
                <h2 className="mt-4 font-display text-base font-semibold text-[#F3F1EC]">
                  {item.title}
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-[#9AA0AD]">
                  {item.desc}
                </p>
              </SpotlightCard>
            );
          })}
        </section>

        <section className="glass-panel flex flex-wrap items-center justify-between gap-6 rounded-xl p-6 sm:p-8">
          <div>
            <h2 className="font-display text-xl font-semibold text-[#F3F1EC]">
              Ready to run it on a repository?
            </h2>
            <p className="mt-1.5 text-sm text-[#9AA0AD]">
              Sign in with GitHub or Google and submit any public GitHub repository URL.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              href="/dashboard"
              className="btn-forge group inline-flex items-center gap-2 rounded-md px-4 py-2.5 text-sm font-semibold"
            >
              Open Dashboard
              <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
            </Link>
            <Link
              href="/docs"
              className="glass-pill inline-flex items-center gap-2 rounded-md px-4 py-2.5 text-sm font-medium text-[#F3F1EC]"
            >
              Read Docs
            </Link>
          </div>
        </section>
      </main>

      <PublicFooter />
    </div>
  );
}
