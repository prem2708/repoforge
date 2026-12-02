import {
  BehaviorOverlapBatchSchema,
  BehaviorOverlapResultSchema,
  ScopeCheckBatchSchema,
  ScopeCheckResultSchema,
  type TaskCandidate,
} from "@repoforge/shared";
import type { GroqClient } from "../groq-client.js";
import {
  checkScopeRuleBased,
  formatTaskForEmbedding,
  selectDiverseTasks,
  type CandidateWithEmbedding,
  type Embedder,
} from "../similarity.js";
import { UNTRUSTED_DATA_DEFENSE, wrapUntrustedData } from "./prompt-safety.js";

export interface DiversityValidationOutput {
  selected: Array<{
    candidate: TaskCandidate;
    embedding: number[];
    diversityScore: number;
  }>;
  rejected: Array<{
    title: string;
    reason: string;
  }>;
}

export async function classifyTaskScope(
  client: GroqClient,
  candidate: TaskCandidate
): Promise<{ valid: boolean; reason: string }> {
  const ruleCheck = checkScopeRuleBased(candidate);
  if (!ruleCheck.isValidFeature) {
    return { valid: false, reason: ruleCheck.reason };
  }

  const systemPrompt = [
    "You are the Scope Validation Classifier for RepoForge AI.",
    "Classify whether a task is a genuine NEW_FEATURE or should be rejected (BUG_FIX, REFACTOR, DEPENDENCY_UPGRADE, DOCS_ONLY, OUT_OF_SCOPE).",
    UNTRUSTED_DATA_DEFENSE,
  ].join("\n");

  const userPrompt = [
    "Return JSON: { isValidFeature: boolean, classification: 'NEW_FEATURE'|'BUG_FIX'|'REFACTOR'|'DEPENDENCY_UPGRADE'|'DOCS_ONLY'|'OUT_OF_SCOPE', reason: string }",
    wrapUntrustedData("task_candidate", {
      title: candidate.title,
      description: candidate.description,
      expectedBehavior: candidate.expectedBehavior,
      acceptanceCriteria: candidate.acceptanceCriteria,
    }),
  ].join("\n");

  const res = await client.completeStructured({
    tier: "small",
    schema: ScopeCheckResultSchema,
    systemPrompt,
    userPrompt,
    temperature: 0.2,
    maxTokens: 1500,
  });

  if (!res.isValidFeature || res.classification !== "NEW_FEATURE") {
    return { valid: false, reason: `${res.classification}: ${res.reason}` };
  }

  return { valid: true, reason: res.reason };
}

export async function classifyTaskScopesBatch(
  client: GroqClient,
  candidates: TaskCandidate[]
): Promise<Array<{ valid: boolean; reason: string }>> {
  const outcomes: Array<{ valid: boolean; reason: string }> = candidates.map(() => ({
    valid: true,
    reason: "Passed rule-based check",
  }));

  const toClassify: Array<{ index: number; candidate: TaskCandidate }> = [];
  for (let i = 0; i < candidates.length; i++) {
    const ruleCheck = checkScopeRuleBased(candidates[i]);
    if (!ruleCheck.isValidFeature) {
      outcomes[i] = { valid: false, reason: ruleCheck.reason };
    } else {
      toClassify.push({ index: i, candidate: candidates[i] });
    }
  }

  if (toClassify.length === 0) return outcomes;

  const systemPrompt = [
    "You are the Scope Validation Classifier for RepoForge AI.",
    "Classify each indexed task candidate as NEW_FEATURE or reject it (BUG_FIX, REFACTOR, DEPENDENCY_UPGRADE, DOCS_ONLY, OUT_OF_SCOPE).",
    UNTRUSTED_DATA_DEFENSE,
  ].join("\n");

  const userPrompt = [
    "Return JSON: { results: [{ index: number, isValidFeature: boolean, classification: 'NEW_FEATURE'|'BUG_FIX'|'REFACTOR'|'DEPENDENCY_UPGRADE'|'DOCS_ONLY'|'OUT_OF_SCOPE', reason: string }] }",
    wrapUntrustedData(
      "task_candidates",
      toClassify.map((item) => ({
        index: item.index,
        title: item.candidate.title,
        description: item.candidate.description.slice(0, 220),
        expectedBehavior: item.candidate.expectedBehavior.slice(0, 2),
      }))
    ),
  ].join("\n");

  const batchRes = await client.completeStructured({
    tier: "small",
    schema: ScopeCheckBatchSchema,
    systemPrompt,
    userPrompt,
    temperature: 0.2,
    maxTokens: 1500,
  });

  for (const r of batchRes.results) {
    if (r.index >= 0 && r.index < outcomes.length) {
      const valid = r.isValidFeature && r.classification === "NEW_FEATURE";
      outcomes[r.index] = {
        valid,
        reason: valid ? r.reason : `${r.classification}: ${r.reason}`,
      };
    }
  }

  return outcomes;
}

export async function checkBehaviorOverlap(
  client: GroqClient,
  candidateA: TaskCandidate,
  candidateB: TaskCandidate
): Promise<{ overlaps: boolean; reason: string }> {
  const systemPrompt = [
    "You are the Behavior Overlap Classifier for RepoForge AI.",
    "Determine whether two feature tasks introduce substantially the same user-visible behavior or business logic.",
    UNTRUSTED_DATA_DEFENSE,
  ].join("\n");

  const userPrompt = [
    "Return JSON: { overlaps: boolean, reason: string }",
    wrapUntrustedData("task_pair", {
      taskA: {
        title: candidateA.title,
        description: candidateA.description,
        expectedBehavior: candidateA.expectedBehavior,
      },
      taskB: {
        title: candidateB.title,
        description: candidateB.description,
        expectedBehavior: candidateB.expectedBehavior,
      },
    }),
  ].join("\n");

  return client.completeStructured({
    tier: "small",
    schema: BehaviorOverlapResultSchema,
    systemPrompt,
    userPrompt,
    temperature: 0.2,
    maxTokens: 1500,
  });
}

async function checkBehaviorOverlapBatch(
  client: GroqClient,
  candidates: TaskCandidate[]
): Promise<Array<{ indexA: number; indexB: number; reason: string }>> {
  if (candidates.length < 2) return [];

  const systemPrompt = [
    "You are the Behavior Overlap Classifier for RepoForge AI.",
    "Inspect all pairs among the listed feature tasks and report ONLY pairs that introduce substantially the same user-visible behavior or business logic.",
    UNTRUSTED_DATA_DEFENSE,
  ].join("\n");

  const userPrompt = [
    "Return JSON: { conflicts: [{ indexA: number, indexB: number, reason: string }] } (empty array if all tasks are behaviorally distinct).",
    wrapUntrustedData(
      "selected_tasks",
      candidates.map((c, idx) => ({
        index: idx,
        title: c.title,
        description: c.description.slice(0, 200),
        expectedBehavior: c.expectedBehavior.slice(0, 2),
      }))
    ),
  ].join("\n");

  const res = await client.completeStructured({
    tier: "small",
    schema: BehaviorOverlapBatchSchema,
    systemPrompt,
    userPrompt,
    temperature: 0.2,
    maxTokens: 1200,
  });

  return res.conflicts;
}

export async function runDiversityAndScopeValidator(params: {
  client: GroqClient;
  embedder: Embedder;
  candidates: TaskCandidate[];
  alreadySelected?: CandidateWithEmbedding[];
  targetCount?: number;
}): Promise<DiversityValidationOutput> {
  const targetCount = params.targetCount ?? 5;
  const rejected: DiversityValidationOutput["rejected"] = [];

  const scopeOutcomes = await classifyTaskScopesBatch(
    params.client,
    params.candidates
  );

  const scopePassed: TaskCandidate[] = [];
  for (let i = 0; i < params.candidates.length; i++) {
    if (!scopeOutcomes[i].valid) {
      rejected.push({
        title: params.candidates[i].title,
        reason: scopeOutcomes[i].reason,
      });
    } else {
      scopePassed.push(params.candidates[i]);
    }
  }

  const embeddings = await Promise.all(
    scopePassed.map((c) => params.embedder.embed(formatTaskForEmbedding(c)))
  );
  const validWithEmbeddings: CandidateWithEmbedding[] = scopePassed.map(
    (candidate, idx) => ({
      candidate,
      embedding: embeddings[idx],
    })
  );

  const selection = selectDiverseTasks({
    candidates: validWithEmbeddings,
    targetCount,
    alreadySelected: params.alreadySelected,
  });
  rejected.push(...selection.rejected);

  // Single-call batch behavior-overlap verification across selected tasks
  const conflicts = await checkBehaviorOverlapBatch(
    params.client,
    selection.selected.map((s) => s.candidate)
  );

  const conflictedIndices = new Set<number>();
  for (const c of conflicts) {
    const dropIdx = Math.max(c.indexA, c.indexB);
    if (
      dropIdx >= 0 &&
      dropIdx < selection.selected.length &&
      !conflictedIndices.has(dropIdx)
    ) {
      conflictedIndices.add(dropIdx);
      rejected.push({
        title: selection.selected[dropIdx].candidate.title,
        reason: `Behavior overlap: ${c.reason}`,
      });
    }
  }

  const finalSelected = selection.selected.filter(
    (_item, idx) => !conflictedIndices.has(idx)
  );

  return {
    selected: finalSelected,
    rejected,
  };
}
