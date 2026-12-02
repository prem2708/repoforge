"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { UserButton } from "@clerk/nextjs";
import { Cpu, History, LayoutDashboard, Settings } from "lucide-react";

const pubKey = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY;
const hasClerk = Boolean(
  pubKey && pubKey !== "pk_test_..." && pubKey.startsWith("pk_")
);

export function Navbar() {
  const pathname = usePathname();

  const navClass = (active: boolean) =>
    `flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm transition ${
      active
        ? "bg-zinc-900 font-medium text-white"
        : "text-zinc-400 hover:bg-zinc-900/70 hover:text-white"
    }`;

  return (
    <header className="sticky top-0 z-30 border-b border-zinc-800/80 bg-zinc-950/90 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:px-6">
        <div className="flex items-center gap-6">
          <Link
            href="/dashboard"
            className="flex items-center gap-2 text-sm font-semibold tracking-tight text-zinc-50"
          >
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-500/15 text-indigo-400 ring-1 ring-indigo-500/30">
              <Cpu className="h-4 w-4" />
            </span>
            <span>RepoForge AI</span>
          </Link>

          <nav aria-label="Primary" className="hidden items-center gap-1 sm:flex">
            <Link href="/" className={navClass(pathname === "/")}>
              Home
            </Link>
            <Link
              href="/dashboard"
              className={navClass(pathname === "/dashboard")}
            >
              <LayoutDashboard className="h-4 w-4" />
              Dashboard
            </Link>
            <Link href="/runs" className={navClass(pathname.startsWith("/runs"))}>
              <History className="h-4 w-4" />
              Run History
            </Link>
            <Link href="/docs" className={navClass(pathname === "/docs")}>
              Docs
            </Link>
            <Link href="/about" className={navClass(pathname === "/about")}>
              About
            </Link>
            <Link href="/settings" className={navClass(pathname === "/settings")}>
              <Settings className="h-4 w-4" />
              Settings
            </Link>
          </nav>
        </div>

        <div className="flex items-center gap-3">
          {hasClerk ? (
            <UserButton />
          ) : (
            <span className="rounded-md border border-zinc-800 px-2.5 py-1 text-xs text-zinc-400">
              Auth Unconfigured
            </span>
          )}
        </div>
      </div>
    </header>
  );
}
