import { Annotation, END, START, StateGraph } from "@langchain/langgraph";
import type {
  ArchitectureMap,
  FeatureOpportunity,
  SandboxReport,
  Snapshot,
  StageName,
  StageStatus,
  TaskCandidate,
  TaskOutput,
} from "@repoforge/shared";
import type { GroqClient } from "./groq-client.js";
import type { CandidateWithEmbedding, Embedder } from "./similarity.js";
import {
  regenerateSingleTaskCandidate,
  runDiversityAndScopeValidator,
  runFeatureDiscoveryAgent,
  runQualityAssuranceAgent,
  runRepositoryAnalystAgent,
  runTaskGenerationAgent,
} from "./agents/index.js";

export type StageReporter = (
  stage: StageName,
  status: StageStatus,
  message?: string
) => Promise<void> | void;

export const PipelineGraphState = Annotation.Root({
  architecture: Annotation<ArchitectureMap>,
  snapshot: Annotation<Snapshot>,
  sandboxReport: Annotation<SandboxReport>,
  commitSha: Annotation<string>,
  overrideBaseline: Annotation<boolean>,
  opportunities: Annotation<FeatureOpportunity[]>({
    reducer: (_curr, next) => next,
    default: () => [],
  }),
  candidates: Annotation<TaskCandidate[]>({
    reducer: (_curr, next) => next,
    default: () => [],
  }),
  selected: Annotation<
    Array<{
      candidate: TaskCandidate;
      embedding: number[];
      diversityScore: number;
    }>
  >({
    reducer: (_curr, next) => next,
    default: () => [],
  }),
  rejectionReasons: Annotation<string[]>({
    reducer: (_curr, next) => next,
    default: () => [],
  }),
  generationAttempt: Annotation<number>({
    reducer: (_curr, next) => next,
    default: () => 0,
  }),
  finalTasks: Annotation<TaskOutput[]>({
    reducer: (_curr, next) => next,
    default: () => [],
  }),
  finalEmbeddings: Annotation<number[][]>({
    reducer: (_curr, next) => next,
    default: () => [],
  }),
});

export type PipelineGraphStateType = typeof PipelineGraphState.State;

export interface RunPipelineOptions {
  client: GroqClient;
  embedder: Embedder;
  architecture: ArchitectureMap;
  snapshot: Snapshot;
  sandboxReport: SandboxReport;
  commitSha: string;
  overrideBaseline: boolean;
  maxGenerationRetries?: number;
  onStage?: StageReporter;
}

export async function runTaskFactoryPipeline(
  options: RunPipelineOptions
): Promise<{
  architecture: ArchitectureMap;
  tasks: TaskOutput[];
  embeddings: number[][];
}> {
  const maxRetries = options.maxGenerationRetries ?? 2;
  const report = options.onStage ?? (() => undefined);

  const workflow = new StateGraph(PipelineGraphState)
    .addNode("analyst", async (state) => {
      await report("CODEBASE_INTELLIGENCE", "RUNNING", "Enriching architecture map with LLM narrative");
      const enriched = await runRepositoryAnalystAgent({
        client: options.client,
        architecture: state.architecture,
        snapshot: state.snapshot,
      });
      await report("CODEBASE_INTELLIGENCE", "SUCCEEDED", `Mapped ${enriched.modules.length} modules`);
      return { architecture: enriched };
    })
    .addNode("discovery", async (state) => {
      await report("FEATURE_DISCOVERY", "RUNNING", "Discovering non-overlapping feature opportunities");
      const opportunities = await runFeatureDiscoveryAgent({
        client: options.client,
        architecture: state.architecture,
      });
      await report("FEATURE_DISCOVERY", "SUCCEEDED", `Identified ${opportunities.length} feature opportunities`);
      return { opportunities };
    })
    .addNode("generator", async (state) => {
      const attempt = state.generationAttempt + 1;
      await report(
        "TASK_GENERATION",
        "RUNNING",
        `Generating candidate tasks (attempt ${attempt})`
      );

      const remainingNeeded = Math.max(1, 5 - state.selected.length);
      const selectedTitles = state.selected.map((s) => s.candidate.title);
      const unusedOpportunities = state.opportunities.filter(
        (o) => !selectedTitles.some((t) => t.toLowerCase().includes(o.title.toLowerCase().slice(0, 12)))
      );
      const targetOpps = (unusedOpportunities.length > 0
        ? unusedOpportunities
        : state.opportunities
      ).slice(0, Math.min(10, Math.max(remainingNeeded + 3, 8)));

      const candidates = await runTaskGenerationAgent({
        client: options.client,
        architecture: state.architecture,
        snapshot: state.snapshot,
        opportunities: targetOpps,
        commitSha: state.commitSha,
        rejectionFeedback: state.rejectionReasons,
        existingTitles: selectedTitles,
      });

      await report(
        "TASK_GENERATION",
        "SUCCEEDED",
        `Generated ${candidates.length} candidate tasks`
      );
      return { candidates, generationAttempt: attempt };
    })
    .addNode("diversityValidator", async (state) => {
      await report(
        "DIVERSITY_VALIDATION",
        "RUNNING",
        "Checking scope, semantic similarity, module overlap, and behavior diversity"
      );

      const alreadySelected: CandidateWithEmbedding[] = state.selected.map((s) => ({
        candidate: s.candidate,
        embedding: s.embedding,
      }));

      const remaining = 5 - state.selected.length;
      const validation = await runDiversityAndScopeValidator({
        client: options.client,
        embedder: options.embedder,
        candidates: state.candidates,
        alreadySelected,
        targetCount: remaining,
      });

      const combined = [...state.selected, ...validation.selected].slice(0, 5);
      const rejectionReasons = validation.rejected.map(
        (r) => `${r.title}: ${r.reason}`
      );

      if (combined.length >= 5 || state.generationAttempt > maxRetries) {
        await report(
          "DIVERSITY_VALIDATION",
          "SUCCEEDED",
          `Selected ${combined.length}/5 diverse tasks (${validation.rejected.length} rejected)`
        );
      } else {
        await report(
          "DIVERSITY_VALIDATION",
          "RUNNING",
          `Selected ${combined.length}/5 tasks; regenerating remaining ${5 - combined.length}`
        );
      }

      return { selected: combined, rejectionReasons };
    })
    .addNode("qa", async (state) => {
      await report("PACKAGING", "RUNNING", "Running QA verification and packaging tasks");
      const qaResult = await runQualityAssuranceAgent({
        client: options.client,
        architecture: state.architecture,
        sandboxReport: state.sandboxReport,
        commitSha: state.commitSha,
        overrideBaseline: state.overrideBaseline,
        selected: state.selected,
      });
      await report("PACKAGING", "SUCCEEDED", `Packaged ${qaResult.tasks.length} verified tasks`);
      return {
        finalTasks: qaResult.tasks,
        finalEmbeddings: qaResult.embeddings,
      };
    })
    .addEdge(START, "analyst")
    .addEdge("analyst", "discovery")
    .addEdge("discovery", "generator")
    .addEdge("generator", "diversityValidator")
    .addConditionalEdges("diversityValidator", (state) => {
      if (state.selected.length >= 5) return "qa";
      if (state.generationAttempt <= maxRetries) return "generator";
      return "qa";
    })
    .addEdge("qa", END);

  const app = workflow.compile();
  const finalState = await app.invoke({
    architecture: options.architecture,
    snapshot: options.snapshot,
    sandboxReport: options.sandboxReport,
    commitSha: options.commitSha,
    overrideBaseline: options.overrideBaseline,
  });

  return {
    architecture: finalState.architecture,
    tasks: finalState.finalTasks,
    embeddings: finalState.finalEmbeddings,
  };
}

export async function runSingleTaskRegeneration(params: {
  client: GroqClient;
  embedder: Embedder;
  architecture: ArchitectureMap;
  snapshot: Snapshot;
  sandboxReport: SandboxReport;
  commitSha: string;
  overrideBaseline: boolean;
  ordinal: number;
  existingTasks: Array<{
    ordinal: number;
    title: string;
    description: string;
    expectedBehavior: string[];
    modules: string[];
  }>;
  reason?: string;
}): Promise<{ task: TaskOutput; embedding: number[] }> {
  const siblings = params.existingTasks.filter((t) => t.ordinal !== params.ordinal);
  const alreadySelected: CandidateWithEmbedding[] = [];
  for (const s of siblings) {
    const emb = await params.embedder.embed(
      `${s.title}\n${s.description}\n${s.expectedBehavior.join(" ")}`
    );
    alreadySelected.push({
      candidate: {
        title: s.title,
        category: "New Feature",
        description: s.description,
        expectedBehavior: s.expectedBehavior,
        acceptanceCriteria: ["placeholder criterion 1", "placeholder criterion 2"],
        repositoryContext: { modules: s.modules, files: ["unknown"], models: [] },
        implementationHints: ["placeholder hint"],
        dependencies: { tasks: [], libraries: [] },
        validationRequirements: ["req 1", "req 2"],
      },
      embedding: emb,
    });
  }

  let chosen:
    | { candidate: TaskCandidate; embedding: number[]; diversityScore: number }
    | undefined;

  for (let attempt = 0; attempt < 3; attempt++) {
    const candidate = await regenerateSingleTaskCandidate({
      client: params.client,
      architecture: params.architecture,
      snapshot: params.snapshot,
      commitSha: params.commitSha,
      otherTasks: siblings.map((s) => ({
        title: s.title,
        modules: s.modules,
        description: s.description,
      })),
      reason: params.reason,
    });

    const validation = await runDiversityAndScopeValidator({
      client: params.client,
      embedder: params.embedder,
      candidates: [candidate],
      alreadySelected,
      targetCount: 1,
    });

    if (validation.selected.length > 0) {
      chosen = validation.selected[0];
      break;
    }
  }

  if (!chosen) {
    throw new Error(
      "Could not regenerate a sufficiently distinct new feature task within retry budget."
    );
  }

  const qa = await runQualityAssuranceAgent({
    client: params.client,
    architecture: params.architecture,
    sandboxReport: params.sandboxReport,
    commitSha: params.commitSha,
    overrideBaseline: params.overrideBaseline,
    selected: [chosen],
  });

  const task: TaskOutput = {
    ...qa.tasks[0],
    id: `TASK-${String(params.ordinal).padStart(3, "0")}`,
    ordinal: params.ordinal,
  };

  return { task, embedding: qa.embeddings[0] };
}
