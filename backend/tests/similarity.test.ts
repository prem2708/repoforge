import { describe, expect, it } from "vitest";
import type { TaskCandidate } from "@repoforge/shared";
import {
  DeterministicTestEmbedder,
  checkScopeRuleBased,
  cosineSimilarity,
  jaccardOverlap,
  selectDiverseTasks,
} from "../packages/pipeline/src/similarity.js";

function makeCandidate(
  title: string,
  description: string,
  modules: string[]
): TaskCandidate {
  return {
    title,
    category: "New Feature",
    description,
    expectedBehavior: [`Users can use ${title} reliably.`],
    acceptanceCriteria: [`Integration tests verify ${title} behavior.`],
    repositoryContext: {
      modules,
      files: modules.map((m) => `${m}/index.ts`),
      models: [],
    },
    implementationHints: [`Implement logic inside ${modules[0]}.`],
    dependencies: { tasks: [], libraries: [] },
    validationRequirements: [
      "New tests pass.",
      "Baseline tests continue to pass.",
    ],
  };
}

describe("Scope validation & diversity selection", () => {
  it("rejects bug fixes, refactors, upgrades, and docs-only tasks via rule check", () => {
    expect(
      checkScopeRuleBased(
        makeCandidate(
          "Fix broken login redirect",
          "Fix the bug causing redirect loop on expired token.",
          ["src/auth"]
        )
      ).classification
    ).toBe("BUG_FIX");

    expect(
      checkScopeRuleBased(
        makeCandidate(
          "Refactor billing helper",
          "Clean up and reorganize helper functions without behavior changes.",
          ["src/billing"]
        )
      ).classification
    ).toBe("REFACTOR");

    expect(
      checkScopeRuleBased(
        makeCandidate(
          "Upgrade dependencies",
          "Bump version of prisma and next packages.",
          ["root"]
        )
      ).classification
    ).toBe("DEPENDENCY_UPGRADE");

    expect(
      checkScopeRuleBased(
        makeCandidate(
          "Update README instructions",
          "Documentation only update for local setup.",
          ["root"]
        )
      ).classification
    ).toBe("DOCS_ONLY");
  });

  it("computes cosine similarity and Jaccard overlap accurately", () => {
    expect(cosineSimilarity([1, 0, 0], [1, 0, 0])).toBeCloseTo(1, 5);
    expect(cosineSimilarity([1, 0, 0], [0, 1, 0])).toBeCloseTo(0, 5);
    expect(jaccardOverlap(["a", "b"], ["b", "c"])).toBeCloseTo(1 / 3, 5);
  });

  it("rejects near-duplicate tasks and selects 5 diverse tasks", async () => {
    const embedder = new DeterministicTestEmbedder();
    const rawCandidates: TaskCandidate[] = [
      makeCandidate(
        "Add Webhook Delivery Retries",
        "Add exponential backoff webhook retry scheduling with dead letter queue.",
        ["src/webhooks"]
      ),
      makeCandidate(
        "Add Webhook Delivery Retries",
        "Add exponential backoff webhook retry scheduling with dead letter queue.",
        ["src/webhooks"]
      ),
      makeCandidate(
        "Add CSV Export Endpoint",
        "Allow users to export invoice reports as downloadable CSV files.",
        ["src/exports"]
      ),
      makeCandidate(
        "Add Role-Based API Keys",
        "Support scoped API tokens with read and write permissions per project.",
        ["src/auth"]
      ),
      makeCandidate(
        "Add Scheduled Usage Digest",
        "Send weekly usage summary notifications via background worker.",
        ["src/notifications"]
      ),
      makeCandidate(
        "Add Audit Trail Filtering",
        "Provide paginated audit log search filtered by actor and action type.",
        ["src/audit"]
      ),
    ];

    const withEmbeddings = await Promise.all(
      rawCandidates.map(async (c) => ({
        candidate: c,
        embedding: await embedder.embed(`${c.title}\n${c.description}`),
      }))
    );

    const result = selectDiverseTasks({
      candidates: withEmbeddings,
      targetCount: 5,
      similarityThreshold: 0.82,
      moduleOverlapThreshold: 0.65,
    });

    expect(result.selected).toHaveLength(5);
    expect(result.rejected.length).toBeGreaterThanOrEqual(1);
  });
});
