export default function SettingsLoading() {
  return (
    <div className="min-h-screen bg-[#0B0C0E]">
      <div className="h-14 border-b border-[#232730] bg-[#0B0C0E]" />
      <main className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6 animate-pulse">
        <div className="space-y-2 border-b border-[#232730] pb-5">
          <div className="h-7 w-44 rounded bg-[#181B20]" />
          <div className="h-4 w-72 rounded bg-[#121417]" />
        </div>
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="h-96 rounded-lg border border-[#232730] bg-[#111317] lg:col-span-8" />
          <div className="h-64 rounded-lg border border-[#232730] bg-[#111317] lg:col-span-4" />
        </div>
      </main>
    </div>
  );
}
