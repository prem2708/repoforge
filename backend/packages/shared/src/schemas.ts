import { z } from "zod";

export const FileFactsSchema = z.object({
  path: z.string(),
  language: z.enum([
    "typescript",
    "javascript",
    "python",
    "prisma",
    "sql",
    "json",
    "markdown",
    "other",
  ]),
  sizeBytes: z.number().int().nonnegative(),
  exports: z.array(z.string()).default([]),
  classes: z.array(z.string()).default([]),
  functions: z.array(z.string()).default([]),
  routes: z
    .array(
      z.object({
        method: z.string(),
        path: z.string(),
        handler: z.string().optional(),
      })
    )
    .default([]),
  models: z
    .array(
      z.object({
        name: z.string(),
        fields: z.array(z.string()).default([]),
      })
    )
    .default([]),
});

export type FileFacts = z.infer<typeof FileFactsSchema>;

export const SnapshotFileSchema = z.object({
  path: z.string(),
  language: FileFactsSchema.shape.language,
  sizeBytes: z.number().int().nonnegative(),
  excerpt: z.string(),
  facts: FileFactsSchema,
});

export type SnapshotFile = z.infer<typeof SnapshotFileSchema>;

export const SnapshotSchema = z.object({
  repoUrl: z.string(),
  commitSha: z.string(),
  branch: z.string(),
  fileCount: z.number().int().nonnegative(),
  totalBytes: z.number().int().nonnegative(),
  readmeExcerpt: z.string().default(""),
  packageManifests: z
    .object({
      packageJson: z.record(z.string(), z.unknown()).optional(),
      requirementsTxt: z.string().optional(),
      pyprojectToml: z.string().optional(),
    })
    .default({}),
  files: z.array(SnapshotFileSchema),
});

export type Snapshot = z.infer<typeof SnapshotSchema>;

export const SandboxReportSchema = z.object({
  passed: z.boolean(),
  stack: z.enum(["node", "python", "mixed", "unknown"]),
  packageManager: z.string(),
  installCommand: z.string().optional(),
  testCommand: z.string().optional(),
  passedCount: z.number().int().nonnegative().optional(),
  failedCount: z.number().int().nonnegative().optional(),
  durationMs: z.number().int().nonnegative(),
  logExcerpt: z.string(),
  errorCode: z.string().optional(),
});

export type SandboxReport = z.infer<typeof SandboxReportSchema>;

export const ArchitectureModuleSchema = z.object({
  name: z.string(),
  path: z.string(),
  purpose: z.string().default(""),
  exports: z.array(z.string()).default([]),
  classes: z.array(z.string()).default([]),
  functions: z.array(z.string()).default([]),
  files: z.array(z.string()).default([]),
});

export const ArchitectureRouteSchema = z.object({
  method: z.string(),
  path: z.string(),
  file: z.string(),
  handler: z.string().optional(),
});

export const ArchitectureModelSchema = z.object({
  name: z.string(),
  source: z.string(),
  fields: z.array(z.string()).default([]),
});

export const ArchitectureMapSchema = z.object({
  repoUrl: z.string(),
  commitSha: z.string(),
  branch: z.string(),
  detectedLanguage: z.string(),
  packageManager: z.string(),
  framework: z.string().default("unknown"),
  entryPoints: z.array(z.string()).default([]),
  modules: z.array(ArchitectureModuleSchema).default([]),
  routes: z.array(ArchitectureRouteSchema).default([]),
  models: z.array(ArchitectureModelSchema).default([]),
  dependencies: z.object({
    runtime: z.record(z.string(), z.string()).default({}),
    dev: z.record(z.string(), z.string()).default({}),
  }),
  tests: z.object({
    framework: z.string().optional(),
    testFiles: z.array(z.string()).default([]),
    testCommand: z.string().optional(),
  }),
  narrative: z
    .object({
      overview: z.string().default(""),
      apiSurface: z.string().default(""),
      dataModel: z.string().default(""),
      extensionPoints: z.array(z.string()).default([]),
    })
    .default({
      overview: "",
      apiSurface: "",
      dataModel: "",
      extensionPoints: [],
    }),
});

export type ArchitectureMap = z.infer<typeof ArchitectureMapSchema>;

export const AnalystNarrativeOutputSchema = z.object({
  overview: z.string().min(10),
  apiSurface: z.string().min(5),
  dataModel: z.string().min(5),
  extensionPoints: z.array(z.string().min(3)).min(2).max(12),
  modulePurposes: z
    .array(
      z.object({
        moduleName: z.string(),
        purpose: z.string(),
      })
    )
    .default([]),
});

export type AnalystNarrativeOutput = z.infer<
  typeof AnalystNarrativeOutputSchema
>;

export const FeatureOpportunitySchema = z.object({
  id: z.string(),
  title: z.string().min(5),
  rationale: z.string().min(10),
  touchedModules: z.array(z.string().min(1)).min(1),
  newBusinessRules: z.array(z.string().min(3)).min(1),
  userInteraction: z.string().optional(),
});

export type FeatureOpportunity = z.infer<typeof FeatureOpportunitySchema>;

export const FeatureDiscoveryOutputSchema = z.object({
  opportunities: z.array(FeatureOpportunitySchema).min(5).max(20),
});

export type FeatureDiscoveryOutput = z.infer<
  typeof FeatureDiscoveryOutputSchema
>;

export const TaskCandidateSchema = z.object({
  id: z.string().optional(),
  title: z.string().min(5).max(140),
  category: z.literal("New Feature").default("New Feature"),
  description: z.string().min(20),
  expectedBehavior: z.array(z.string().min(5)).min(2),
  acceptanceCriteria: z.array(z.string().min(5)).min(2),
  repositoryContext: z.object({
    modules: z.array(z.string().min(1)).min(1),
    files: z.array(z.string().min(1)).min(1),
    models: z.array(z.string()).default([]),
  }),
  implementationHints: z.array(z.string().min(5)).min(1),
  dependencies: z.object({
    tasks: z.array(z.string()).default([]),
    libraries: z.array(z.string()).default([]),
  }),
  validationRequirements: z.array(z.string().min(5)).min(2),
});

export type TaskCandidate = z.infer<typeof TaskCandidateSchema>;

export const TaskCandidateBatchSchema = z.object({
  tasks: z.array(TaskCandidateSchema).min(1),
});

export const TaskOutputSchema = TaskCandidateSchema.extend({
  id: z.string().regex(/^TASK-\d{3}$/),
  ordinal: z.number().int().min(1).max(5),
  baselineCommitSha: z.string(),
  baselineWarning: z.boolean().default(false),
  qualityScore: z.number().min(0).max(1),
  diversityScore: z.number().min(0).max(1),
  validationNotes: z.array(z.string()).default([]),
});

export type TaskOutput = z.infer<typeof TaskOutputSchema>;

export const ScopeClassificationEnum = z.enum([
  "NEW_FEATURE",
  "BUG_FIX",
  "REFACTOR",
  "DEPENDENCY_UPGRADE",
  "DOCS_ONLY",
  "OUT_OF_SCOPE",
]);

export const ScopeCheckResultSchema = z.object({
  isValidFeature: z.boolean(),
  classification: ScopeClassificationEnum,
  reason: z.string().min(3),
});

export type ScopeCheckResult = z.infer<typeof ScopeCheckResultSchema>;

export const ScopeCheckBatchSchema = z.object({
  results: z.array(
    ScopeCheckResultSchema.extend({
      index: z.number().int().nonnegative(),
    })
  ),
});

export type ScopeCheckBatch = z.infer<typeof ScopeCheckBatchSchema>;

export const BehaviorOverlapResultSchema = z.object({
  overlaps: z.boolean(),
  reason: z.string().min(3),
});

export type BehaviorOverlapResult = z.infer<typeof BehaviorOverlapResultSchema>;

export const BehaviorOverlapBatchSchema = z.object({
  conflicts: z
    .array(
      z.object({
        indexA: z.number().int().nonnegative(),
        indexB: z.number().int().nonnegative(),
        reason: z.string().min(3),
      })
    )
    .default([]),
});

export type BehaviorOverlapBatch = z.infer<typeof BehaviorOverlapBatchSchema>;

export const QATaskReviewSchema = z.object({
  passed: z.boolean(),
  qualityScore: z.number().min(0).max(1),
  issues: z.array(z.string()).default([]),
  requiredFixes: z.array(z.string()).default([]),
});

export type QATaskReview = z.infer<typeof QATaskReviewSchema>;

export const QATaskReviewBatchSchema = z.object({
  reviews: z.array(
    QATaskReviewSchema.extend({
      taskIndex: z.number().int().nonnegative(),
    })
  ),
});

export type QATaskReviewBatch = z.infer<typeof QATaskReviewBatchSchema>;

export const ExportBundleSchema = z.object({
  version: z.literal("1.0"),
  generatedAt: z.string(),
  runId: z.string(),
  repoUrl: z.string(),
  commitSha: z.string(),
  baselinePassed: z.boolean(),
  baselineWarning: z.boolean(),
  tasks: z.array(TaskOutputSchema),
});

export type ExportBundle = z.infer<typeof ExportBundleSchema>;
