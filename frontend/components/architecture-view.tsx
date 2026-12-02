import type { ArchitectureMap } from "@repoforge/shared";

export function ArchitectureView({ arch }: { arch: ArchitectureMap }) {
  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-4">
        <div className="rounded-lg border border-zinc-800 bg-zinc-900/60 p-4">
          <div className="text-xs text-zinc-400">Language</div>
          <div className="mt-1 text-sm font-semibold text-zinc-100">
            {arch.detectedLanguage}
          </div>
        </div>
        <div className="rounded-lg border border-zinc-800 bg-zinc-900/60 p-4">
          <div className="text-xs text-zinc-400">Framework</div>
          <div className="mt-1 text-sm font-semibold text-zinc-100">
            {arch.framework}
          </div>
        </div>
        <div className="rounded-lg border border-zinc-800 bg-zinc-900/60 p-4">
          <div className="text-xs text-zinc-400">Package Manager</div>
          <div className="mt-1 text-sm font-semibold text-zinc-100">
            {arch.packageManager}
          </div>
        </div>
        <div className="rounded-lg border border-zinc-800 bg-zinc-900/60 p-4">
          <div className="text-xs text-zinc-400">Test Framework</div>
          <div className="mt-1 text-sm font-semibold text-zinc-100">
            {arch.tests.framework ?? "unknown"} ({arch.tests.testFiles.length} files)
          </div>
        </div>
      </div>

      {arch.narrative.overview && (
        <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-6 space-y-4">
          <div>
            <h3 className="text-sm font-semibold text-zinc-200">Overview</h3>
            <p className="mt-1 text-sm text-zinc-300">{arch.narrative.overview}</p>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                API Surface
              </h4>
              <p className="mt-1 text-sm text-zinc-300">{arch.narrative.apiSurface}</p>
            </div>
            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                Data Model
              </h4>
              <p className="mt-1 text-sm text-zinc-300">{arch.narrative.dataModel}</p>
            </div>
          </div>
          {arch.narrative.extensionPoints.length > 0 && (
            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                Natural Extension Points
              </h4>
              <ul className="mt-1.5 list-disc space-y-1 pl-4 text-sm text-zinc-300">
                {arch.narrative.extensionPoints.map((pt, i) => (
                  <li key={i}>{pt}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-6">
        <h3 className="mb-3 text-sm font-semibold text-zinc-200">
          Modules ({arch.modules.length})
        </h3>
        <div className="space-y-3">
          {arch.modules.map((mod) => (
            <div
              key={mod.name}
              className="rounded-lg border border-zinc-800 bg-zinc-950/60 p-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <code className="text-sm font-semibold text-indigo-300">{mod.name}</code>
                <span className="text-xs text-zinc-500">{mod.files.length} files</span>
              </div>
              {mod.purpose && (
                <p className="mt-1 text-xs text-zinc-300">{mod.purpose}</p>
              )}
              {mod.exports.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1">
                  {mod.exports.slice(0, 10).map((exp) => (
                    <span
                      key={exp}
                      className="rounded bg-zinc-800 px-1.5 py-0.5 font-mono text-[11px] text-zinc-300"
                    >
                      {exp}
                    </span>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {arch.routes.length > 0 && (
        <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-6">
          <h3 className="mb-3 text-sm font-semibold text-zinc-200">
            Detected Routes ({arch.routes.length})
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-zinc-800 text-zinc-400">
                <tr>
                  <th className="py-2 pr-4">Method</th>
                  <th className="py-2 pr-4">Path</th>
                  <th className="py-2">File</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/60 text-zinc-300">
                {arch.routes.map((r, idx) => (
                  <tr key={idx}>
                    <td className="py-2 pr-4 font-mono font-semibold text-emerald-400">
                      {r.method}
                    </td>
                    <td className="py-2 pr-4 font-mono">{r.path}</td>
                    <td className="py-2 font-mono text-zinc-400">{r.file}</td>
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
