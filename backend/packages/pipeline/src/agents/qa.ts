import {
  QATaskReviewBatchSchema,
  type ArchitectureMap,
  type SandboxReport,
  type TaskCandidate,
  type TaskOutput,
} from "@repoforge/shared";
import type { GroqClient } from "../groq-client.js";
import { UNTRUSTED_DATA_DEFENSE, wrapUntrustedData } from "./prompt-safety.js";

export function verifyTaskGrounding(
  candidate: TaskCandidate,
  architecture: ArchitectureMap
): { missingModules: string[]; missingFiles: string[] } {
  const knownModules = new Set(
    architecture.modules.map((m) => m.name.toLowerCase())
  );
  const knownFiles = new Set(
    architecture.modules.flatMap((m) => m.files).map((f) => f.toLowerCase())
  );

  const missingModules = candidate.repositoryContext.modules.filter(
    (m) => !knownModules.has(m.toLowerCase())
  );
  const missingFiles = candidate.repositoryContext.files.filter(
    (f) => !knownFiles.has(f.toLowerCase())
  );

  return { missingModules, missingFiles };
}

export async function runQualityAssuranceAgent(params: {
  client: GroqClient;
  architecture: ArchitectureMap;
  sandboxReport: SandboxReport;
  commitSha: string;
  overrideBaseline: boolean;
  selected: Array<{
    candidate: TaskCandidate;
    embedding: number[];
    diversityScore: number;
  }>;
}): Promise<{
  tasks: TaskOutput[];
  embeddings: number[][];
}> {
  if (params.selected.length === 0) {
    return { tasks: [], embeddings: [] };
  }

  const groundings = params.selected.map((item) =>
    verifyTaskGrounding(item.candidate, params.architecture)
  );

  const systemPrompt = [
    "You are the Quality Assurance Agent for RepoForge AI.",
    "Review each candidate feature task for feasibility against the architecture map, measurable acceptance criteria, and validation rigor.",
    UNTRUSTED_DATA_DEFENSE,
  ].join("\n");

  const userPrompt = [
    "Return JSON: { reviews: [{ taskIndex: number, passed: boolean, qualityScore: number (0..1), issues: string[], requiredFixes: string[] }] }",
    wrapUntrustedData("qa_review_batch", {
      baselineCommitSha: params.commitSha,
      baselinePassed: params.sandboxReport.passed,
      availableModules: params.architecture.modules.map((m) => m.name),
      tasks: params.selected.map((item, idx) => ({
        taskIndex: idx,
        title: item.candidate.title,
        description: item.candidate.description.slice(0, 240),
        acceptanceCriteria: item.candidate.acceptanceCriteria.slice(0, 4),
        modules: item.candidate.repositoryContext.modules,
        files: item.candidate.repositoryContext.files,
        groundingCheck: groundings[idx],
      })),
    }),
  ].join("\n");

  const batchReview = await params.client.completeStructured({
    tier: "large",
    schema: QATaskReviewBatchSchema,
    systemPrompt,
    userPrompt,
    temperature: 0.2,
    maxTokens: 1600,
  });

  const reviewMap = new Map(batchReview.reviews.map((r) => [r.taskIndex, r]));

  const finalTasks: TaskOutput[] = [];
  const embeddings: number[][] = [];

  for (let i = 0; i < params.selected.length; i++) {
    const item = params.selected[i];
    const ordinal = i + 1;
    const grounding = groundings[i];
    const qaReview = reviewMap.get(i) ?? {
      taskIndex: i,
      passed: true,
      qualityScore: 0.85,
      issues: [],
      requiredFixes: [],
    };

    const validationNotes = [...qaReview.issues, ...qaReview.requiredFixes];
    if (grounding.missingModules.length > 0) {
      validationNotes.push(
        `Referenced module(s) not directly listed in map: ${grounding.missingModules.join(", ")}`
      );
    }

    const baselineReq = `Baseline tests verified at commit ${params.commitSha} must continue to pass without regressions.`;
    const validationRequirements = item.candidate.validationRequirements.some((r) =>
      r.includes(params.commitSha)
    )
      ? item.candidate.validationRequirements
      : [...item.candidate.validationRequirements, baselineReq];

    finalTasks.push({
      ...item.candidate,
      id: `TASK-${String(ordinal).padStart(3, "0")}`,
      ordinal,
      category: "New Feature",
      validationRequirements,
      baselineCommitSha: params.commitSha,
      baselineWarning: !params.sandboxReport.passed && params.overrideBaseline,
      qualityScore: Number(
        Math.max(0, Math.min(1, qaReview.qualityScore)).toFixed(3)
      ),
      diversityScore: item.diversityScore,
      validationNotes,
    });
    embeddings.push(item.embedding);
  }

  return { tasks: finalTasks, embeddings };
}
