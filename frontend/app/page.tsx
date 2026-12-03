import Link from "next/link";
import { ArrowRight, BookOpen, ShieldCheck } from "lucide-react";
import { PublicNav } from "@/components/public-nav";
import { PublicFooter } from "@/components/public-footer";
import { HeroSpecimen } from "@/components/hero-specimen";
import { ForgeScene } from "@/components/forge-scene";
import {
  ExportFormatsGrid,
  PipelineLedgerAnimated,
  TeamsSpotlightGrid,
  TrustBoundarySchematic,
} from "@/components/landing-sections";

const PIPELINE_LEDGER = [
  {
    step: "01",
    name: "Ingest & Checkout",
    input: "Repo URL + SHA/branch",
    detail:
      "Shallow-clones public GitHub source into an ephemeral workspace, rejects submodules, and enforces size & file budgets.",
    artifact: "snapshot.json",
  },
  {
    step: "02",
    name: "Codebase Intelligence",
    input: "TS / JS / Py / Prisma / SQL",
    detail:
      "Extracts symbols, HTTP routes, models, and test files via AST parsers—never raw unparsed dumps.",
    artifact: "architecture.json",
  },
  {
    step: "03",
    name: "Baseline Verification",
    input: "Allowlisted test runner",
    detail:
      "Runs npm/pnpm/yarn/bun or pytest with zero secrets. Halts automatically if baseline checks fail.",
    artifact: "sandbox-report.json",
  },
  {
    step: "04",
    name: "Feature Discovery",
    input: "Architecture map",
    detail:
      "LangGraph agents propose 10–15 missing net-new product capabilities grounded in actual extension points.",
    artifact: "10–15 opportunities",
  },
  {
    step: "05",
    name: "Diversity & Scope Gate",
    input: "384-dim vectors + Jaccard",
    detail:
      "Rejects bug fixes, refactors, and overlapping specs using pgvector cosine thresholds and module overlap rules.",
    artifact: "5 distinct specs",
  },
  {
    step: "06",
    name: "QA & Bundle Export",
    input: "Verified path checks",
    detail:
      "Confirms every referenced module and file exists on disk, computes Quality & Diversity scores, and packages exports.",
    artifact: "MD · JSON · PDF · ZIP",
  },
];

const TEAMS = [
  {
    num: "01",
    role: "Engineering Leads",
    desc: "Produce realistic, commit-pinned feature exercises for technical onboarding and interviews grounded in real modules.",
  },
  {
    num: "02",
    role: "Benchmark Designers",
    desc: "Curate non-overlapping, reproducible feature specifications anchored to verified passing test suites.",
  },
  {
    num: "03",
    role: "Educators & Bootcamps",
    desc: "Convert teaching repositories into structured multi-part extension assignments with concrete acceptance criteria.",
  },
  {
    num: "04",
    role: "OSS Maintainers",
    desc: "Surface scoped, non-trivial feature proposals mapped directly to existing routes, schemas, and test files.",
  },
];

export default function HomePage() {
  return (
    <div className="flex min-h-screen flex-col bg-[#0B0C0E] text-[#F3F1EC]">
      <PublicNav active="home" />

      <main className="flex-1">
        {/* Hero with Live Three.js 3D Constellation & Frosted Glass Specimen */}
        <section className="bg-drafting-grid relative overflow-hidden border-b border-white/10">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-24 -top-24 h-[520px] w-[520px] rounded-full bg-[#F97316]/[0.09] blur-[110px]"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-32 left-1/3 h-[360px] w-[420px] rounded-full bg-[#22C55E]/[0.06] blur-[110px]"
          />

          <ForgeScene className="absolute inset-0 h-full w-full opacity-85" />

          <div className="relative z-10 mx-auto max-w-6xl px-4 pb-16 pt-12 sm:px-6 sm:pb-24 sm:pt-20">
            <div className="grid gap-12 lg:grid-cols-12 lg:items-center">
              <div className="lg:col-span-6">
                <div className="glass-pill inline-flex items-center gap-2 rounded-md px-2.5 py-1 font-mono text-[11px] uppercase tracking-wider text-[#D1D5DB]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#22C55E] shadow-[0_0_8px_#22C55E]" />
                  <span>Commit-Verified Task Synthesis</span>
                </div>

                <h1 className="mt-5 font-display text-3xl font-bold leading-[1.12] tracking-tight text-[#F3F1EC] sm:text-5xl">
                  Turn any passing GitHub commit into five implementation-ready feature tasks.
                </h1>

                <p className="mt-5 max-w-xl text-base leading-relaxed text-[#A1A6B3]">
                  RepoForge clones your repository in an isolated, secret-free sandbox, proves baseline tests pass first, maps modules and schemas, and synthesizes five non-overlapping feature specifications ready for engineering teams or evaluation suites.
                </p>

                <div className="mt-8 flex flex-wrap items-center gap-3">
                  <Link
                    href="/dashboard"
                    className="btn-forge group inline-flex items-center gap-2 rounded-md px-5 py-2.5 text-sm font-semibold"
                  >
                    Start a Run
                    <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
                  </Link>
                  <Link
                    href="/docs"
                    className="glass-pill group inline-flex items-center gap-2 rounded-md px-4 py-2.5 text-sm font-medium text-[#F3F1EC]"
                  >
                    <BookOpen className="h-4 w-4 text-[#9AA0AD] transition-colors group-hover:text-[#F97316]" />
                    Read Architecture
                  </Link>
                  <Link
                    href="/about"
                    className="group px-3 py-2.5 font-mono text-xs text-[#A1A6B3] transition hover:text-[#F3F1EC]"
                  >
                    Why RepoForge{" "}
                    <span className="inline-block transition-transform duration-200 group-hover:translate-x-1">
                      →
                    </span>
                  </Link>
                </div>

                <div className="mt-10 grid grid-cols-3 gap-4 border-t border-white/10 pt-6 font-mono">
                  <div className="rounded-md p-2 transition hover:bg-white/[0.04]">
                    <div className="text-lg font-semibold text-[#F3F1EC]">384-dim</div>
                    <div className="text-[11px] text-[#8B93A3]">pgvector dedup</div>
                  </div>
                  <div className="rounded-md p-2 transition hover:bg-white/[0.04]">
                    <div className="text-lg font-semibold text-[#F3F1EC]">0 secrets</div>
                    <div className="text-[11px] text-[#8B93A3]">sandbox isolation</div>
                  </div>
                  <div className="rounded-md p-2 transition hover:bg-white/[0.04]">
                    <div className="text-lg font-semibold text-[#F3F1EC]">4 formats</div>
                    <div className="text-[11px] text-[#8B93A3]">MD · JSON · PDF · ZIP</div>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-6">
                <HeroSpecimen />
              </div>
            </div>
          </div>
        </section>

        {/* Two-Job Security Schematic */}
        <section className="border-b border-white/10 bg-[#0E1013] py-14">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
              <div>
                <div className="font-mono text-[11px] uppercase tracking-widest text-[#F97316]">
                  Security Boundary
                </div>
                <h2 className="mt-1.5 font-display text-2xl font-bold text-[#F3F1EC]">
                  Two-job trust split. Untrusted code never touches credentials.
                </h2>
              </div>
              <span className="font-mono text-xs text-[#6B7280]">
                GitHub Actions Ephemeral Runners
              </span>
            </div>

            <TrustBoundarySchematic />
          </div>
        </section>

        {/* Pipeline Ledger */}
        <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
            <div>
              <div className="font-mono text-[11px] uppercase tracking-widest text-[#F97316]">
                Execution Pipeline
              </div>
              <h2 className="mt-1.5 font-display text-2xl font-bold text-[#F3F1EC]">
                Six deterministic stages from SHA to spec bundle
              </h2>
            </div>
            <Link
              href="/docs"
              className="group font-mono text-xs text-[#FB923C] transition hover:text-[#FDBA74]"
            >
              View full API & stage reference{" "}
              <span className="inline-block transition-transform duration-200 group-hover:translate-x-1">
                →
              </span>
            </Link>
          </div>

          <PipelineLedgerAnimated items={PIPELINE_LEDGER} />
        </section>

        {/* Deliverables & Stack Matrix */}
        <section className="border-t border-white/10 bg-[#0E1013] py-16">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="mb-8">
              <div className="font-mono text-[11px] uppercase tracking-widest text-[#F97316]">
                Deliverables
              </div>
              <h2 className="mt-1.5 font-display text-2xl font-bold text-[#F3F1EC]">
                Four export formats ready for engineers & evaluation harnesses
              </h2>
            </div>
            <ExportFormatsGrid />
          </div>
        </section>

        {/* Teams Index */}
        <section className="border-t border-white/10 bg-[#0B0C0E] py-16">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="mb-10">
              <div className="font-mono text-[11px] uppercase tracking-widest text-[#22C55E]">
                Use Cases
              </div>
              <h2 className="mt-1.5 font-display text-2xl font-bold text-[#F3F1EC]">
                Built for teams that need grounded specs, not toy prompts
              </h2>
            </div>

            <TeamsSpotlightGrid teams={TEAMS} />
          </div>
        </section>

        {/* Bottom Command CTA */}
        <section className="border-t border-white/10 bg-[#0E1013] py-12">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-6 px-4 sm:px-6">
            <div className="flex items-start gap-3">
              <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#22C55E]" />
              <div>
                <h2 className="font-display text-lg font-semibold text-[#F3F1EC]">
                  Ready to analyze a passing commit?
                </h2>
                <p className="mt-1 text-sm text-[#9AA0AD]">
                  Point RepoForge at any public Node or Python repository on GitHub.
                </p>
              </div>
            </div>
            <Link
              href="/dashboard"
              className="btn-forge group inline-flex items-center gap-2 rounded-md px-4 py-2 text-sm font-semibold"
            >
              Open Workbench
              <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
            </Link>
          </div>
        </section>
      </main>

      <PublicFooter />
    </div>
  );
}
