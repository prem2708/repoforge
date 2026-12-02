import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

function createPrismaClient(): PrismaClient {
  const client = new PrismaClient({
    log: [{ emit: "event", level: "error" }],
  });

  client.$on("error", (event) => {
    // Neon free-tier autosuspend closes idle pooled sockets; Prisma auto-reconnects on query.
    if (event.message.includes("kind: Closed")) {
      return;
    }
    console.error("prisma:error", event.message);
  });

  return client;
}

export const prisma = globalForPrisma.prisma ?? createPrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
