import { SignUp } from "@clerk/nextjs";
import { ClerkSetupNotice } from "@/components/clerk-setup-notice";
import { isClerkConfigured } from "@/lib/clerk-env";

export const dynamic = "force-dynamic";

export default function SignUpPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-zinc-950 p-4">
      {isClerkConfigured() ? (
        <SignUp fallbackRedirectUrl="/dashboard" />
      ) : (
        <ClerkSetupNotice />
      )}
    </div>
  );
}
