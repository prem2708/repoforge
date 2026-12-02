"use client";

import { useEffect, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";

export function NavigationProgress() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [navigating, setNavigating] = useState(false);

  // Clear bar whenever route finishes changing
  useEffect(() => {
    setNavigating(false);
  }, [pathname, searchParams]);

  // Listen for internal link clicks to trigger immediate feedback
  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
      const target = e.target as HTMLElement | null;
      const anchor = target?.closest("a");
      if (!anchor) return;
      const href = anchor.getAttribute("href");
      if (
        !href ||
        href.startsWith("#") ||
        href.startsWith("http") ||
        anchor.target === "_blank" ||
        href.includes("/api/runs/") // file downloads
      ) {
        return;
      }
      if (href !== pathname) {
        setNavigating(true);
      }
    }

    document.addEventListener("click", handleClick, true);
    return () => document.removeEventListener("click", handleClick, true);
  }, [pathname]);

  if (!navigating) return null;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-x-0 top-0 z-50 h-0.5 overflow-hidden bg-indigo-950/60"
    >
      <div className="animate-nav-bar h-full w-1/2 bg-gradient-to-r from-indigo-500 via-sky-400 to-emerald-400" />
    </div>
  );
}
