import Link from "next/link";
import { SignIn } from "@clerk/nextjs";
import { BrandMark } from "@/components/brand-mark";
import { ClerkSetupNotice } from "@/components/clerk-setup-notice";
import { isClerkConfigured } from "@/lib/clerk-env";

export const dynamic = "force-dynamic";

export default function SignInPage() {
  return (
    <div className="bg-drafting-grid flex min-h-screen flex-col items-center justify-center bg-[#0B0C0E] p-4">
      <Link
        href="/"
        className="mb-6 flex items-center gap-2.5 text-base font-semibold text-[#F3F1EC]"
      >
        <BrandMark className="h-7 w-7" />
        <span className="font-display">RepoForge</span>
      </Link>
      {isClerkConfigured() ? (
        <SignIn fallbackRedirectUrl="/dashboard" />
      ) : (
        <ClerkSetupNotice />
      )}
    </div>
  );
}
