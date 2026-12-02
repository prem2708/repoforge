import {
  TaskCandidateBatchSchema,
  TaskCandidateSchema,
  type ArchitectureMap,
  type FeatureOpportunity,
  type Snapshot,
  type TaskCandidate,
} from "@repoforge/shared";
import type { GroqClient } from "../groq-client.js";
import { UNTRUSTED_DATA_DEFENSE, wrapUntrustedData } from "./prompt-safety.js";

function collectTargetedExcerpts(
  snapshot: Snapshot,
  touchedModules: string[]
): Array<{ path: string; excerpt: string }> {
  const lowered = touchedModules.map((m) => m.toLowerCase());
  const matched = snapshot.files.filter((f) =>
    lowered.some((m) => f.path.toLowerCase().includes(m.replace(/^root$/, "")))
  );
  const pool = matched.length > 0 ? matched : snapshot.files;
  return pool.slice(0, 4).map((f) => ({
    path: f.path,
    excerpt: f.excerpt.slice(0, 500),
  }));
}

export async function runTaskGenerationAgent(params: {
  client: GroqClient;
  architecture: ArchitectureMap;
  snapshot: Snapshot;
  opportunities: FeatureOpportunity[];
  commitSha: string;
  rejectionFeedback?: string[];
  existingTitles?: string[];
  batchSize?: number;
}): Promise<TaskCandidate[]> {
  const batchSize = params.batchSize ?? 3;
  const batches: FeatureOpportunity[][] = [];
  for (let i = 0; i < params.opportunities.length; i += batchSize) {
    batches.push(params.opportunities.slice(i, i + batchSize));
  }

  const batchResults = await Promise.all(
    batches.map(async (batch) => {
      const touchedModules = batch.flatMap((o) => o.touchedModules);
      const excerpts = collectTargetedExcerpts(params.snapshot, touchedModules);

      const systemPrompt = [
        "You are the Task Generation Agent for RepoForge AI.",
        "Convert each feature opportunity into an implementation-ready engineering feature task grounded in the real codebase.",
        "Every task MUST:",
        '- Have category strictly equal to "New Feature".',
        "- Reference real modules, files, and models present in the ArchitectureMap.",
        "- Include measurable, testable acceptance criteria.",
        `- Include validationRequirements referencing baseline commit ${params.commitSha}, new tests passing, baseline tests still passing, and no unrelated breakage.`,
        "- NEVER propose a bug fix, refactor, dependency bump, or documentation-only task.",
        UNTRUSTED_DATA_DEFENSE,
      ].join("\n");

      const userPrompt = [
        `Generate exactly ${batch.length} distinct feature tasks corresponding to these opportunities.`,
        params.existingTitles?.length
          ? `Avoid duplicating or overlapping with already selected tasks: ${params.existingTitles.join("; ")}`
          : "",
        params.rejectionFeedback?.length
          ? `Previous candidates were rejected for these reasons (fix these issues): ${params.rejectionFeedback.join(" | ")}`
          : "",
        "Return JSON matching:",
        JSON.stringify({
          tasks: [
            {
              title: "string",
              category: "New Feature",
              description: "string",
              expectedBehavior: ["string"],
              acceptanceCriteria: ["string"],
              repositoryContext: {
                modules: ["string"],
                files: ["string"],
                models: ["string"],
              },
              implementationHints: ["string"],
              dependencies: {
                tasks: [],
                libraries: ["string"],
              },
              validationRequirements: [
                `New automated tests pass for this feature`,
                `Baseline tests at commit ${params.commitSha} continue to pass`,
                `No unrelated regressions in unaffected modules`,
              ],
            },
          ],
        }),
        "",
        wrapUntrustedData("opportunities", batch),
        wrapUntrustedData("available_modules_and_files", {
          modules: params.architecture.modules.map((m) => ({
            name: m.name,
            files: m.files.slice(0, 15),
          })),
          models: params.architecture.models.map((m) => m.name),
        }),
        wrapUntrustedData("code_excerpts", excerpts),
      ]
        .filter(Boolean)
        .join("\n");

      const parsed = await params.client.completeStructured({
        tier: "large",
        schema: TaskCandidateBatchSchema,
        systemPrompt,
        userPrompt,
        temperature: 0.7,
        maxTokens: 2000,
      });

      return parsed.tasks;
    })
  );

  return batchResults.flat();
}

export async function regenerateSingleTaskCandidate(params: {
  client: GroqClient;
  architecture: ArchitectureMap;
  snapshot: Snapshot;
  commitSha: string;
  otherTasks: Array<{ title: string; modules: string[]; description: string }>;
  reason?: string;
}): Promise<TaskCandidate> {
  const excerpts = params.snapshot.files.slice(0, 8).map((f) => ({
    path: f.path,
    excerpt: f.excerpt.slice(0, 1200),
  }));

  const systemPrompt = [
    "You are the Task Generation Agent for RepoForge AI.",
    "Generate ONE brand-new, implementation-ready feature task that does NOT overlap in modules, logic, or user-visible behavior with the existing tasks.",
    'category MUST be "New Feature". Never generate a bug fix or refactor.',
    UNTRUSTED_DATA_DEFENSE,
  ].join("\n");

  const userPrompt = [
    params.reason ? `User regeneration guidance: ${params.reason}` : "",
    "Existing tasks that MUST NOT be duplicated or overlapped:",
    JSON.stringify(params.otherTasks, null, 2),
    "",
    "Return JSON for a single TaskCandidate object.",
    wrapUntrustedData("architecture_map", {
      overview: params.architecture.narrative.overview,
      modules: params.architecture.modules.map((m) => ({
        name: m.name,
        files: m.files.slice(0, 12),
      })),
      models: params.architecture.models.map((m) => m.name),
      commitSha: params.commitSha,
    }),
    wrapUntrustedData("code_excerpts", excerpts),
  ]
    .filter(Boolean)
    .join("\n");

  return params.client.completeStructured({
    tier: "large",
    schema: TaskCandidateSchema,
    systemPrompt,
    userPrompt,
    temperature: 0.7,
    maxTokens: 2500,
  });
}
