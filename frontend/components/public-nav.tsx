"use client";

import Link from "next/link";
import { Show, UserButton } from "@clerk/nextjs";
import { ArrowRight, Cpu } from "lucide-react";

const pubKey = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY;
const hasClerk = Boolean(
  pubKey && pubKey !== "pk_test_..." && pubKey.startsWith("pk_")
);

export function PublicNav({ active }: { active?: "home" | "about" | "docs" }) {
  const linkClass = (isActive: boolean) =>
    `rounded-md px-3 py-1.5 text-sm transition ${
      isActive
        ? "bg-zinc-900 font-medium text-white"
        : "text-zinc-400 hover:bg-zinc-900/60 hover:text-zinc-100"
    }`;

  return (
    <header className="sticky top-0 z-30 border-b border-zinc-800/80 bg-zinc-950/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <div className="flex items-center gap-6">
          <Link href="/" className="flex items-center gap-2 text-base font-semibold text-white">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-500/15 text-indigo-400 ring-1 ring-indigo-500/30">
              <Cpu className="h-4 w-4" />
            </span>
            <span>RepoForge AI</span>
          </Link>

          <nav aria-label="Public navigation" className="hidden items-center gap-1 sm:flex">
            <Link href="/" className={linkClass(active === "home")}>
              Home
            </Link>
            <Link href="/docs" className={linkClass(active === "docs")}>
              How It Works
            </Link>
            <Link href="/about" className={linkClass(active === "about")}>
              About
            </Link>
          </nav>
        </div>

        <div className="flex items-center gap-3">
          {hasClerk ? (
            <>
              <Show when="signed-out">
                <Link
                  href="/sign-in"
                  className="rounded-lg px-3.5 py-2 text-sm font-medium text-zinc-300 hover:text-white"
                >
                  Sign In
                </Link>
                <Link
                  href="/dashboard"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-indigo-500"
                >
                  Get Started
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </Show>
              <Show when="signed-in">
                <Link
                  href="/dashboard"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-indigo-500"
                >
                  Dashboard
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <UserButton />
              </Show>
            </>
          ) : (
            <>
              <Link
                href="/sign-in"
                className="rounded-lg px-3.5 py-2 text-sm font-medium text-zinc-300 hover:text-white"
              >
                Sign In
              </Link>
              <Link
                href="/dashboard"
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-indigo-500"
              >
                Dashboard
                <ArrowRight className="h-4 w-4" />
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
