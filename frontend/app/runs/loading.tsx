export default function RunsLoading() {
  return (
    <div className="min-h-screen bg-[#0B0C0E]">
      <div className="h-14 border-b border-[#232730] bg-[#0B0C0E]" />
      <main className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6 animate-pulse">
        <div className="space-y-2 border-b border-[#232730] pb-5">
          <div className="h-7 w-40 rounded bg-[#181B20]" />
          <div className="h-4 w-80 rounded bg-[#121417]" />
        </div>
        <div className="h-80 rounded-lg border border-[#232730] bg-[#111317]" />
      </main>
    </div>
  );
}
