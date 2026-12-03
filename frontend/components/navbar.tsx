"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { UserButton } from "@clerk/nextjs";
import { AnimatePresence, motion } from "motion/react";
import {
  BookOpen,
  History,
  Home,
  LayoutDashboard,
  Menu,
  Settings,
  X,
} from "lucide-react";
import { BrandMark } from "./brand-mark";

const pubKey = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY;
const hasClerk = Boolean(
  pubKey && pubKey !== "pk_test_..." && pubKey.startsWith("pk_")
);

export function Navbar() {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  const primaryLinks = [
    {
      href: "/dashboard",
      label: "Dashboard",
      active: pathname === "/dashboard",
      icon: LayoutDashboard,
      accentIcon: true,
    },
    {
      href: "/runs",
      label: "Run History",
      active: pathname.startsWith("/runs"),
      icon: History,
      accentIcon: false,
    },
    {
      href: "/settings",
      label: "Settings",
      active: pathname === "/settings",
      icon: Settings,
      accentIcon: false,
    },
  ];

  const secondaryLinks = [
    { href: "/docs", label: "Docs", active: pathname === "/docs", icon: BookOpen },
    { href: "/", label: "Overview", active: pathname === "/", icon: Home },
  ];

  return (
    <header className="glass-nav sticky top-0 z-30">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:px-6">
        <div className="flex items-center gap-6">
          <Link
            href="/dashboard"
            className="group flex items-center gap-2 text-sm font-semibold tracking-tight text-[#F3F1EC]"
          >
            <BrandMark className="h-6 w-6 transition-transform duration-300 group-hover:rotate-[-4deg] group-hover:scale-105" />
            <span className="font-display">RepoForge</span>
            <span className="hidden font-mono text-[10px] uppercase tracking-widest text-[#6B7280] transition-colors group-hover:text-[#F97316] md:inline">
              / workbench
            </span>
          </Link>

          <nav aria-label="Primary" className="hidden items-center gap-1 sm:flex">
            {primaryLinks.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`group relative flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-sm transition ${
                    item.active
                      ? "font-medium text-[#F3F1EC]"
                      : "text-[#9AA0AD] hover:bg-white/[0.04] hover:text-[#F3F1EC]"
                  }`}
                >
                  {item.active && (
                    <motion.span
                      layoutId="app-nav-pill"
                      transition={{ type: "spring", stiffness: 420, damping: 32 }}
                      className="glass-pill absolute inset-0 -z-10 rounded-md"
                    />
                  )}
                  <Icon
                    className={`h-3.5 w-3.5 transition-transform duration-200 group-hover:scale-110 ${
                      item.accentIcon ? "text-[#F97316]" : ""
                    }`}
                  />
                  {item.label}
                </Link>
              );
            })}
            <span className="mx-1.5 h-4 w-px bg-white/10" aria-hidden="true" />
            {secondaryLinks.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`group relative flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-sm transition ${
                    item.active
                      ? "font-medium text-[#F3F1EC]"
                      : "text-[#9AA0AD] hover:bg-white/[0.04] hover:text-[#F3F1EC]"
                  }`}
                >
                  {item.active && (
                    <motion.span
                      layoutId="app-nav-pill"
                      transition={{ type: "spring", stiffness: 420, damping: 32 }}
                      className="glass-pill absolute inset-0 -z-10 rounded-md"
                    />
                  )}
                  <Icon className="h-3.5 w-3.5 transition-transform duration-200 group-hover:scale-110" />
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="flex items-center gap-3">
          {hasClerk ? (
            <UserButton />
          ) : (
            <span className="glass-pill rounded px-2.5 py-1 font-mono text-[11px] text-[#9AA0AD]">
              Auth Unconfigured
            </span>
          )}

          <button
            type="button"
            aria-label="Toggle workspace menu"
            onClick={() => setMobileOpen((v) => !v)}
            className="glass-pill inline-flex items-center justify-center rounded-md p-1.5 text-[#A1A6B3] hover:text-[#F3F1EC] sm:hidden"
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
              {[...primaryLinks, ...secondaryLinks].map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    className="flex items-center gap-2 rounded-md px-3 py-2 text-sm text-[#D1D5DB] hover:bg-white/5 hover:text-[#F3F1EC]"
                  >
                    <Icon className="h-4 w-4 text-[#F97316]" />
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
