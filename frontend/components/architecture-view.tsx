"use client";

import { useMemo, useState } from "react";
import type { ArchitectureMap } from "@repoforge/shared";
import { motion } from "motion/react";
import { Search } from "lucide-react";

function methodBadgeStyle(method: string): string {
  const m = method.toUpperCase();
  if (m === "POST") return "border-[#F97316]/35 bg-[#F97316]/10 text-[#FB923C]";
  if (m === "DELETE") return "border-[#EF4444]/35 bg-[#EF4444]/10 text-[#FCA5A5]";
  if (m === "PUT" || m === "PATCH")
    return "border-[#F59E0B]/35 bg-[#F59E0B]/10 text-[#FCD34D]";
  return "border-[#22C55E]/35 bg-[#22C55E]/10 text-[#86EFAC]";
}

export function ArchitectureView({ arch }: { arch: ArchitectureMap }) {
  const [moduleQuery, setModuleQuery] = useState("");

  const filteredModules = useMemo(() => {
    const q = moduleQuery.trim().toLowerCase();
    if (!q) return arch.modules;
    return arch.modules.filter(
      (mod) =>
        mod.name.toLowerCase().includes(q) ||
        mod.purpose.toLowerCase().includes(q) ||
        mod.exports.some((e) => e.toLowerCase().includes(q)) ||
        mod.files.some((f) => f.toLowerCase().includes(q))
    );
  }, [arch.modules, moduleQuery]);

  const runtimeDepsCount = Object.keys(arch.dependencies?.runtime ?? {}).length;

  return (
    <div className="space-y-6">
      {/* Stack Telemetry Strip */}
      <div className="glass-panel grid divide-y divide-white/10 overflow-hidden rounded-xl sm:grid-cols-4 sm:divide-x sm:divide-y-0">
        <div className="p-4 transition hover:bg-white/[0.03]">
          <div className="font-mono text-[10px] uppercase tracking-wider text-[#6B7280]">
            Language
          </div>
          <div className="mt-1 font-display text-sm font-semibold text-[#F3F1EC]">
            {arch.detectedLanguage}
          </div>
        </div>
        <div className="p-4 transition hover:bg-white/[0.03]">
          <div className="font-mono text-[10px] uppercase tracking-wider text-[#6B7280]">
            Framework
          </div>
          <div className="mt-1 font-display text-sm font-semibold text-[#F3F1EC]">
            {arch.framework}
          </div>
        </div>
        <div className="p-4 transition hover:bg-white/[0.03]">
          <div className="font-mono text-[10px] uppercase tracking-wider text-[#6B7280]">
            Package Manager
          </div>
          <div className="mt-1 font-mono text-sm font-semibold text-[#F3F1EC]">
            {arch.packageManager} ({runtimeDepsCount} deps)
          </div>
        </div>
        <div className="p-4 transition hover:bg-white/[0.03]">
          <div className="font-mono text-[10px] uppercase tracking-wider text-[#6B7280]">
            Test Suite
          </div>
          <div className="mt-1 font-mono text-sm font-semibold text-[#F3F1EC]">
            {arch.tests.framework ?? "unknown"} · {arch.tests.testFiles.length} files
          </div>
        </div>
      </div>

      {/* Entry Points */}
      {arch.entryPoints.length > 0 && (
        <div className="glass-card flex flex-wrap items-center gap-2 rounded-xl px-5 py-3">
          <span className="font-mono text-[11px] uppercase tracking-wider text-[#6B7280]">
            Entry Points:
          </span>
          {arch.entryPoints.map((ep) => (
            <code
              key={ep}
              className="chip-hover rounded border border-white/10 bg-black/45 px-2 py-0.5 font-mono text-xs text-[#FB923C]"
            >
              {ep}
            </code>
          ))}
        </div>
      )}

      {/* Architectural Narrative */}
      {arch.narrative.overview && (
        <div className="glass-panel space-y-5 rounded-xl p-6">
          <div>
            <h3 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#F97316]">
              System Overview
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-[#D1D5DB]">
              {arch.narrative.overview}
            </p>
          </div>
          <div className="grid gap-5 border-t border-white/10 pt-5 md:grid-cols-2">
            <div>
              <h4 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#9AA0AD]">
                API Surface
              </h4>
              <p className="mt-2 text-sm leading-relaxed text-[#D1D5DB]">
                {arch.narrative.apiSurface}
              </p>
            </div>
            <div>
              <h4 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#9AA0AD]">
                Data Model
              </h4>
              <p className="mt-2 text-sm leading-relaxed text-[#D1D5DB]">
                {arch.narrative.dataModel}
              </p>
            </div>
          </div>
          {arch.narrative.extensionPoints.length > 0 && (
            <div className="border-t border-white/10 pt-5">
              <h4 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#22C55E]">
                Natural Extension Points
              </h4>
              <ul className="mt-2 grid gap-2 sm:grid-cols-2">
                {arch.narrative.extensionPoints.map((pt, i) => (
                  <li
                    key={i}
                    className="group flex items-start gap-2 rounded border border-white/10 bg-black/35 px-3 py-2 text-xs text-[#D1D5DB] transition duration-150 hover:translate-x-0.5 hover:border-[#F97316]/40 hover:bg-white/[0.04]"
                  >
                    <span className="font-mono text-[#F97316] transition-transform group-hover:translate-x-0.5">
                      →
                    </span>
                    <span>{pt}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {/* Modules Directory */}
      <div className="glass-panel overflow-hidden rounded-xl">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 bg-white/[0.03] px-5 py-3.5">
          <div className="flex items-center gap-2">
            <h3 className="font-display text-sm font-semibold text-[#F3F1EC]">
              Discovered Modules
            </h3>
            <span className="rounded border border-white/10 bg-black/40 px-1.5 py-0.5 font-mono text-[10px] text-[#9AA0AD]">
              {filteredModules.length}/{arch.modules.length}
            </span>
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#6B7280]" />
            <input
              type="text"
              value={moduleQuery}
              onChange={(e) => setModuleQuery(e.target.value)}
              placeholder="Filter modules or exports..."
              className="w-full rounded border border-white/10 bg-black/45 py-1.5 pl-8 pr-3 font-mono text-xs text-[#F3F1EC] placeholder-[#4B5563] transition hover:border-white/20 focus:border-[#F97316] focus:outline-none"
            />
          </div>
        </div>

        <div className="divide-y divide-white/10">
          {filteredModules.length === 0 ? (
            <div className="p-6 text-center font-mono text-xs text-[#6B7280]">
              No modules match &ldquo;{moduleQuery}&rdquo;.
            </div>
          ) : (
            filteredModules.map((mod, idx) => (
              <motion.div
                key={mod.name}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.2, delay: Math.min(idx * 0.02, 0.2) }}
                className="row-hover p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <code className="font-mono text-sm font-semibold text-[#FB923C]">
                    {mod.name}
                  </code>
                  <span className="font-mono text-[11px] text-[#6B7280]">
                    {mod.files.length} files
                  </span>
                </div>
                {mod.purpose && (
                  <p className="mt-1.5 text-xs leading-relaxed text-[#D1D5DB]">
                    {mod.purpose}
                  </p>
                )}
                {mod.exports.length > 0 && (
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {mod.exports.slice(0, 12).map((exp) => (
                      <span
                        key={exp}
                        className="chip-hover rounded border border-white/10 bg-black/45 px-2 py-0.5 font-mono text-[11px] text-[#A1A6B3]"
                      >
                        {exp}
                      </span>
                    ))}
                  </div>
                )}
              </motion.div>
            ))
          )}
        </div>
      </div>

      {/* Detected Routes */}
      {arch.routes.length > 0 && (
        <div className="glass-panel overflow-hidden rounded-xl">
          <div className="border-b border-white/10 bg-white/[0.03] px-5 py-3.5">
            <h3 className="font-display text-sm font-semibold text-[#F3F1EC]">
              Detected Routes ({arch.routes.length})
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-white/10 bg-black/30 font-mono text-[10px] uppercase tracking-wider text-[#6B7280]">
                <tr>
                  <th className="px-5 py-2.5">Method</th>
                  <th className="px-4 py-2.5">Path</th>
                  <th className="px-5 py-2.5">File</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10 text-[#D1D5DB]">
                {arch.routes.map((r, idx) => (
                  <tr key={idx} className="row-hover">
                    <td className="px-5 py-2.5 font-mono">
                      <span
                        className={`inline-block rounded border px-1.5 py-0.5 text-[10px] font-semibold ${methodBadgeStyle(
                          r.method
                        )}`}
                      >
                        {r.method}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 font-mono text-[#F3F1EC]">{r.path}</td>
                    <td className="px-5 py-2.5 font-mono text-[#9AA0AD]">{r.file}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
