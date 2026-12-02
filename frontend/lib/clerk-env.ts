export function isClerkConfigured(): boolean {
  const pub = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY;
  return Boolean(pub && pub !== "pk_test_..." && pub.startsWith("pk_"));
}

export function isClerkServerConfigured(): boolean {
  const secret = process.env.CLERK_SECRET_KEY;
  return Boolean(
    isClerkConfigured() && secret && secret !== "sk_test_..." && secret.startsWith("sk_")
  );
}
