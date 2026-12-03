"use client";

import { motion } from "motion/react";
import {
  ArrowRight,
  FileArchive,
  FileJson,
  FileSpreadsheet,
  FileText,
  Lock,
  Terminal,
} from "lucide-react";
import { SpotlightCard } from "./spotlight-card";

export interface PipelineLedgerItem {
  step: string;
  name: string;
  input: string;
  detail: string;
  artifact: string;
}

export interface TeamUseCaseItem {
  num: string;
  role: string;
  desc: string;
}

const EXPORT_FORMATS = [
  {
    ext: "TASKS.md",
    label: "Markdown Specs",
    desc: "Clean engineering tickets with acceptance checklists, file targets, and validation steps.",
    icon: FileText,
    accent: "copper" as const,
  },
  {
    ext: "tasks.json",
    label: "Strict JSON",
    desc: "Zod-validated schema output ready for benchmark runners, CI harnesses, and eval scripts.",
    icon: FileJson,
    accent: "green" as const,
  },
  {
    ext: "report.pdf",
    label: "Executive PDF",
    desc: "Generated report featuring quality & diversity bar charts and architecture summaries.",
    icon: FileSpreadsheet,
    accent: "copper" as const,
  },
  {
    ext: "bundle.zip",
    label: "Complete Archive",
    desc: "Includes TASKS.md, tasks.json, report.pdf, and individual tasks/TASK-001..005.md files.",
    icon: FileArchive,
    accent: "green" as const,
  },
];

const STACK_TAGS = [
  "TypeScript",
  "JavaScript",
  "Python 3.12",
  "Next.js / Express",
  "FastAPI / Flask",
  "Prisma / SQL",
  "Vitest / Jest / Pytest",
  "pgvector (384-dim)",
];

export function TrustBoundarySchematic() {
  return (
    <div className="grid items-stretch gap-4 lg:grid-cols-11">
      <motion.div
        initial={{ opacity: 0, x: -16 }}
        whileInView={{ opacity: 1, x: 0 }}
        viewport={{ once: true, amount: 0.25 }}
        transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
        className="lg:col-span-5"
      >
        <SpotlightCard accent="copper" className="h-full p-5">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-[#F3F1EC]">
              <Terminal className="h-3.5 w-3.5 text-[#F97316]" />
              JOB A // UNTRUSTED SANDBOX
            </span>
            <span className="rounded border border-[#22C55E]/35 bg-[#22C55E]/10 px-2 py-0.5 font-mono text-[10px] text-[#4ADE80]">
              0 SECRETS
            </span>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-[#9AA0AD]">
            Clones the target repository at the exact SHA, strips environment variables, runs allowlisted tests, and emits AST facts. Source code is discarded immediately after the job exits.
          </p>
        </SpotlightCard>
      </motion.div>

      <div className="flex items-center justify-center lg:col-span-1">
        <motion.div
          animate={{ x: [0, 3, 0] }}
          transition={{ duration: 2.2, repeat: Infinity, ease: "easeInOut" }}
          className="glass-pill flex items-center gap-1.5 rounded px-2.5 py-1 font-mono text-[10px] text-[#D1D5DB]"
        >
          <span>JSON</span>
          <ArrowRight className="h-3 w-3 text-[#F97316]" />
        </motion.div>
      </div>

      <motion.div
        initial={{ opacity: 0, x: 16 }}
        whileInView={{ opacity: 1, x: 0 }}
        viewport={{ once: true, amount: 0.25 }}
        transition={{ duration: 0.4, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
        className="lg:col-span-5"
      >
        <SpotlightCard accent="green" className="h-full p-5">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-[#F3F1EC]">
              <Lock className="h-3.5 w-3.5 text-[#22C55E]" />
              JOB B // LANGGRAPH FACTORY
            </span>
            <span className="glass-pill rounded px-2 py-0.5 font-mono text-[10px] text-[#A1A6B3]">
              GROQ + PGVECTOR
            </span>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-[#9AA0AD]">
            Never executes cloned repository code. Consumes only the sanitized snapshot, wraps excerpts against prompt injection, validates scope & diversity, and persists five verified tasks.
          </p>
        </SpotlightCard>
      </motion.div>
    </div>
  );
}

export function PipelineLedgerAnimated({ items }: { items: PipelineLedgerItem[] }) {
  return (
    <div className="glass-panel divide-y divide-white/10 overflow-hidden rounded-xl">
      {items.map((item, idx) => (
        <motion.div
          key={item.step}
          initial={{ opacity: 0, y: 10 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.3, delay: idx * 0.045, ease: [0.16, 1, 0.3, 1] }}
          className="row-hover group grid gap-3 px-5 py-4 sm:grid-cols-12 sm:items-center"
        >
          <div className="flex items-center gap-3 sm:col-span-3">
            <span className="font-mono text-xs font-semibold text-[#F97316] transition-transform duration-200 group-hover:scale-110">
              {item.step}
            </span>
            <span className="font-display text-sm font-semibold text-[#F3F1EC] transition-colors group-hover:text-white">
              {item.name}
            </span>
          </div>
          <div className="text-xs leading-relaxed text-[#9AA0AD] transition-colors group-hover:text-[#D1D5DB] sm:col-span-6">
            {item.detail}
          </div>
          <div className="flex items-center justify-between gap-2 sm:col-span-3 sm:justify-end">
            <span className="font-mono text-[11px] text-[#6B7280]">
              {item.input}
            </span>
            <code className="chip-hover rounded border border-white/10 bg-black/40 px-2 py-0.5 font-mono text-[11px] text-[#D1D5DB]">
              {item.artifact}
            </code>
          </div>
        </motion.div>
      ))}
    </div>
  );
}

export function ExportFormatsGrid() {
  return (
    <div className="space-y-8">
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {EXPORT_FORMATS.map((fmt, idx) => {
          const Icon = fmt.icon;
          return (
            <motion.div
              key={fmt.ext}
              initial={{ opacity: 0, y: 12 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.3, delay: idx * 0.05, ease: [0.16, 1, 0.3, 1] }}
            >
              <SpotlightCard accent={fmt.accent} className="group h-full p-5">
                <div className="flex items-center justify-between">
                  <span className="rounded border border-white/10 bg-black/45 p-2 text-[#F97316] transition-transform duration-200 group-hover:scale-110">
                    <Icon className="h-4 w-4" />
                  </span>
                  <code className="rounded border border-white/10 bg-black/40 px-2 py-0.5 font-mono text-[11px] text-[#D1D5DB]">
                    {fmt.ext}
                  </code>
                </div>
                <h3 className="mt-4 font-display text-sm font-semibold text-[#F3F1EC]">
                  {fmt.label}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-[#9AA0AD]">
                  {fmt.desc}
                </p>
              </SpotlightCard>
            </motion.div>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center gap-2 pt-2">
        <span className="mr-2 font-mono text-[11px] uppercase tracking-wider text-[#6B7280]">
          Supported Stack Matrix:
        </span>
        {STACK_TAGS.map((tag) => (
          <span
            key={tag}
            className="chip-hover rounded border border-white/10 bg-[#121417] px-2.5 py-1 font-mono text-[11px] text-[#D1D5DB]"
          >
            {tag}
          </span>
        ))}
      </div>
    </div>
  );
}

export function TeamsSpotlightGrid({ teams }: { teams: TeamUseCaseItem[] }) {
  return (
    <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
      {teams.map((t, idx) => (
        <motion.div
          key={t.num}
          initial={{ opacity: 0, y: 12 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.32, delay: idx * 0.06, ease: [0.16, 1, 0.3, 1] }}
        >
          <SpotlightCard
            accent={idx % 2 === 0 ? "copper" : "green"}
            className="group h-full p-5"
          >
            <div className="font-mono text-xs text-[#F97316] transition-transform duration-200 group-hover:translate-x-0.5">
              {t.num}
            </div>
            <h3 className="mt-2 font-display text-base font-semibold text-[#F3F1EC]">
              {t.role}
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-[#9AA0AD]">{t.desc}</p>
          </SpotlightCard>
        </motion.div>
      ))}
    </div>
  );
}
