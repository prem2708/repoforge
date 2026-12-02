import { describe, expect, it } from "vitest";
import JSZip from "jszip";
import { generateExportPayload } from "../lib/export";

describe("Export payload generation", () => {
  const sampleRun = {
    id: "run_xyz",
    repoUrl: "https://github.com/acme/demo",
    commitSha: "a1b2c3d",
    completedAt: new Date("2026-12-02T12:00:00.000Z"),
    createdAt: new Date("2026-12-02T11:55:00.000Z"),
    overrideBaseline: false,
    baseline: { passed: true },
    tasks: [
      {
        ordinal: 1,
        title: "Add Webhook Signatures",
        category: "New Feature",
        description: "Sign outgoing webhooks with HMAC-SHA256.",
        expectedBehavior: ["Headers include X-Hub-Signature-256"],
        acceptanceCriteria: ["Receiver verifies signature successfully"],
        repositoryContext: {
          modules: ["src/webhooks"],
          files: ["src/webhooks/sign.ts"],
          models: ["WebhookEndpoint"],
        },
        implementationHints: ["Use node:crypto createHmac"],
        dependencies: { tasks: [], libraries: [] },
        validationRequirements: ["New unit tests pass"],
        validationNotes: [],
        baselineWarning: false,
        qualityScore: 0.9,
        diversityScore: 0.85,
      },
    ],
  };

  it("exports Markdown, JSON, PDF with graphs, and ZIP bundle", async () => {
    const md = await generateExportPayload(sampleRun, "md");
    expect(md.contentType).toContain("text/markdown");
    expect(String(md.body)).toContain("TASK-001: Add Webhook Signatures");

    const json = await generateExportPayload(sampleRun, "json");
    expect(json.contentType).toContain("application/json");
    expect(JSON.parse(String(json.body)).tasks).toHaveLength(1);

    const pdf = await generateExportPayload(sampleRun, "pdf");
    expect(pdf.contentType).toBe("application/pdf");
    const pdfBytes = pdf.body as Uint8Array;
    expect(Buffer.from(pdfBytes.slice(0, 5)).toString("ascii")).toBe("%PDF-");

    const zipOut = await generateExportPayload(sampleRun, "zip");
    expect(zipOut.contentType).toBe("application/zip");
    const loaded = await JSZip.loadAsync(zipOut.body as Uint8Array);
    expect(Object.keys(loaded.files)).toContain("tasks.json");
    expect(Object.keys(loaded.files)).toContain("TASKS.md");
    expect(Object.keys(loaded.files)).toContain("report.pdf");
    expect(Object.keys(loaded.files)).toContain("tasks/TASK-001.md");
  });
});
