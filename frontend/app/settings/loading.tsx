export default function SettingsLoading() {
  return (
    <div className="min-h-screen bg-zinc-950">
      <div className="h-14 border-b border-zinc-800/80 bg-zinc-950/90" />
      <main className="mx-auto max-w-4xl space-y-6 px-4 py-8 sm:px-6 animate-pulse">
        <div className="space-y-2">
          <div className="h-7 w-44 rounded bg-zinc-800" />
          <div className="h-4 w-72 rounded bg-zinc-900" />
        </div>
        <div className="h-96 rounded-xl border border-zinc-800 bg-zinc-900/60" />
        <div className="h-44 rounded-xl border border-zinc-800 bg-zinc-900/60" />
      </main>
    </div>
  );
}
