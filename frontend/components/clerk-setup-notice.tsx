import Link from "next/link";
import { KeyRound } from "lucide-react";

export function ClerkSetupNotice() {
  return (
    <div className="w-full max-w-md overflow-hidden rounded-lg border border-[#232730] bg-[#111317] text-[#F3F1EC] shadow-xl">
      <div className="flex items-center gap-2.5 border-b border-[#232730] bg-[#15181E] px-5 py-3.5 text-[#F59E0B]">
        <KeyRound className="h-4 w-4" />
        <h1 className="font-display text-sm font-semibold text-[#F3F1EC]">
          Clerk Authentication Not Configured
        </h1>
      </div>
      <div className="p-5">
        <p className="text-sm text-[#9AA0AD]">
          To sign in with GitHub or Google, add your Clerk keys to{" "}
          <code className="rounded border border-[#232730] bg-[#0B0C0E] px-1.5 py-0.5 font-mono text-xs text-[#FB923C]">
            frontend/.env.local
          </code>{" "}
          and restart the dev server:
        </p>
        <pre className="mt-3 overflow-x-auto rounded-md border border-[#232730] bg-[#0B0C0E] p-3 font-mono text-xs text-[#D1D5DB]">
{`NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_test_...
CLERK_SECRET_KEY=sk_test_...
NEXT_PUBLIC_CLERK_SIGN_IN_URL=/sign-in
NEXT_PUBLIC_CLERK_SIGN_UP_URL=/sign-up`}
        </pre>
        <div className="mt-4 flex items-center justify-between font-mono text-xs text-[#6B7280]">
          <span>Enable GitHub & Google in Clerk.</span>
          <Link href="/" className="text-[#FB923C] hover:text-[#FDBA74]">
            Back home →
          </Link>
        </div>
      </div>
    </div>
  );
}
