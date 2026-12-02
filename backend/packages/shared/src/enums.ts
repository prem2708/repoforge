export const RUN_STATUSES = [
  "QUEUED",
  "RUNNING",
  "BASELINE_FAILED",
  "RATE_LIMITED",
  "FAILED",
  "COMPLETED",
] as const;

export type RunStatus = (typeof RUN_STATUSES)[number];

export const STAGE_NAMES = [
  "INGESTION",
  "CODEBASE_INTELLIGENCE",
  "BASELINE_VERIFICATION",
  "FEATURE_DISCOVERY",
  "TASK_GENERATION",
  "DIVERSITY_VALIDATION",
  "PACKAGING",
] as const;

export type StageName = (typeof STAGE_NAMES)[number];

export const STAGE_STATUSES = [
  "PENDING",
  "RUNNING",
  "SUCCEEDED",
  "FAILED",
  "SKIPPED",
] as const;

export type StageStatus = (typeof STAGE_STATUSES)[number];

export const ERROR_CODES = [
  "BASELINE_FAILED",
  "RATE_LIMITED",
  "INVALID_LLM_OUTPUT",
  "REPO_TOO_LARGE",
  "UNSUPPORTED_STACK",
  "INTERNAL",
  "QUOTA_EXCEEDED",
  "ACTIVE_RUN_EXISTS",
  "VALIDATION_ERROR",
  "UNAUTHORIZED",
  "FORBIDDEN",
  "NOT_FOUND",
] as const;

export type ErrorCode = (typeof ERROR_CODES)[number];

export const ERROR_MESSAGES: Record<ErrorCode, string> = {
  BASELINE_FAILED:
    "Baseline tests failed on the target commit. Fix the repository tests or enable baseline override to proceed with a warning.",
  RATE_LIMITED:
    "LLM provider rate limit reached. The run is waiting to automatically retry.",
  INVALID_LLM_OUTPUT:
    "The AI pipeline produced malformed output that could not be repaired within the retry budget.",
  REPO_TOO_LARGE:
    "The repository exceeds the maximum allowed size or file count for free-tier analysis.",
  UNSUPPORTED_STACK:
    "The repository stack or test setup is not supported in v1.",
  INTERNAL: "An unexpected internal error occurred while processing this run.",
  QUOTA_EXCEEDED:
    "Daily run quota reached. Please wait until tomorrow (UTC) to start another run.",
  ACTIVE_RUN_EXISTS:
    "You already have a run queued or in progress. Wait for it to finish before starting a new one.",
  VALIDATION_ERROR: "One or more request parameters failed validation.",
  UNAUTHORIZED: "Authentication is required to access this resource.",
  FORBIDDEN: "You do not have permission to access this resource.",
  NOT_FOUND: "The requested resource was not found.",
};

export interface ApiErrorShape {
  error: {
    code: ErrorCode;
    message: string;
    details?: unknown;
  };
}

export function createApiError(
  code: ErrorCode,
  message?: string,
  details?: unknown
): ApiErrorShape {
  return {
    error: {
      code,
      message: message ?? ERROR_MESSAGES[code],
      ...(details !== undefined ? { details } : {}),
    },
  };
}

export const STAGE_LABELS: Record<StageName, string> = {
  INGESTION: "Repository Ingestion",
  CODEBASE_INTELLIGENCE: "Codebase Intelligence",
  BASELINE_VERIFICATION: "Baseline Verification",
  FEATURE_DISCOVERY: "Feature Opportunity Discovery",
  TASK_GENERATION: "Task Generation",
  DIVERSITY_VALIDATION: "Diversity & Scope Validation",
  PACKAGING: "QA, Packaging & Export",
};
