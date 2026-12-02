import type { Metadata } from "next";
import { Suspense } from "react";
import { ClerkProvider } from "@clerk/nextjs";
import { NavigationProgress } from "@/components/navigation-progress";
import { isClerkConfigured } from "@/lib/clerk-env";
import "./globals.css";

export const metadata: Metadata = {
  title: "RepoForge AI — Codebase-Grounded Feature Task Factory",
  description:
    "Analyze GitHub repositories at verified commits and generate five diverse, implementation-ready feature tasks.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const publishableKey = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY;

  const content = (
    <html lang="en" className="dark" suppressHydrationWarning>
      <body
        suppressHydrationWarning
        className="min-h-screen bg-zinc-950 text-zinc-50 antialiased selection:bg-indigo-500/30"
      >
        <Suspense fallback={null}>
          <NavigationProgress />
        </Suspense>
        {children}
      </body>
    </html>
  );

  if (!isClerkConfigured() || !publishableKey) {
    return content;
  }

  return <ClerkProvider publishableKey={publishableKey}>{content}</ClerkProvider>;
}
