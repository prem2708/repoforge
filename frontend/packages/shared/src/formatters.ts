import type { TaskOutput, ExportBundle } from "./schemas.js";

export function renderSingleTaskMarkdown(task: TaskOutput): string {
  const lines: string[] = [];
  lines.push(`# ${task.id}: ${task.title}`);
  lines.push("");
  lines.push(`- **Category:** ${task.category}`);
  lines.push(`- **Baseline Commit:** \`${task.baselineCommitSha}\``);
  if (task.baselineWarning) {
    lines.push(
      `- **Warning:** Baseline tests did not pass cleanly; user enabled baseline override.`
    );
  }
  lines.push(`- **Quality Score:** ${(task.qualityScore * 100).toFixed(0)}%`);
  lines.push(`- **Diversity Score:** ${(task.diversityScore * 100).toFixed(0)}%`);
  lines.push("");
  lines.push("## Description");
  lines.push("");
  lines.push(task.description);
  lines.push("");
  lines.push("## Expected Behavior");
  lines.push("");
  for (const item of task.expectedBehavior) {
    lines.push(`- ${item}`);
  }
  lines.push("");
  lines.push("## Acceptance Criteria");
  lines.push("");
  for (const item of task.acceptanceCriteria) {
    lines.push(`- [ ] ${item}`);
  }
  lines.push("");
  lines.push("## Repository Context");
  lines.push("");
  lines.push(
    `- **Modules:** ${task.repositoryContext.modules.map((m) => `\`${m}\``).join(", ") || "None"}`
  );
  lines.push(
    `- **Files:** ${task.repositoryContext.files.map((f) => `\`${f}\``).join(", ") || "None"}`
  );
  lines.push(
    `- **Models:** ${task.repositoryContext.models.map((m) => `\`${m}\``).join(", ") || "None"}`
  );
  lines.push("");
  lines.push("## Implementation Hints");
  lines.push("");
  for (const hint of task.implementationHints) {
    lines.push(`- ${hint}`);
  }
  lines.push("");
  lines.push("## Dependencies");
  lines.push("");
  lines.push(
    `- **Tasks:** ${task.dependencies.tasks.length > 0 ? task.dependencies.tasks.join(", ") : "None"}`
  );
  lines.push(
    `- **Libraries:** ${task.dependencies.libraries.length > 0 ? task.dependencies.libraries.join(", ") : "None"}`
  );
  lines.push("");
  lines.push("## Validation Requirements");
  lines.push("");
  for (const req of task.validationRequirements) {
    lines.push(`- ${req}`);
  }
  if (task.validationNotes.length > 0) {
    lines.push("");
    lines.push("## QA Notes");
    lines.push("");
    for (const note of task.validationNotes) {
      lines.push(`- ${note}`);
    }
  }
  lines.push("");
  return lines.join("\n");
}

export function renderTasksMarkdown(bundle: ExportBundle): string {
  const header: string[] = [
    `# RepoForge AI Feature Tasks`,
    "",
    `- **Repository:** ${bundle.repoUrl}`,
    `- **Baseline Commit SHA:** \`${bundle.commitSha}\``,
    `- **Baseline Status:** ${bundle.baselinePassed ? "Verified Passing" : "Failed (Override Enabled)"}`,
    `- **Run ID:** \`${bundle.runId}\``,
    `- **Generated At:** ${bundle.generatedAt}`,
    "",
    "---",
    "",
  ];

  const body = bundle.tasks.map((t) => renderSingleTaskMarkdown(t)).join("\n---\n\n");
  return header.join("\n") + body;
}

export function renderTasksJson(bundle: ExportBundle): string {
  return JSON.stringify(bundle, null, 2);
}
