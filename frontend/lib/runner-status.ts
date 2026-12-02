export interface LiveRunnerActivity {
  source: "github" | "local";
  status: string;
  conclusion: string | null;
  htmlUrl: string | null;
  jobName: string | null;
  stepName: string | null;
  updatedAt: string;
}

function isPlaceholder(val?: string): boolean {
  if (!val) return true;
  const t = val.trim();
  return t === "" || t.includes("...") || t.startsWith("your-org/") || t.startsWith("replace-with-");
}

function buildGitHubHeaders(): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: "application/vnd.github+json",
    "User-Agent": "RepoForge-AI",
  };
  const tok = process.env.GITHUB_DISPATCH_TOKEN;
  if (!isPlaceholder(tok)) {
    headers.Authorization = `Bearer ${tok}`;
  }
  return headers;
}

export async function fetchLiveRunnerActivity(
  runCreatedAt: Date
): Promise<LiveRunnerActivity | null> {
  const workerConfigured =
    !isPlaceholder(process.env.BACKEND_WORKER_URL) &&
    !isPlaceholder(process.env.BACKEND_WORKER_SECRET);
  const ghConfigured = !isPlaceholder(process.env.GITHUB_DISPATCH_TOKEN);

  if (!workerConfigured && !ghConfigured && process.env.NODE_ENV !== "production") {
    return {
      source: "local",
      status: "in_progress",
      conclusion: null,
      htmlUrl: null,
      jobName: "Local Backend Runner",
      stepName: "Executing sandbox & pipeline locally",
      updatedAt: new Date().toISOString(),
    };
  }

  const runnerRepo = process.env.RUNNER_REPO || "prem2708/repoforge";
  const headers = buildGitHubHeaders();

  try {
    const res = await fetch(
      `https://api.github.com/repos/${runnerRepo}/actions/runs?event=workflow_dispatch&per_page=8`,
      { headers, signal: AbortSignal.timeout(2500), cache: "no-store" }
    );
    if (!res.ok) return null;

    const json = (await res.json()) as {
      workflow_runs?: Array<{
        id: number;
        status: string;
        conclusion: string | null;
        html_url: string;
        created_at: string;
        updated_at: string;
      }>;
    };

    const targetMs = runCreatedAt.getTime();
    const matched = (json.workflow_runs ?? [])
      .map((wr) => ({
        wr,
        diff: new Date(wr.created_at).getTime() - targetMs,
      }))
      .filter((x) => x.diff >= -15_000 && x.diff <= 300_000)
      .sort((a, b) => Math.abs(a.diff) - Math.abs(b.diff))[0]?.wr;

    if (!matched) return null;

    let jobName: string | null = null;
    let stepName: string | null = null;

    try {
      const jobsRes = await fetch(
        `https://api.github.com/repos/${runnerRepo}/actions/runs/${matched.id}/jobs`,
        { headers, signal: AbortSignal.timeout(2000), cache: "no-store" }
      );
      if (jobsRes.ok) {
        const jobsJson = (await jobsRes.json()) as {
          jobs?: Array<{
            name: string;
            status: string;
            conclusion: string | null;
            steps?: Array<{ name: string; status: string; conclusion: string | null }>;
          }>;
        };
        const jobs = jobsJson.jobs ?? [];
        const activeJob =
          jobs.find((j) => j.status === "in_progress") ??
          jobs.find((j) => j.conclusion === "failure") ??
          jobs[jobs.length - 1];
        if (activeJob) {
          jobName = activeJob.name;
          const activeStep =
            activeJob.steps?.find((s) => s.status === "in_progress") ??
            activeJob.steps?.find((s) => s.conclusion === "failure") ??
            activeJob.steps?.[activeJob.steps.length - 1];
          stepName = activeStep?.name ?? null;
        }
      }
    } catch {
      // Non-fatal step detail lookup
    }

    return {
      source: "github",
      status: matched.status,
      conclusion: matched.conclusion,
      htmlUrl: matched.html_url,
      jobName,
      stepName,
      updatedAt: matched.updated_at,
    };
  } catch {
    return null;
  }
}

export async function getRunnerReadinessSummary(): Promise<{
  ready: boolean;
  mode: "cloudflare" | "github" | "local" | "unconfigured";
  label: string;
}> {
  const workerConfigured =
    !isPlaceholder(process.env.BACKEND_WORKER_URL) &&
    !isPlaceholder(process.env.BACKEND_WORKER_SECRET);
  const ghConfigured = !isPlaceholder(process.env.GITHUB_DISPATCH_TOKEN);

  if (workerConfigured) {
    return {
      ready: true,
      mode: "cloudflare",
      label: "Cloudflare Worker + GitHub Actions Connected",
    };
  }
  if (ghConfigured) {
    return {
      ready: true,
      mode: "github",
      label: `GitHub Actions Runner Active (${process.env.RUNNER_REPO || "prem2708/repoforge"})`,
    };
  }
  if (process.env.NODE_ENV !== "production") {
    return {
      ready: true,
      mode: "local",
      label: "Local Runner Ready (Development Mode)",
    };
  }
  return {
    ready: false,
    mode: "unconfigured",
    label: "Runner Dispatch Not Configured",
  };
}
