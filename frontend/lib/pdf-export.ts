import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import type { ArchitectureMap, ExportBundle, TaskOutput } from "@repoforge/shared";

export interface PdfExportInput {
  bundle: ExportBundle;
  architecture?: ArchitectureMap | null;
  branch?: string | null;
  tokenUsage?: number;
  baselineSummary?: {
    testCommand?: string | null;
    passedCount?: number | null;
    failedCount?: number | null;
    durationMs?: number | null;
  } | null;
}

const PAGE_W = 595.28; // A4 width
const PAGE_H = 841.89; // A4 height
const MARGIN = 44;
const CONTENT_W = PAGE_W - MARGIN * 2;

const C_INDIGO = rgb(0.39, 0.4, 0.95);
const C_INDIGO_DARK = rgb(0.14, 0.16, 0.36);
const C_EMERALD = rgb(0.06, 0.73, 0.51);
const C_AMBER = rgb(0.96, 0.62, 0.04);
const C_ROSE = rgb(0.88, 0.25, 0.35);
const C_DARK = rgb(0.09, 0.09, 0.11);
const C_TEXT = rgb(0.18, 0.19, 0.22);
const C_MUTED = rgb(0.45, 0.46, 0.52);
const C_BORDER = rgb(0.85, 0.86, 0.9);
const C_BG_SOFT = rgb(0.96, 0.97, 0.99);
const C_WHITE = rgb(1, 1, 1);

/**
 * Normalizes text to safe WinAnsi characters supported by built-in PDF StandardFonts.
 */
export function sanitizePdfText(input: string): string {
  return input
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/\u2022/g, "*")
    .replace(/\u2192/g, "->")
    .replace(/\u2264/g, "<=")
    .replace(/\u2265/g, ">=")
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function wrapLines(
  text: string,
  font: PDFFont,
  size: number,
  maxWidth: number
): string[] {
  const safe = sanitizePdfText(text);
  if (!safe) return [];
  const words = safe.split(" ");
  const lines: string[] = [];
  let current = "";

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (font.widthOfTextAtSize(candidate, size) <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      if (font.widthOfTextAtSize(word, size) <= maxWidth) {
        current = word;
      } else {
        // Hard-break long tokens (URLs / paths)
        let chunk = "";
        for (const ch of word) {
          if (font.widthOfTextAtSize(chunk + ch, size) <= maxWidth) {
            chunk += ch;
          } else {
            if (chunk) lines.push(chunk);
            chunk = ch;
          }
        }
        current = chunk;
      }
    }
  }
  if (current) lines.push(current);
  return lines;
}

class PdfCursor {
  public page: PDFPage;
  public y: number;

  constructor(
    private readonly doc: PDFDocument,
    public readonly fontRegular: PDFFont,
    public readonly fontBold: PDFFont,
    public readonly fontMono: PDFFont
  ) {
    this.page = this.doc.addPage([PAGE_W, PAGE_H]);
    this.y = PAGE_H - MARGIN;
  }

  newPage(): void {
    this.page = this.doc.addPage([PAGE_W, PAGE_H]);
    this.y = PAGE_H - MARGIN;
  }

  ensureSpace(needed: number): void {
    if (this.y - needed < MARGIN + 24) {
      this.newPage();
    }
  }

  drawWrappedText(
    text: string,
    opts: {
      x?: number;
      maxWidth?: number;
      size?: number;
      font?: PDFFont;
      color?: ReturnType<typeof rgb>;
      lineHeight?: number;
    } = {}
  ): void {
    const x = opts.x ?? MARGIN;
    const maxWidth = opts.maxWidth ?? CONTENT_W;
    const size = opts.size ?? 9.5;
    const font = opts.font ?? this.fontRegular;
    const color = opts.color ?? C_TEXT;
    const lineHeight = opts.lineHeight ?? size * 1.42;

    const lines = wrapLines(text, font, size, maxWidth);
    for (const line of lines) {
      this.ensureSpace(lineHeight);
      this.page.drawText(line, { x, y: this.y, size, font, color });
      this.y -= lineHeight;
    }
  }

  drawBulletList(
    items: string[],
    prefix = "*",
    opts: { size?: number; indent?: number } = {}
  ): void {
    const size = opts.size ?? 9;
    const indent = opts.indent ?? 10;
    const lineHeight = size * 1.4;

    for (const item of items) {
      const lines = wrapLines(item, this.fontRegular, size, CONTENT_W - indent - 14);
      if (lines.length === 0) continue;
      this.ensureSpace(lineHeight * lines.length + 2);

      this.page.drawText(prefix, {
        x: MARGIN + indent,
        y: this.y,
        size,
        font: this.fontBold,
        color: C_INDIGO,
      });

      for (const line of lines) {
        this.ensureSpace(lineHeight);
        this.page.drawText(line, {
          x: MARGIN + indent + 14,
          y: this.y,
          size,
          font: this.fontRegular,
          color: C_TEXT,
        });
        this.y -= lineHeight;
      }
      this.y -= 1.5;
    }
  }
}

function drawScoreBarChart(cursor: PdfCursor, tasks: TaskOutput[]): void {
  const chartH = 44 + tasks.length * 32;
  cursor.ensureSpace(chartH + 24);

  cursor.page.drawText("1. Quality & Diversity Score Graph", {
    x: MARGIN,
    y: cursor.y,
    size: 12,
    font: cursor.fontBold,
    color: C_DARK,
  });
  cursor.y -= 16;

  // Legend
  cursor.page.drawRectangle({ x: MARGIN, y: cursor.y - 2, width: 10, height: 8, color: C_INDIGO });
  cursor.page.drawText("Quality Score (%)", {
    x: MARGIN + 14,
    y: cursor.y,
    size: 8,
    font: cursor.fontRegular,
    color: C_MUTED,
  });
  cursor.page.drawRectangle({ x: MARGIN + 105, y: cursor.y - 2, width: 10, height: 8, color: C_EMERALD });
  cursor.page.drawText("Diversity Score (%)", {
    x: MARGIN + 119,
    y: cursor.y,
    size: 8,
    font: cursor.fontRegular,
    color: C_MUTED,
  });
  cursor.y -= 14;

  const boxTop = cursor.y;
  const boxH = tasks.length * 30 + 24;
  cursor.page.drawRectangle({
    x: MARGIN,
    y: boxTop - boxH,
    width: CONTENT_W,
    height: boxH,
    color: C_BG_SOFT,
    borderColor: C_BORDER,
    borderWidth: 1,
  });

  const labelW = 148;
  const chartLeft = MARGIN + labelW + 8;
  const chartW = CONTENT_W - labelW - 50;

  // Gridlines (0%, 50%, 100%)
  for (const pct of [0, 0.5, 1]) {
    const gx = chartLeft + chartW * pct;
    cursor.page.drawLine({
      start: { x: gx, y: boxTop - 8 },
      end: { x: gx, y: boxTop - boxH + 16 },
      thickness: 0.6,
      color: C_BORDER,
    });
    cursor.page.drawText(`${Math.round(pct * 100)}%`, {
      x: gx - 8,
      y: boxTop - boxH + 5,
      size: 7,
      font: cursor.fontRegular,
      color: C_MUTED,
    });
  }

  let rowY = boxTop - 16;
  for (const task of tasks) {
    const shortTitle = sanitizePdfText(task.title).slice(0, 22);
    cursor.page.drawText(`${task.id} ${shortTitle}`, {
      x: MARGIN + 8,
      y: rowY - 4,
      size: 7.5,
      font: cursor.fontBold,
      color: C_DARK,
    });

    const q = Math.max(0, Math.min(1, task.qualityScore));
    const d = Math.max(0, Math.min(1, task.diversityScore));

    // Quality bar
    cursor.page.drawRectangle({
      x: chartLeft,
      y: rowY,
      width: Math.max(2, chartW * q),
      height: 7,
      color: C_INDIGO,
    });
    cursor.page.drawText(`${Math.round(q * 100)}%`, {
      x: chartLeft + chartW * q + 4,
      y: rowY,
      size: 7,
      font: cursor.fontRegular,
      color: C_INDIGO_DARK,
    });

    // Diversity bar
    cursor.page.drawRectangle({
      x: chartLeft,
      y: rowY - 10,
      width: Math.max(2, chartW * d),
      height: 7,
      color: C_EMERALD,
    });
    cursor.page.drawText(`${Math.round(d * 100)}%`, {
      x: chartLeft + chartW * d + 4,
      y: rowY - 10,
      size: 7,
      font: cursor.fontRegular,
      color: C_DARK,
    });

    rowY -= 30;
  }

  cursor.y = boxTop - boxH - 18;
}

function drawTaskModuleGraph(cursor: PdfCursor, tasks: TaskOutput[]): void {
  const uniqueModules = Array.from(
    new Set(tasks.flatMap((t) => t.repositoryContext.modules))
  ).slice(0, 10);

  const rows = Math.max(tasks.length, uniqueModules.length, 1);
  const boxH = Math.max(150, rows * 24 + 28);
  cursor.ensureSpace(boxH + 34);

  cursor.page.drawText("2. Task-to-Module Coverage Graph", {
    x: MARGIN,
    y: cursor.y,
    size: 12,
    font: cursor.fontBold,
    color: C_DARK,
  });
  cursor.y -= 14;

  const boxTop = cursor.y;
  cursor.page.drawRectangle({
    x: MARGIN,
    y: boxTop - boxH,
    width: CONTENT_W,
    height: boxH,
    color: C_BG_SOFT,
    borderColor: C_BORDER,
    borderWidth: 1,
  });

  const leftX = MARGIN + 16;
  const leftW = 160;
  const rightW = 160;
  const rightX = MARGIN + CONTENT_W - rightW - 16;

  const taskPositions = new Map<string, { x: number; y: number }>();
  const modPositions = new Map<string, { x: number; y: number }>();

  const taskStep = (boxH - 24) / Math.max(tasks.length, 1);
  tasks.forEach((task, idx) => {
    const cy = boxTop - 20 - idx * taskStep - taskStep / 2 + 6;
    taskPositions.set(task.id, { x: leftX + leftW, y: cy + 9 });
  });

  const modStep = (boxH - 24) / Math.max(uniqueModules.length, 1);
  uniqueModules.forEach((mod, idx) => {
    const cy = boxTop - 20 - idx * modStep - modStep / 2 + 6;
    modPositions.set(mod, { x: rightX, y: cy + 9 });
  });

  // Draw connecting edges first
  const palette = [
    C_INDIGO,
    C_EMERALD,
    C_AMBER,
    rgb(0.55, 0.36, 0.96),
    rgb(0.08, 0.58, 0.88),
  ];

  tasks.forEach((task, idx) => {
    const from = taskPositions.get(task.id);
    if (!from) return;
    const edgeColor = palette[idx % palette.length];
    for (const mod of task.repositoryContext.modules) {
      const to = modPositions.get(mod);
      if (!to) continue;
      cursor.page.drawLine({
        start: from,
        end: to,
        thickness: 1.3,
        color: edgeColor,
      });
    }
  });

  // Draw task nodes
  tasks.forEach((task, idx) => {
    const pos = taskPositions.get(task.id)!;
    const nodeY = pos.y - 9;
    const color = palette[idx % palette.length];
    cursor.page.drawRectangle({
      x: leftX,
      y: nodeY,
      width: leftW,
      height: 18,
      color: C_WHITE,
      borderColor: color,
      borderWidth: 1.4,
    });
    const label = sanitizePdfText(`${task.id}: ${task.title}`).slice(0, 27);
    cursor.page.drawText(label, {
      x: leftX + 6,
      y: nodeY + 5.5,
      size: 7.5,
      font: cursor.fontBold,
      color: C_DARK,
    });
  });

  // Draw module nodes
  uniqueModules.forEach((mod) => {
    const pos = modPositions.get(mod)!;
    const nodeY = pos.y - 9;
    cursor.page.drawRectangle({
      x: rightX,
      y: nodeY,
      width: rightW,
      height: 18,
      color: C_INDIGO_DARK,
    });
    const label = sanitizePdfText(mod).slice(0, 26);
    cursor.page.drawText(label, {
      x: rightX + 8,
      y: nodeY + 5.5,
      size: 7.5,
      font: cursor.fontMono,
      color: C_WHITE,
    });
  });

  cursor.y = boxTop - boxH - 18;
}

export async function generateTasksPdf(input: PdfExportInput): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const fontRegular = await doc.embedFont(StandardFonts.Helvetica);
  const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);
  const fontMono = await doc.embedFont(StandardFonts.Courier);

  const cursor = new PdfCursor(doc, fontRegular, fontBold, fontMono);
  const { bundle, architecture } = input;

  // Header Banner
  const bannerH = 66;
  cursor.page.drawRectangle({
    x: MARGIN,
    y: cursor.y - bannerH,
    width: CONTENT_W,
    height: bannerH,
    color: C_INDIGO_DARK,
  });
  cursor.page.drawText("RepoForge AI - Feature Task Factory Report", {
    x: MARGIN + 16,
    y: cursor.y - 24,
    size: 16,
    font: fontBold,
    color: C_WHITE,
  });
  cursor.page.drawText(
    sanitizePdfText(`Repository: ${bundle.repoUrl}  |  Commit: ${bundle.commitSha.slice(0, 12)}`),
    {
      x: MARGIN + 16,
      y: cursor.y - 44,
      size: 9,
      font: fontRegular,
      color: rgb(0.82, 0.84, 0.98),
    }
  );
  cursor.y -= bannerH + 16;

  // Metadata Summary Cards
  const metaRows = [
    `Run ID: ${bundle.runId}   |   Branch: ${input.branch ?? architecture?.branch ?? "default"}   |   Generated: ${bundle.generatedAt.slice(0, 19).replace("T", " ")} UTC`,
    `Baseline: ${bundle.baselinePassed ? "Verified Passing" : "Failed (Override Enabled)"}   |   Tokens Used: ${(input.tokenUsage ?? 0).toLocaleString()}   |   Tasks: ${bundle.tasks.length}`,
  ];
  if (architecture) {
    metaRows.push(
      `Stack: ${architecture.detectedLanguage} / ${architecture.framework}   |   Package Manager: ${architecture.packageManager}   |   Tests: ${architecture.tests.framework ?? "custom"} (${architecture.tests.testFiles.length} files)`
    );
  }
  if (input.baselineSummary?.testCommand) {
    metaRows.push(
      `Test Command: ${input.baselineSummary.testCommand}   |   Duration: ${input.baselineSummary.durationMs ? `${Math.round(input.baselineSummary.durationMs / 1000)}s` : "N/A"}`
    );
  }

  const metaBoxH = metaRows.length * 15 + 16;
  cursor.page.drawRectangle({
    x: MARGIN,
    y: cursor.y - metaBoxH,
    width: CONTENT_W,
    height: metaBoxH,
    color: C_BG_SOFT,
    borderColor: C_BORDER,
    borderWidth: 1,
  });
  let metaY = cursor.y - 16;
  for (const row of metaRows) {
    cursor.page.drawText(sanitizePdfText(row), {
      x: MARGIN + 12,
      y: metaY,
      size: 8.5,
      font: fontRegular,
      color: C_TEXT,
    });
    metaY -= 15;
  }
  cursor.y -= metaBoxH + 18;

  // Graphs on Page 1
  drawScoreBarChart(cursor, bundle.tasks);
  drawTaskModuleGraph(cursor, bundle.tasks);

  // Page 2: Architecture Overview (if available)
  if (architecture) {
    cursor.newPage();
    cursor.page.drawText("Architecture Map Summary", {
      x: MARGIN,
      y: cursor.y,
      size: 14,
      font: fontBold,
      color: C_DARK,
    });
    cursor.y -= 18;

    if (architecture.narrative.overview) {
      cursor.page.drawText("Overview", {
        x: MARGIN,
        y: cursor.y,
        size: 10,
        font: fontBold,
        color: C_INDIGO_DARK,
      });
      cursor.y -= 13;
      cursor.drawWrappedText(architecture.narrative.overview);
      cursor.y -= 8;
    }

    if (architecture.narrative.apiSurface) {
      cursor.page.drawText("API Surface", {
        x: MARGIN,
        y: cursor.y,
        size: 10,
        font: fontBold,
        color: C_INDIGO_DARK,
      });
      cursor.y -= 13;
      cursor.drawWrappedText(architecture.narrative.apiSurface);
      cursor.y -= 8;
    }

    if (architecture.narrative.dataModel) {
      cursor.page.drawText("Data Model", {
        x: MARGIN,
        y: cursor.y,
        size: 10,
        font: fontBold,
        color: C_INDIGO_DARK,
      });
      cursor.y -= 13;
      cursor.drawWrappedText(architecture.narrative.dataModel);
      cursor.y -= 8;
    }

    if (architecture.modules.length > 0) {
      cursor.ensureSpace(40);
      cursor.page.drawText(`Detected Modules (${architecture.modules.length})`, {
        x: MARGIN,
        y: cursor.y,
        size: 11,
        font: fontBold,
        color: C_DARK,
      });
      cursor.y -= 14;

      for (const mod of architecture.modules.slice(0, 16)) {
        cursor.ensureSpace(26);
        const modHeader = `${mod.name} (${mod.files.length} files)`;
        cursor.page.drawText(sanitizePdfText(modHeader), {
          x: MARGIN + 8,
          y: cursor.y,
          size: 8.5,
          font: fontBold,
          color: C_INDIGO,
        });
        cursor.y -= 11;
        if (mod.purpose) {
          cursor.drawWrappedText(mod.purpose, {
            x: MARGIN + 14,
            maxWidth: CONTENT_W - 14,
            size: 8.5,
          });
        }
        cursor.y -= 4;
      }
    }
  }

  // Detailed Task Pages
  cursor.newPage();
  cursor.page.drawText("Detailed Feature Task Specifications", {
    x: MARGIN,
    y: cursor.y,
    size: 14,
    font: fontBold,
    color: C_DARK,
  });
  cursor.y -= 20;

  for (const task of bundle.tasks) {
    cursor.ensureSpace(160);

    // Task Header Box
    cursor.page.drawRectangle({
      x: MARGIN,
      y: cursor.y - 36,
      width: CONTENT_W,
      height: 36,
      color: C_INDIGO_DARK,
    });
    cursor.page.drawText(sanitizePdfText(`${task.id}: ${task.title}`), {
      x: MARGIN + 10,
      y: cursor.y - 15,
      size: 10.5,
      font: fontBold,
      color: C_WHITE,
    });
    cursor.page.drawText(
      `Category: ${task.category}  |  Quality: ${Math.round(task.qualityScore * 100)}%  |  Diversity: ${Math.round(task.diversityScore * 100)}%  |  Commit: ${task.baselineCommitSha.slice(0, 7)}`,
      {
        x: MARGIN + 10,
        y: cursor.y - 29,
        size: 7.5,
        font: fontRegular,
        color: rgb(0.84, 0.87, 0.98),
      }
    );
    cursor.y -= 48;

    if (task.baselineWarning) {
      cursor.drawWrappedText(
        "WARNING: Baseline tests failed on this commit; generated under baseline override.",
        { size: 8.5, font: fontBold, color: C_ROSE }
      );
      cursor.y -= 4;
    }

    cursor.page.drawText("Description", {
      x: MARGIN,
      y: cursor.y,
      size: 9.5,
      font: fontBold,
      color: C_DARK,
    });
    cursor.y -= 13;
    cursor.drawWrappedText(task.description, { size: 9 });
    cursor.y -= 6;

    cursor.ensureSpace(28);
    cursor.page.drawText("Expected Behavior", {
      x: MARGIN,
      y: cursor.y,
      size: 9.5,
      font: fontBold,
      color: C_DARK,
    });
    cursor.y -= 13;
    cursor.drawBulletList(task.expectedBehavior, "*");
    cursor.y -= 4;

    cursor.ensureSpace(28);
    cursor.page.drawText("Acceptance Criteria", {
      x: MARGIN,
      y: cursor.y,
      size: 9.5,
      font: fontBold,
      color: C_DARK,
    });
    cursor.y -= 13;
    cursor.drawBulletList(task.acceptanceCriteria, "[ ]");
    cursor.y -= 4;

    cursor.ensureSpace(44);
    cursor.page.drawText("Repository Context", {
      x: MARGIN,
      y: cursor.y,
      size: 9.5,
      font: fontBold,
      color: C_DARK,
    });
    cursor.y -= 13;
    cursor.drawWrappedText(
      `Modules: ${task.repositoryContext.modules.join(", ") || "None"}`,
      { x: MARGIN + 10, maxWidth: CONTENT_W - 10, size: 8.5, font: fontMono }
    );
    cursor.drawWrappedText(
      `Files: ${task.repositoryContext.files.join(", ") || "None"}`,
      { x: MARGIN + 10, maxWidth: CONTENT_W - 10, size: 8.5, font: fontMono }
    );
    cursor.drawWrappedText(
      `Models: ${task.repositoryContext.models.join(", ") || "None"}`,
      { x: MARGIN + 10, maxWidth: CONTENT_W - 10, size: 8.5, font: fontMono }
    );
    cursor.y -= 6;

    cursor.ensureSpace(28);
    cursor.page.drawText("Implementation Hints", {
      x: MARGIN,
      y: cursor.y,
      size: 9.5,
      font: fontBold,
      color: C_DARK,
    });
    cursor.y -= 13;
    cursor.drawBulletList(task.implementationHints, "-");
    cursor.y -= 4;

    cursor.ensureSpace(28);
    cursor.page.drawText("Validation Requirements", {
      x: MARGIN,
      y: cursor.y,
      size: 9.5,
      font: fontBold,
      color: C_DARK,
    });
    cursor.y -= 13;
    cursor.drawBulletList(task.validationRequirements, ">");

    if (task.validationNotes.length > 0) {
      cursor.y -= 4;
      cursor.drawWrappedText(`QA Notes: ${task.validationNotes.join(" | ")}`, {
        size: 8.5,
        color: C_MUTED,
      });
    }

    cursor.y -= 16;
  }

  // Page numbers footer on all pages
  const pages = doc.getPages();
  pages.forEach((p, idx) => {
    p.drawText(`RepoForge AI  |  Page ${idx + 1} of ${pages.length}`, {
      x: MARGIN,
      y: 20,
      size: 8,
      font: fontRegular,
      color: C_MUTED,
    });
  });

  return doc.save();
}
