import Link from "next/link";
import { Cpu } from "lucide-react";

export function PublicFooter() {
  return (
    <footer className="border-t border-zinc-800/80 bg-zinc-950 py-10">
      <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-6 px-4 sm:flex-row sm:items-center sm:px-6">
        <div className="flex items-center gap-2 text-sm font-medium text-zinc-300">
          <Cpu className="h-4 w-4 text-indigo-400" />
          <span>RepoForge AI — Codebase-Grounded Feature Task Factory</span>
        </div>
        <div className="flex flex-wrap items-center gap-5 text-xs text-zinc-400">
          <Link href="/" className="hover:text-zinc-200">
            Home
          </Link>
          <Link href="/docs" className="hover:text-zinc-200">
            How It Works
          </Link>
          <Link href="/about" className="hover:text-zinc-200">
            About
          </Link>
          <Link href="/dashboard" className="hover:text-zinc-200">
            Dashboard
          </Link>
          <Link href="/runs" className="hover:text-zinc-200">
            Run History
          </Link>
        </div>
      </div>
    </footer>
  );
}
