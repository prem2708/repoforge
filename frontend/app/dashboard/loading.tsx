export default function DashboardLoading() {
  return (
    <div className="min-h-screen bg-zinc-950">
      <div className="h-14 border-b border-zinc-800/80 bg-zinc-950/90" />
      <main className="mx-auto max-w-6xl space-y-8 px-4 py-8 sm:px-6 animate-pulse">
        <div className="grid gap-4 sm:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-20 rounded-xl border border-zinc-800 bg-zinc-900/60"
            />
          ))}
        </div>
        <div className="h-56 rounded-xl border border-zinc-800 bg-zinc-900/60" />
        <div className="h-64 rounded-xl border border-zinc-800 bg-zinc-900/60" />
      </main>
    </div>
  );
}
