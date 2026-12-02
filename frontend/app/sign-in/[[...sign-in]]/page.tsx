import { SignIn } from "@clerk/nextjs";
import { ClerkSetupNotice } from "@/components/clerk-setup-notice";
import { isClerkConfigured } from "@/lib/clerk-env";

export const dynamic = "force-dynamic";

export default function SignInPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-zinc-950 p-4">
      {isClerkConfigured() ? (
        <SignIn fallbackRedirectUrl="/dashboard" />
      ) : (
        <ClerkSetupNotice />
      )}
    </div>
  );
}
