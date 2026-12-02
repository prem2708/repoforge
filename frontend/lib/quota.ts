import { prisma } from "./prisma";
import type { ErrorCode } from "@repoforge/shared";

export interface QuotaStatus {
  userUsedToday: number;
  userDailyLimit: number;
  globalUsedToday: number;
  globalDailyLimit: number;
  hasActiveRun: boolean;
}

export function getQuotaLimits() {
  return {
    userDailyLimit: Number(process.env.USER_DAILY_RUN_LIMIT ?? "3"),
    globalDailyLimit: Number(process.env.GLOBAL_DAILY_RUN_LIMIT ?? "50"),
  };
}

export function getUtcDayDate(now = new Date()): Date {
  return new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())
  );
}

export async function getQuotaStatus(userId: string): Promise<QuotaStatus> {
  const { userDailyLimit, globalDailyLimit } = getQuotaLimits();
  const day = getUtcDayDate();

  const [userUsage, globalAggregate, activeCount] = await Promise.all([
    prisma.dailyUsage.findUnique({
      where: { userId_day: { userId, day } },
    }),
    prisma.dailyUsage.aggregate({
      where: { day },
      _sum: { runs: true },
    }),
    prisma.run.count({
      where: {
        userId,
        status: { in: ["QUEUED", "RUNNING", "RATE_LIMITED"] },
      },
    }),
  ]);

  return {
    userUsedToday: userUsage?.runs ?? 0,
    userDailyLimit,
    globalUsedToday: globalAggregate._sum.runs ?? 0,
    globalDailyLimit,
    hasActiveRun: activeCount > 0,
  };
}

export async function reserveRunQuota(userId: string): Promise<
  | { allowed: true }
  | { allowed: false; code: ErrorCode; message: string }
> {
  const { userDailyLimit, globalDailyLimit } = getQuotaLimits();
  const day = getUtcDayDate();

  return prisma.$transaction(async (tx) => {
    const activeCount = await tx.run.count({
      where: {
        userId,
        status: { in: ["QUEUED", "RUNNING", "RATE_LIMITED"] },
      },
    });
    if (activeCount > 0) {
      return {
        allowed: false,
        code: "ACTIVE_RUN_EXISTS",
        message:
          "You already have an active run in progress. Please wait for it to finish.",
      };
    }

    const userUsage = await tx.dailyUsage.findUnique({
      where: { userId_day: { userId, day } },
    });
    if ((userUsage?.runs ?? 0) >= userDailyLimit) {
      return {
        allowed: false,
        code: "QUOTA_EXCEEDED",
        message: `You have reached your daily limit of ${userDailyLimit} runs.`,
      };
    }

    const globalAggregate = await tx.dailyUsage.aggregate({
      where: { day },
      _sum: { runs: true },
    });
    if ((globalAggregate._sum.runs ?? 0) >= globalDailyLimit) {
      return {
        allowed: false,
        code: "QUOTA_EXCEEDED",
        message:
          "Global daily free-tier capacity has been reached. Please try again tomorrow (UTC).",
      };
    }

    await tx.dailyUsage.upsert({
      where: { userId_day: { userId, day } },
      create: { userId, day, runs: 1 },
      update: { runs: { increment: 1 } },
    });

    return { allowed: true };
  });
}
