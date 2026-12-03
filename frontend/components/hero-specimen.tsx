"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Check, Copy, GitCommitHorizontal, Terminal } from "lucide-react";

interface SpecimenTask {
  id: string;
  title: string;
  summary: string;
  quality: number;
  diversity: number;
  criteria: string[];
  files: string[];
}

interface RepoSpecimen {
  key: string;
  label: string;
  stack: string;
  sha: string;
  testSummary: string;
  tasks: SpecimenTask[];
}

const SPECIMENS: RepoSpecimen[] = [
  {
    key: "express",
    label: "acme/edge-router",
    stack: "Node · TypeScript",
    sha: "9f42c1a",
    testSummary: "vitest run · 42 passed (1.4s)",
    tasks: [
      {
        id: "TASK-001",
        title: "Add Per-Route Token-Bucket Rate Limiter",
        summary:
          "Wire configurable sliding token-bucket limits into router hooks with X-RateLimit-* and Retry-After headers.",
        quality: 94,
        diversity: 91,
        criteria: [
          "Returns HTTP 429 with Retry-After seconds when bucket empties",
          "Exposes per-route override options without breaking default middleware",
        ],
        files: ["src/router/hooks.ts", "src/middleware/rate-limit.ts", "test/rate-limit.test.ts"],
      },
      {
        id: "TASK-002",
        title: "Support Signed Webhook Replay Window Check",
        summary:
          "Reject stale webhook deliveries outside a configurable timestamp tolerance while preserving existing HMAC validation.",
        quality: 92,
        diversity: 89,
        criteria: [
          "Rejects requests older than toleranceWindowMs with HTTP 401",
          "Validates signature against raw body + timestamp header",
        ],
        files: ["src/webhooks/verify.ts", "src/config/schema.ts"],
      },
      {
        id: "TASK-003",
        title: "Add Structured Audit Sink for Admin Mutations",
        summary:
          "Emit immutable audit records on route registration and policy changes with pluggable transport adapter.",
        quality: 90,
        diversity: 93,
        criteria: [
          "Captures actor, resource, before/after diff, and correlation ID",
          "Flushes buffered events cleanly on SIGTERM",
        ],
        files: ["src/audit/sink.ts", "src/admin/routes.ts"],
      },
    ],
  },
  {
    key: "nextjs",
    label: "acme/ledger-app",
    stack: "Next.js · Prisma",
    sha: "3e8b07d",
    testSummary: "jest · 29 passed (2.1s)",
    tasks: [
      {
        id: "TASK-001",
        title: "Add Idempotency Keys to Invoice Creation API",
        summary:
          "Persist Idempotency-Key hashes in Postgres to safely deduplicate retried POST /api/invoices calls.",
        quality: 95,
        diversity: 92,
        criteria: [
          "Replays original 201 payload when key and body hash match",
          "Returns 409 Conflict when same key is reused with different payload",
        ],
        files: ["prisma/schema.prisma", "app/api/invoices/route.ts", "lib/idempotency.ts"],
      },
      {
        id: "TASK-002",
        title: "Implement Multi-Currency Rounding Rule Engine",
        summary:
          "Support zero-decimal currencies (JPY, KRW) and banker's rounding across line-item totals.",
        quality: 91,
        diversity: 88,
        criteria: [
          "Formats minor units accurately per ISO-4217 exponent",
          "Preserves backward compatibility for USD cents defaults",
        ],
        files: ["lib/money.ts", "components/invoice-totals.tsx"],
      },
      {
        id: "TASK-003",
        title: "Export Signed CSV Statements with Checksum Manifest",
        summary:
          "Stream filtered ledger rows as RFC-4180 CSV alongside a SHA-256 verification header.",
        quality: 89,
        diversity: 94,
        criteria: [
          "Escapes formula-injection prefixes (=, +, -, @) in cells",
          "Attaches X-Content-SHA256 header matching streamed bytes",
        ],
        files: ["app/api/exports/csv/route.ts", "lib/csv-stream.ts"],
      },
    ],
  },
  {
    key: "fastapi",
    label: "acme/ml-ingest",
    stack: "Python · FastAPI",
    sha: "7c19e44",
    testSummary: "pytest · 64 passed (1.8s)",
    tasks: [
      {
        id: "TASK-001",
        title: "Add Priority Lane Queuing for Batch Jobs",
        summary:
          "Introduce weighted priority tiers (urgent, standard, backfill) into the existing async job dispatcher.",
        quality: 93,
        diversity: 90,
        criteria: [
          "Drains urgent queue ahead of backfill without starving standard jobs",
          "Validates priority enum via Pydantic request model",
        ],
        files: ["app/queue/dispatcher.py", "app/schemas/job.py", "tests/test_queue.py"],
      },
      {
        id: "TASK-002",
        title: "Expose Prometheus Histograms per Pipeline Stage",
        summary:
          "Instrument ingestion and embedding stages with latency buckets and status labels on /metrics.",
        quality: 90,
        diversity: 92,
        criteria: [
          "Tracks p50/p95 stage durations without blocking async workers",
          "Exposes /metrics endpoint returning text/plain Prometheus format",
        ],
        files: ["app/telemetry/metrics.py", "app/main.py"],
      },
      {
        id: "TASK-003",
        title: "Implement Content-Addressed Artifact Deduplication",
        summary:
          "Hash incoming document chunks before vector indexing to skip redundant embedding computations.",
        quality: 91,
        diversity: 89,
        criteria: [
          "Reuses existing vector record when SHA-256 digest matches",
          "Reports cache hit ratio in ingestion response payload",
        ],
        files: ["app/ingest/dedup.py", "app/storage/vectors.py"],
      },
    ],
  },
];

export function HeroSpecimen() {
  const [repoIdx, setRepoIdx] = useState(0);
  const [taskIdx, setTaskIdx] = useState(0);
  const [copiedFile, setCopiedFile] = useState<string | null>(null);
  const [spot, setSpot] = useState({ x: 0, y: 0, active: false });

  const repo = SPECIMENS[repoIdx];
  const task = repo.tasks[taskIdx] ?? repo.tasks[0];

  function selectRepo(idx: number) {
    setRepoIdx(idx);
    setTaskIdx(0);
  }

  async function copyPath(filePath: string) {
    try {
      await navigator.clipboard.writeText(filePath);
      setCopiedFile(filePath);
      setTimeout(() => setCopiedFile(null), 1400);
    } catch {
      // Clipboard unavailable
    }
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      whileHover={{ y: -2 }}
      transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
      onMouseMove={(e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        setSpot({
          x: e.clientX - rect.left,
          y: e.clientY - rect.top,
          active: true,
        });
      }}
      onMouseLeave={() => setSpot((s) => ({ ...s, active: false }))}
      className="glass-panel relative overflow-hidden rounded-xl transition-colors hover:border-white/20"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 transition-opacity duration-300"
        style={{
          opacity: spot.active ? 1 : 0,
          background: `radial-gradient(380px circle at ${spot.x}px ${spot.y}px, rgba(249, 115, 22, 0.12), transparent 60%)`,
        }}
      />

      {/* Frosted Window Chrome */}
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-white/[0.03] px-3.5 py-2.5">
        <div className="flex flex-wrap items-center gap-1">
          {SPECIMENS.map((item, i) => {
            const active = i === repoIdx;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => selectRepo(i)}
                className={`relative rounded px-2 py-1 font-mono text-[11px] transition ${
                  active
                    ? "font-medium text-[#F3F1EC]"
                    : "text-[#8B93A3] hover:bg-white/[0.05] hover:text-[#F3F1EC]"
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="hero-repo-tab"
                    transition={{ type: "spring", stiffness: 450, damping: 34 }}
                    className="absolute inset-0 -z-10 rounded border border-white/15 bg-white/10"
                  />
                )}
                {item.label}
              </button>
            );
          })}
        </div>
        <span className="font-mono text-[10px] uppercase tracking-wider text-[#8B93A3]">
          {repo.stack}
        </span>
      </div>

      {/* Verified baseline strip */}
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-black/30 px-4 py-2 font-mono text-[11px]">
        <div className="flex items-center gap-2 text-[#D1D5DB]">
          <GitCommitHorizontal className="h-3.5 w-3.5 text-[#F97316]" />
          <span>sha:{repo.sha}</span>
        </div>
        <div className="flex items-center gap-1.5 text-[#4ADE80]">
          <Terminal className="h-3 w-3" />
          <span>{repo.testSummary}</span>
        </div>
      </div>

      {/* Task switcher strip */}
      <div className="relative z-10 flex items-center gap-1.5 border-b border-white/10 bg-white/[0.02] px-4 py-2">
        {repo.tasks.map((t, idx) => {
          const active = idx === taskIdx;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTaskIdx(idx)}
              className={`relative rounded px-2 py-0.5 font-mono text-[11px] transition ${
                active
                  ? "font-semibold text-[#FB923C]"
                  : "text-[#8B93A3] hover:bg-white/[0.05] hover:text-[#F3F1EC]"
              }`}
            >
              {active && (
                <motion.span
                  layoutId="hero-task-tab"
                  transition={{ type: "spring", stiffness: 450, damping: 34 }}
                  className="absolute inset-0 -z-10 rounded border border-[#F97316]/45 bg-[#F97316]/15"
                />
              )}
              {t.id}
            </button>
          );
        })}
        <span className="ml-auto font-mono text-[10px] text-[#6B7280]">
          3 of 5 shown
        </span>
      </div>

      {/* Animated Task Spec Body */}
      <div className="relative z-10 min-h-[282px] p-5">
        <AnimatePresence mode="wait">
          <motion.div
            key={`${repo.key}-${task.id}`}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.18, ease: "easeOut" }}
            className="space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="rounded border border-[#22C55E]/35 bg-[#22C55E]/10 px-1.5 py-0.5 font-mono text-[10px] font-medium uppercase text-[#4ADE80]">
                    New Feature
                  </span>
                  <span className="font-mono text-[11px] text-[#8B93A3]">
                    Grounded Spec
                  </span>
                </div>
                <h3 className="mt-2 font-display text-base font-semibold leading-snug text-[#F3F1EC]">
                  {task.title}
                </h3>
              </div>
              <div className="shrink-0 text-right font-mono text-[11px] tabular-nums">
                <div className="text-[#F3F1EC]">Q {task.quality}%</div>
                <div className="text-[#9AA0AD]">D {task.diversity}%</div>
              </div>
            </div>

            <p className="text-xs leading-relaxed text-[#A1A6B3]">{task.summary}</p>

            <div className="space-y-1.5 border-t border-white/10 pt-3">
              <div className="font-mono text-[10px] uppercase tracking-wider text-[#6B7280]">
                Acceptance Criteria
              </div>
              {task.criteria.map((c) => (
                <div
                  key={c}
                  className="group flex items-start gap-2 rounded px-1.5 py-0.5 text-xs text-[#D1D5DB] transition hover:bg-white/[0.04]"
                >
                  <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#22C55E] transition-transform group-hover:scale-110" />
                  <span>{c}</span>
                </div>
              ))}
            </div>

            <div className="border-t border-white/10 pt-3">
              <div className="mb-1.5 flex items-center justify-between font-mono text-[10px] uppercase tracking-wider text-[#6B7280]">
                <span>Verified Repository Paths</span>
                <span className="text-[10px] lowercase text-[#6B7280]">click to copy</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {task.files.map((f) => {
                  const isCopied = copiedFile === f;
                  return (
                    <button
                      key={f}
                      type="button"
                      onClick={() => copyPath(f)}
                      className="chip-hover inline-flex items-center gap-1.5 rounded border border-white/10 bg-black/40 px-2 py-0.5 font-mono text-[11px] text-[#D1D5DB]"
                    >
                      <span>{f}</span>
                      {isCopied ? (
                        <Check className="h-3 w-3 text-[#22C55E]" />
                      ) : (
                        <Copy className="h-2.5 w-2.5 text-[#6B7280]" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </motion.div>
        </AnimatePresence>
      </div>
    </motion.div>
  );
}
