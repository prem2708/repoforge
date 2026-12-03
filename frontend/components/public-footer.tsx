import Link from "next/link";
import { BrandMark } from "./brand-mark";

const FOOTER_LINKS = [
  { href: "/", label: "Overview" },
  { href: "/docs", label: "Docs" },
  { href: "/about", label: "About" },
  { href: "/dashboard", label: "Workbench", highlight: true },
  { href: "/runs", label: "Runs" },
];

export function PublicFooter() {
  return (
    <footer className="border-t border-white/10 bg-[#0B0C0E] py-10">
      <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-6 px-4 sm:flex-row sm:items-center sm:px-6">
        <Link href="/" className="group flex items-center gap-3">
          <BrandMark className="h-6 w-6 transition-transform duration-300 group-hover:rotate-[-4deg] group-hover:scale-105" />
          <div>
            <div className="font-display text-sm font-semibold text-[#F3F1EC] transition-colors group-hover:text-white">
              RepoForge AI
            </div>
            <div className="font-mono text-[11px] text-[#6B7280]">
              Verified-commit task synthesis · Zero source persistence
            </div>
          </div>
        </Link>
        <div className="flex flex-wrap items-center gap-6 font-mono text-xs text-[#9AA0AD]">
          {FOOTER_LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className={`group relative py-1 transition ${
                link.highlight
                  ? "text-[#FB923C] hover:text-[#FDBA74]"
                  : "hover:text-[#F3F1EC]"
              }`}
            >
              {link.label}
              <span className="absolute inset-x-0 bottom-0 h-px origin-left scale-x-0 bg-[#F97316] transition-transform duration-200 group-hover:scale-x-100" />
            </Link>
          ))}
        </div>
      </div>
    </footer>
  );
}
