import Link from "next/link";
import { KeyRound } from "lucide-react";

export function ClerkSetupNotice() {
  return (
    <div className="w-full max-w-md rounded-xl border border-zinc-800 bg-zinc-900/70 p-6 text-zinc-100 shadow-lg">
      <div className="flex items-center gap-2.5 text-amber-400">
        <KeyRound className="h-5 w-5" />
        <h1 className="text-base font-semibold text-zinc-50">
          Clerk Authentication Not Configured
        </h1>
      </div>
      <p className="mt-3 text-sm text-zinc-300">
        To sign in with GitHub or Google, add your Clerk keys to{" "}
        <code className="rounded bg-zinc-800 px-1.5 py-0.5 text-xs text-indigo-300">
          frontend/.env.local
        </code>{" "}
        and restart the dev server:
      </p>
      <pre className="mt-3 overflow-x-auto rounded-lg border border-zinc-800 bg-zinc-950 p-3 text-xs text-zinc-300">
{`NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_test_...
CLERK_SECRET_KEY=sk_test_...
NEXT_PUBLIC_CLERK_SIGN_IN_URL=/sign-in
NEXT_PUBLIC_CLERK_SIGN_UP_URL=/sign-up`}
      </pre>
      <div className="mt-4 flex items-center justify-between text-xs text-zinc-400">
        <span>Enable GitHub & Google in your Clerk dashboard.</span>
        <Link href="/" className="text-indigo-400 hover:text-indigo-300">
          Back home
        </Link>
      </div>
    </div>
  );
}
