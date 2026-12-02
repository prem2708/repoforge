import JSZip from "jszip";
import {
  renderSingleTaskMarkdown,
  renderTasksJson,
  renderTasksMarkdown,
  type ArchitectureMap,
  type ExportBundle,
  type TaskOutput,
} from "@repoforge/shared";
import { generateTasksPdf } from "./pdf-export";

interface DbTaskRecord {
  ordinal: number;
  title: string;
  category: string;
  description: string;
  expectedBehavior: unknown;
  acceptanceCriteria: unknown;
  repositoryContext: unknown;
  implementationHints: unknown;
  dependencies: unknown;
  validationRequirements: unknown;
  validationNotes: unknown;
  baselineWarning: boolean;
  qualityScore: number | null;
  diversityScore: number | null;
}

interface DbRunWithRelations {
  id: string;
  repoUrl: string;
  commitSha: string | null;
  branch?: string | null;
  tokenUsage?: number;
  completedAt: Date | null;
  createdAt: Date;
  overrideBaseline: boolean;
  baseline: {
    passed: boolean;
    testCommand?: string | null;
    passedCount?: number | null;
    failedCount?: number | null;
    durationMs?: number | null;
  } | null;
  architecture?: { data: unknown } | null;
  tasks: DbTaskRecord[];
}

export function mapDbTasksToOutputs(
  tasks: DbTaskRecord[],
  commitSha: string
): TaskOutput[] {
  return [...tasks]
    .sort((a, b) => a.ordinal - b.ordinal)
    .map((task) => ({
      id: `TASK-${String(task.ordinal).padStart(3, "0")}`,
      ordinal: task.ordinal,
      title: task.title,
      category: "New Feature" as const,
      description: task.description,
      expectedBehavior: Array.isArray(task.expectedBehavior)
        ? (task.expectedBehavior as string[])
        : [],
      acceptanceCriteria: Array.isArray(task.acceptanceCriteria)
        ? (task.acceptanceCriteria as string[])
        : [],
      repositoryContext: (task.repositoryContext as TaskOutput["repositoryContext"]) ?? {
        modules: [],
        files: [],
        models: [],
      },
      implementationHints: Array.isArray(task.implementationHints)
        ? (task.implementationHints as string[])
        : [],
      dependencies: (task.dependencies as TaskOutput["dependencies"]) ?? {
        tasks: [],
        libraries: [],
      },
      validationRequirements: Array.isArray(task.validationRequirements)
        ? (task.validationRequirements as string[])
        : [],
      validationNotes: Array.isArray(task.validationNotes)
        ? (task.validationNotes as string[])
        : [],
      baselineCommitSha: commitSha,
      baselineWarning: task.baselineWarning,
      qualityScore: task.qualityScore ?? 0,
      diversityScore: task.diversityScore ?? 0,
    }));
}

export function buildExportBundle(run: DbRunWithRelations): ExportBundle {
  const commitSha = run.commitSha ?? "unknown";
  return {
    version: "1.0",
    generatedAt: (run.completedAt ?? run.createdAt).toISOString(),
    runId: run.id,
    repoUrl: run.repoUrl,
    commitSha,
    baselinePassed: run.baseline?.passed ?? false,
    baselineWarning: run.overrideBaseline || !(run.baseline?.passed ?? true),
    tasks: mapDbTasksToOutputs(run.tasks, commitSha),
  };
}

export async function generateExportPayload(
  run: DbRunWithRelations,
  format: "md" | "json" | "zip" | "pdf"
): Promise<{
  contentType: string;
  filename: string;
  body: string | Uint8Array;
}> {
  const bundle = buildExportBundle(run);
  const baseName = `repoforge-${run.id}`;

  if (format === "md") {
    return {
      contentType: "text/markdown; charset=utf-8",
      filename: `${baseName}-tasks.md`,
      body: renderTasksMarkdown(bundle),
    };
  }

  if (format === "json") {
    return {
      contentType: "application/json; charset=utf-8",
      filename: `${baseName}-tasks.json`,
      body: renderTasksJson(bundle),
    };
  }

  const architecture = (run.architecture?.data as ArchitectureMap | undefined) ?? null;

  if (format === "pdf") {
    const pdfBytes = await generateTasksPdf({
      bundle,
      architecture,
      branch: run.branch,
      tokenUsage: run.tokenUsage,
      baselineSummary: run.baseline,
    });
    return {
      contentType: "application/pdf",
      filename: `${baseName}-report.pdf`,
      body: pdfBytes,
    };
  }

  const pdfBytes = await generateTasksPdf({
    bundle,
    architecture,
    branch: run.branch,
    tokenUsage: run.tokenUsage,
    baselineSummary: run.baseline,
  });

  const zip = new JSZip();
  zip.file("tasks.json", renderTasksJson(bundle));
  zip.file("TASKS.md", renderTasksMarkdown(bundle));
  zip.file("report.pdf", pdfBytes);
  const tasksFolder = zip.folder("tasks");
  if (tasksFolder) {
    for (const task of bundle.tasks) {
      tasksFolder.file(`${task.id}.md`, renderSingleTaskMarkdown(task));
    }
  }
  const buffer = await zip.generateAsync({ type: "uint8array" });

  return {
    contentType: "application/zip",
    filename: `${baseName}-bundle.zip`,
    body: buffer,
  };
}
