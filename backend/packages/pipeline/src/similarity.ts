import type { PrismaClient } from "@prisma/client";
import type { ScopeCheckResult, TaskCandidate } from "@repoforge/shared";

export interface Embedder {
  embed(text: string): Promise<number[]>;
}

const EMBEDDING_DIM = 384;

/**
 * Deterministic 384-dim hashed n-gram embedder used in offline tests or fallback.
 */
export class DeterministicTestEmbedder implements Embedder {
  async embed(text: string): Promise<number[]> {
    const vec = new Array<number>(EMBEDDING_DIM).fill(0);
    const tokens = text
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, " ")
      .split(/\s+/)
      .filter(Boolean);

    for (const token of tokens) {
      let hash = 2166136261;
      for (let i = 0; i < token.length; i++) {
        hash ^= token.charCodeAt(i);
        hash = Math.imul(hash, 16777619);
      }
      const idx = Math.abs(hash) % EMBEDDING_DIM;
      vec[idx] += 1;
    }

    return normalizeVector(vec);
  }
}

export class HuggingFaceEmbedder implements Embedder {
  private extractorPromise: Promise<
    (input: string, opts: { pooling: string; normalize: boolean }) => Promise<{ data: Float32Array }>
  > | null = null;
  private readonly modelId: string;

  constructor(modelId = process.env.EMBEDDING_MODEL ?? "Xenova/all-MiniLM-L6-v2") {
    this.modelId = modelId;
  }

  private async getExtractor() {
    if (!this.extractorPromise) {
      this.extractorPromise = (async () => {
        const transformers = await import("@huggingface/transformers");
        const pipe = await transformers.pipeline(
          "feature-extraction",
          this.modelId
        );
        return pipe as unknown as (
          input: string,
          opts: { pooling: string; normalize: boolean }
        ) => Promise<{ data: Float32Array }>;
      })();
    }
    return this.extractorPromise;
  }

  async embed(text: string): Promise<number[]> {
    const extractor = await this.getExtractor();
    const output = await extractor(text, { pooling: "mean", normalize: true });
    return Array.from(output.data).slice(0, EMBEDDING_DIM);
  }
}

export function createDefaultEmbedder(): Embedder {
  if (process.env.EMBEDDER_MODE === "deterministic") {
    return new DeterministicTestEmbedder();
  }
  return new HuggingFaceEmbedder();
}

export function normalizeVector(vec: number[]): number[] {
  let norm = 0;
  for (const v of vec) norm += v * v;
  norm = Math.sqrt(norm);
  if (norm === 0) return vec;
  return vec.map((v) => v / norm);
}

export function cosineSimilarity(a: number[], b: number[]): number {
  const len = Math.min(a.length, b.length);
  if (len === 0) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < len; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  if (denom === 0) return 0;
  return dot / denom;
}

export function jaccardOverlap(a: string[], b: string[]): number {
  const setA = new Set(a.map((s) => s.toLowerCase().trim()));
  const setB = new Set(b.map((s) => s.toLowerCase().trim()));
  if (setA.size === 0 && setB.size === 0) return 0;
  let intersection = 0;
  for (const item of setA) {
    if (setB.has(item)) intersection += 1;
  }
  const union = new Set([...setA, ...setB]).size;
  return union === 0 ? 0 : intersection / union;
}

export function formatTaskForEmbedding(task: TaskCandidate): string {
  return [
    task.title,
    task.description,
    task.expectedBehavior.join(" "),
  ].join("\n");
}

const BUG_FIX_PATTERN =
  /\b(fix(?:es|ed|ing)?|bug|hotfix|patch|regression|broken|crash(?:es|ing)?|resolve\s+error|repair)\b/i;
const REFACTOR_PATTERN =
  /\b(refactor(?:ing)?|clean\s*up|reorganize|rename\s+files|code\s+style|lint\s+cleanup|dead\s+code)\b/i;
const UPGRADE_PATTERN =
  /\b(upgrade\s+dependenc|bump\s+version|update\s+packages|migrate\s+sdk\s+version)\b/i;
const DOCS_ONLY_PATTERN =
  /\b(docs?\s+only|update\s+readme|add\s+comments|documentation\s+only|typo\s+in\s+docs)\b/i;

export function checkScopeRuleBased(task: TaskCandidate): ScopeCheckResult {
  const text = `${task.title}\n${task.description}`;
  if (BUG_FIX_PATTERN.test(text)) {
    return {
      isValidFeature: false,
      classification: "BUG_FIX",
      reason: "Rule-based check detected bug-fix terminology.",
    };
  }
  if (REFACTOR_PATTERN.test(text)) {
    return {
      isValidFeature: false,
      classification: "REFACTOR",
      reason: "Rule-based check detected refactor-only terminology.",
    };
  }
  if (UPGRADE_PATTERN.test(text)) {
    return {
      isValidFeature: false,
      classification: "DEPENDENCY_UPGRADE",
      reason: "Rule-based check detected dependency upgrade terminology.",
    };
  }
  if (DOCS_ONLY_PATTERN.test(text)) {
    return {
      isValidFeature: false,
      classification: "DOCS_ONLY",
      reason: "Rule-based check detected documentation-only terminology.",
    };
  }
  return {
    isValidFeature: true,
    classification: "NEW_FEATURE",
    reason: "Passed rule-based feature scope check.",
  };
}

export interface CandidateWithEmbedding {
  candidate: TaskCandidate;
  embedding: number[];
}

export interface SelectionResult {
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

/**
 * Greedy max-diversity selection: selects up to `targetCount` tasks while
 * enforcing cosine similarity <= similarityThreshold and module Jaccard <= moduleOverlapThreshold.
 */
export function selectDiverseTasks(params: {
  candidates: CandidateWithEmbedding[];
  targetCount?: number;
  similarityThreshold?: number;
  moduleOverlapThreshold?: number;
  alreadySelected?: CandidateWithEmbedding[];
}): SelectionResult {
  const targetCount = params.targetCount ?? 5;
  const simThreshold =
    params.similarityThreshold ?? Number(process.env.SIMILARITY_THRESHOLD ?? 0.82);
  const modThreshold =
    params.moduleOverlapThreshold ??
    Number(process.env.MODULE_OVERLAP_THRESHOLD ?? 0.65);

  const selected: SelectionResult["selected"] = [];
  const rejected: SelectionResult["rejected"] = [];
  const pool = [...params.candidates];

  const baselines: CandidateWithEmbedding[] = [...(params.alreadySelected ?? [])];

  if (baselines.length === 0 && pool.length > 0) {
    const first = pool.shift()!;
    selected.push({
      candidate: first.candidate,
      embedding: first.embedding,
      diversityScore: 1.0,
    });
    baselines.push(first);
  }

  while (selected.length < targetCount && pool.length > 0) {
    let bestIndex = -1;
    let bestMinDistance = -1;

    for (let i = 0; i < pool.length; i++) {
      const item = pool[i];
      let maxSim = 0;
      let maxModOverlap = 0;
      let conflictReason = "";

      for (const chosen of baselines) {
        const sim = cosineSimilarity(item.embedding, chosen.embedding);
        if (sim > maxSim) maxSim = sim;
        if (sim > simThreshold) {
          conflictReason = `Semantic similarity ${sim.toFixed(2)} exceeds threshold ${simThreshold} with "${chosen.candidate.title}"`;
          break;
        }

        const modOverlap = jaccardOverlap(
          item.candidate.repositoryContext.modules,
          chosen.candidate.repositoryContext.modules
        );
        if (modOverlap > maxModOverlap) maxModOverlap = modOverlap;
        if (modOverlap > modThreshold) {
          conflictReason = `Module overlap ${modOverlap.toFixed(2)} exceeds threshold ${modThreshold} with "${chosen.candidate.title}"`;
          break;
        }
      }

      if (conflictReason) {
        rejected.push({ title: item.candidate.title, reason: conflictReason });
        pool.splice(i, 1);
        i--;
        continue;
      }

      const minDistance = 1 - Math.max(maxSim, maxModOverlap * 0.85);
      if (minDistance > bestMinDistance) {
        bestMinDistance = minDistance;
        bestIndex = i;
      }
    }

    if (bestIndex === -1) break;

    const chosen = pool.splice(bestIndex, 1)[0];
    selected.push({
      candidate: chosen.candidate,
      embedding: chosen.embedding,
      diversityScore: Number(Math.max(0, Math.min(1, bestMinDistance)).toFixed(3)),
    });
    baselines.push(chosen);
  }

  return { selected, rejected };
}

export async function storeTaskEmbedding(
  prisma: PrismaClient,
  taskId: string,
  embedding: number[]
): Promise<void> {
  const vectorLiteral = `[${embedding.map((n) => Number(n).toFixed(6)).join(",")}]`;
  await prisma.$executeRaw`
    UPDATE "Task"
    SET "embedding" = ${vectorLiteral}::vector
    WHERE "id" = ${taskId}
  `;
}

export async function querySimilarTasksInRun(
  prisma: PrismaClient,
  runId: string,
  embedding: number[],
  limit = 5
): Promise<Array<{ id: string; title: string; similarity: number }>> {
  const vectorLiteral = `[${embedding.map((n) => Number(n).toFixed(6)).join(",")}]`;
  return prisma.$queryRaw<
    Array<{ id: string; title: string; similarity: number }>
  >`
    SELECT "id", "title", 1 - ("embedding" <=> ${vectorLiteral}::vector) AS "similarity"
    FROM "Task"
    WHERE "runId" = ${runId} AND "embedding" IS NOT NULL
    ORDER BY "embedding" <=> ${vectorLiteral}::vector ASC
    LIMIT ${limit}
  `;
}
