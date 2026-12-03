export default function DashboardLoading() {
  return (
    <div className="min-h-screen bg-[#0B0C0E]">
      <div className="h-14 border-b border-[#232730] bg-[#0B0C0E]" />
      <main className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6 animate-pulse">
        <div className="h-14 border-b border-[#232730] pb-5" />
        <div className="h-24 rounded-lg border border-[#232730] bg-[#111317]" />
        <div className="h-44 rounded-lg border border-[#232730] bg-[#111317]" />
        <div className="h-64 rounded-lg border border-[#232730] bg-[#111317]" />
      </main>
    </div>
  );
}
