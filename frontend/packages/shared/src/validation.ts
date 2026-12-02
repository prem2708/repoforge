import { z } from "zod";
import { STAGE_NAMES, STAGE_STATUSES, RUN_STATUSES } from "./enums.js";

export const GITHUB_REPO_URL_REGEX =
  /^https:\/\/github\.com\/([A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?)\/([A-Za-z0-9._-]+?)(?:\.git)?\/?$/;

export const COMMIT_SHA_REGEX = /^[0-9a-fA-F]{7,40}$/;

export const SAFE_BRANCH_REGEX = /^[A-Za-z0-9._/-]{1,120}$/;

/**
 * Strict allowlist of package-manager test commands accepted from user input.
 * Prevents arbitrary shell execution in Job A.
 */
export const ALLOWED_TEST_COMMANDS = [
  "npm test",
  "npm run test",
  "npm run test:ci",
  "npm run test:unit",
  "pnpm test",
  "pnpm run test",
  "yarn test",
  "yarn run test",
  "bun test",
  "npx vitest run",
  "npx jest",
  "pytest",
  "pytest -q",
  "python -m pytest",
  "python3 -m pytest",
  "poetry run pytest",
  "uv run pytest",
] as const;

const ALLOWED_TEST_COMMAND_SET = new Set<string>(ALLOWED_TEST_COMMANDS);

export function normalizeGitHubRepoUrl(rawUrl: string): string | null {
  const trimmed = rawUrl.trim();
  const match = GITHUB_REPO_URL_REGEX.exec(trimmed);
  if (!match) return null;
  const owner = match[1];
  const repo = match[2];
  if (!owner || !repo || repo === "." || repo === "..") return null;
  return `https://github.com/${owner}/${repo}`;
}

export function isValidGitHubRepoUrl(rawUrl: string): boolean {
  return normalizeGitHubRepoUrl(rawUrl) !== null;
}

export function isValidCommitSha(sha: string): boolean {
  return COMMIT_SHA_REGEX.test(sha.trim());
}

export function isAllowedTestCommand(cmd: string): boolean {
  const normalized = cmd.trim().replace(/\s+/g, " ");
  return ALLOWED_TEST_COMMAND_SET.has(normalized);
}

export const CreateRunSchema = z.object({
  repoUrl: z
    .string()
    .trim()
    .min(1, "Repository URL is required")
    .transform((val, ctx) => {
      const normalized = normalizeGitHubRepoUrl(val);
      if (!normalized) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message:
            "Only public GitHub URLs matching https://github.com/{owner}/{repo} are accepted.",
        });
        return z.NEVER;
      }
      return normalized;
    }),
  commitSha: z
    .string()
    .trim()
    .optional()
    .transform((val) => (val === "" ? undefined : val?.toLowerCase()))
    .refine((val) => val === undefined || isValidCommitSha(val), {
      message: "Commit SHA must be 7 to 40 hexadecimal characters.",
    }),
  branch: z
    .string()
    .trim()
    .optional()
    .transform((val) => (val === "" ? undefined : val))
    .refine(
      (val) =>
        val === undefined ||
        (SAFE_BRANCH_REGEX.test(val) && !val.includes("..")),
      {
        message: "Branch name contains invalid characters.",
      }
    ),
  testCommand: z
    .string()
    .trim()
    .optional()
    .transform((val) =>
      val === "" || val === undefined
        ? undefined
        : val.replace(/\s+/g, " ")
    )
    .refine((val) => val === undefined || isAllowedTestCommand(val), {
      message: `Test command must be one of the allowlisted commands: ${ALLOWED_TEST_COMMANDS.join(", ")}`,
    }),
  overrideBaseline: z.boolean().optional().default(false),
});

export type CreateRunInput = z.infer<typeof CreateRunSchema>;

export const RegenerateTaskSchema = z.object({
  reason: z.string().trim().max(500).optional(),
});

export const CallbackPayloadSchema = z.object({
  status: z.enum(RUN_STATUSES).optional(),
  stage: z.enum(STAGE_NAMES).optional(),
  stageStatus: z.enum(STAGE_STATUSES).optional(),
  message: z.string().max(2000).optional(),
  errorMessage: z.string().max(2000).optional(),
  tokenUsageDelta: z.number().int().min(0).optional(),
  commitSha: z.string().regex(COMMIT_SHA_REGEX).optional(),
  branch: z.string().max(120).optional(),
});

export type CallbackPayload = z.infer<typeof CallbackPayloadSchema>;
