import type { Metadata } from "next";
import { Suspense } from "react";
import { ClerkProvider } from "@clerk/nextjs";
import { JetBrains_Mono, Poppins } from "next/font/google";
import { MotionProvider } from "@/components/motion-provider";
import { NavigationProgress } from "@/components/navigation-progress";
import { isClerkConfigured } from "@/lib/clerk-env";
import "./globals.css";

const poppins = Poppins({
  subsets: ["latin"],
  variable: "--font-poppins",
  weight: ["400", "500", "600", "700"],
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains",
  weight: ["400", "500", "600", "700"],
});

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
    <html
      lang="en"
      className={`dark ${poppins.variable} ${jetbrainsMono.variable}`}
      suppressHydrationWarning
    >
      <body
        suppressHydrationWarning
        className="min-h-screen bg-[#0B0C0E] font-sans text-[#F3F1EC] antialiased selection:bg-[#F97316]/30 selection:text-white"
      >
        <MotionProvider>
          <Suspense fallback={null}>
            <NavigationProgress />
          </Suspense>
          {children}
        </MotionProvider>
      </body>
    </html>
  );

  if (!isClerkConfigured() || !publishableKey) {
    return content;
  }

  return <ClerkProvider publishableKey={publishableKey}>{content}</ClerkProvider>;
}
