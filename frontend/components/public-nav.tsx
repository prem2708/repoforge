"use client";

import { useState } from "react";
import Link from "next/link";
import { Show, UserButton } from "@clerk/nextjs";
import { AnimatePresence, motion } from "motion/react";
import { ArrowUpRight, Menu, X } from "lucide-react";
import { BrandMark } from "./brand-mark";

const pubKey = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY;
const hasClerk = Boolean(
  pubKey && pubKey !== "pk_test_..." && pubKey.startsWith("pk_")
);

export function PublicNav({ active }: { active?: "home" | "about" | "docs" }) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems = [
    { key: "home", href: "/", label: "Overview" },
    { key: "docs", href: "/docs", label: "Architecture & Docs" },
    { key: "about", href: "/about", label: "Why RepoForge" },
  ] as const;

  return (
    <header className="glass-nav sticky top-0 z-30">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <div className="flex items-center gap-8">
          <Link
            href="/"
            className="group flex items-center gap-2.5 text-base font-semibold tracking-tight text-[#F3F1EC]"
          >
            <BrandMark className="h-7 w-7 transition-transform duration-300 group-hover:rotate-[-4deg] group-hover:scale-105" />
            <span className="font-display transition-colors group-hover:text-white">
              RepoForge
            </span>
            <span className="glass-pill hidden rounded px-1.5 py-0.5 font-mono text-[10px] font-medium uppercase tracking-wider text-[#F97316] sm:inline-block">
              v1.0
            </span>
          </Link>

          <nav aria-label="Public navigation" className="hidden items-center gap-1 sm:flex">
            {navItems.map((item) => {
              const isActive = active === item.key;
              return (
                <Link
                  key={item.key}
                  href={item.href}
                  className={`relative rounded-md px-3 py-1.5 text-sm transition ${
                    isActive
                      ? "font-medium text-[#F3F1EC]"
                      : "text-[#9AA0AD] hover:bg-white/[0.04] hover:text-[#F3F1EC]"
                  }`}
                >
                  {item.label}
                  {isActive && (
                    <motion.span
                      layoutId="public-nav-underline"
                      transition={{ type: "spring", stiffness: 420, damping: 32 }}
                      className="absolute inset-x-3 -bottom-[21px] h-[2px] bg-[#F97316]"
                    />
                  )}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="flex items-center gap-3">
          {hasClerk ? (
            <>
              <Show when="signed-out">
                <Link
                  href="/sign-in"
                  className="hidden rounded-md px-3 py-1.5 text-sm font-medium text-[#A1A6B3] transition hover:bg-white/[0.05] hover:text-[#F3F1EC] sm:inline-block"
                >
                  Sign In
                </Link>
                <Link
                  href="/dashboard"
                  className="btn-forge group inline-flex items-center gap-1.5 rounded-md px-3.5 py-2 text-sm font-semibold"
                >
                  Open Workbench
                  <ArrowUpRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                </Link>
              </Show>
              <Show when="signed-in">
                <Link
                  href="/dashboard"
                  className="btn-forge group inline-flex items-center gap-1.5 rounded-md px-3.5 py-2 text-sm font-semibold"
                >
                  Dashboard
                  <ArrowUpRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                </Link>
                <UserButton />
              </Show>
            </>
          ) : (
            <>
              <Link
                href="/sign-in"
                className="hidden rounded-md px-3 py-1.5 text-sm font-medium text-[#A1A6B3] transition hover:bg-white/[0.05] hover:text-[#F3F1EC] sm:inline-block"
              >
                Sign In
              </Link>
              <Link
                href="/dashboard"
                className="btn-forge group inline-flex items-center gap-1.5 rounded-md px-3.5 py-2 text-sm font-semibold"
              >
                Dashboard
                <ArrowUpRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </Link>
            </>
          )}

          <button
            type="button"
            aria-label="Toggle navigation menu"
            onClick={() => setMobileOpen((v) => !v)}
            className="glass-pill inline-flex items-center justify-center rounded-md p-2 text-[#A1A6B3] hover:text-[#F3F1EC] sm:hidden"
          >
            {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.2, ease: "easeOut" }}
            className="overflow-hidden border-t border-white/10 bg-[#0E1014]/95 px-4 py-3 backdrop-blur-xl sm:hidden"
          >
            <nav className="flex flex-col gap-1">
              {navItems.map((item) => (
                <Link
                  key={item.key}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className="rounded-md px-3 py-2 text-sm font-medium text-[#D1D5DB] transition hover:bg-white/5 hover:text-[#F3F1EC]"
                >
                  {item.label}
                </Link>
              ))}
              <Link
                href="/sign-in"
                onClick={() => setMobileOpen(false)}
                className="rounded-md px-3 py-2 text-sm font-medium text-[#F97316] transition hover:bg-white/5"
              >
                Sign In
              </Link>
            </nav>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
