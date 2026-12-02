import fs from "node:fs/promises";
import path from "node:path";
import ts from "typescript";
import type {
  ArchitectureMap,
  FileFacts,
  Snapshot,
  SnapshotFile,
} from "@repoforge/shared";

const IGNORED_DIRS = new Set([
  ".git",
  "node_modules",
  "dist",
  "build",
  ".next",
  ".nuxt",
  ".output",
  "coverage",
  "__pycache__",
  ".pytest_cache",
  ".mypy_cache",
  ".venv",
  "venv",
  ".tox",
  "vendor",
  "target",
]);

const IGNORED_FILES = new Set([
  "package-lock.json",
  "pnpm-lock.yaml",
  "yarn.lock",
  "bun.lockb",
  "poetry.lock",
  "uv.lock",
  "Pipfile.lock",
]);

const DEFAULT_MAX_FILE_BYTES = Number(process.env.MAX_FILE_BYTES ?? 262_144);
const MAX_EXCERPT_CHARS = 2400;
const MAX_SNAPSHOT_FILES = 250;

export function detectLanguage(filePath: string): FileFacts["language"] {
  const ext = path.extname(filePath).toLowerCase();
  if (ext === ".ts" || ext === ".tsx" || ext === ".mts" || ext === ".cts") {
    return "typescript";
  }
  if (ext === ".js" || ext === ".jsx" || ext === ".mjs" || ext === ".cjs") {
    return "javascript";
  }
  if (ext === ".py") return "python";
  if (ext === ".prisma") return "prisma";
  if (ext === ".sql") return "sql";
  if (ext === ".json") return "json";
  if (ext === ".md" || ext === ".mdx") return "markdown";
  return "other";
}

function isBinaryContent(buf: Buffer): boolean {
  const checkLen = Math.min(buf.length, 512);
  for (let i = 0; i < checkLen; i++) {
    if (buf[i] === 0) return true;
  }
  return false;
}

export function extractTypeScriptFacts(
  relPath: string,
  content: string,
  language: "typescript" | "javascript",
  sizeBytes: number
): FileFacts {
  const scriptKind = relPath.endsWith("x")
    ? language === "typescript"
      ? ts.ScriptKind.TSX
      : ts.ScriptKind.JSX
    : language === "typescript"
      ? ts.ScriptKind.TS
      : ts.ScriptKind.JS;

  const sourceFile = ts.createSourceFile(
    relPath,
    content,
    ts.ScriptTarget.Latest,
    true,
    scriptKind
  );

  const exports: string[] = [];
  const classes: string[] = [];
  const functions: string[] = [];
  const routes: FileFacts["routes"] = [];
  const models: FileFacts["models"] = [];

  const isNextRouteFile = /(?:^|\/)app\/(.*)\/route\.(ts|js|tsx|jsx)$/.exec(
    relPath.replace(/\\/g, "/")
  );

  function hasExportModifier(node: ts.Node): boolean {
    if (!ts.canHaveModifiers(node)) return false;
    const mods = ts.getModifiers(node);
    return Boolean(mods?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword));
  }

  function visit(node: ts.Node): void {
    if (ts.isFunctionDeclaration(node) && node.name) {
      const name = node.name.text;
      functions.push(name);
      if (hasExportModifier(node)) {
        exports.push(name);
        if (
          isNextRouteFile &&
          ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS", "HEAD"].includes(name)
        ) {
          const apiPath = "/" + isNextRouteFile[1].replace(/\[([^\]]+)\]/g, ":$1");
          routes.push({ method: name, path: apiPath, handler: name });
        }
      }
    } else if (ts.isClassDeclaration(node) && node.name) {
      const name = node.name.text;
      classes.push(name);
      if (hasExportModifier(node)) exports.push(name);
    } else if (ts.isInterfaceDeclaration(node) || ts.isTypeAliasDeclaration(node)) {
      if (hasExportModifier(node)) exports.push(node.name.text);
    } else if (ts.isVariableStatement(node)) {
      const exported = hasExportModifier(node);
      for (const decl of node.declarationList.declarations) {
        if (ts.isIdentifier(decl.name)) {
          const varName = decl.name.text;
          if (exported) exports.push(varName);
          if (
            decl.initializer &&
            (ts.isArrowFunction(decl.initializer) ||
              ts.isFunctionExpression(decl.initializer))
          ) {
            functions.push(varName);
          }
          if (
            decl.initializer &&
            ts.isCallExpression(decl.initializer) &&
            decl.initializer.expression.getText(sourceFile).includes("Schema")
          ) {
            models.push({ name: varName, fields: [] });
          }
        }
      }
    } else if (ts.isCallExpression(node)) {
      const exprText = node.expression.getText(sourceFile);
      const routeMatch = /\.(get|post|put|patch|delete)$/i.exec(exprText);
      if (routeMatch && node.arguments.length >= 1) {
        const firstArg = node.arguments[0];
        if (ts.isStringLiteral(firstArg)) {
          routes.push({
            method: routeMatch[1].toUpperCase(),
            path: firstArg.text,
          });
        }
      }
    }
    ts.forEachChild(node, visit);
  }

  visit(sourceFile);

  return {
    path: relPath,
    language,
    sizeBytes,
    exports: [...new Set(exports)].slice(0, 30),
    classes: [...new Set(classes)].slice(0, 20),
    functions: [...new Set(functions)].slice(0, 40),
    routes: routes.slice(0, 30),
    models: models.slice(0, 20),
  };
}

export function extractPythonFacts(
  relPath: string,
  content: string,
  sizeBytes: number
): FileFacts {
  const classes: string[] = [];
  const functions: string[] = [];
  const exports: string[] = [];
  const routes: FileFacts["routes"] = [];
  const models: FileFacts["models"] = [];

  const lines = content.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    const classMatch = /^class\s+([A-Za-z_][A-Za-z0-9_]*)\s*(?:\(([^)]*)\))?:/.exec(line);
    if (classMatch) {
      const name = classMatch[1];
      const bases = classMatch[2] ?? "";
      classes.push(name);
      exports.push(name);
      if (/BaseModel|Model|SQLModel|Base|Schema/.test(bases)) {
        const fields: string[] = [];
        for (let j = i + 1; j < Math.min(i + 25, lines.length); j++) {
          const fieldLine = lines[j];
          if (/^\S/.test(fieldLine)) break;
          const fieldMatch = /^\s+([a-zA-Z_][a-zA-Z0-9_]*)\s*(?::|=)/.exec(fieldLine);
          if (fieldMatch && !fieldMatch[1].startsWith("_")) {
            fields.push(fieldMatch[1]);
          }
        }
        models.push({ name, fields });
      }
    }

    const fnMatch = /^(?:async\s+)?def\s+([A-Za-z_][A-Za-z0-9_]*)\s*\(/.exec(line);
    if (fnMatch) {
      const fnName = fnMatch[1];
      functions.push(fnName);
      if (!fnName.startsWith("_")) exports.push(fnName);
    }

    const routeDecoMatch =
      /@[A-Za-z_][A-Za-z0-9_]*\.(get|post|put|patch|delete|route)\(\s*["']([^"']+)["']/.exec(
        line
      );
    if (routeDecoMatch) {
      let handler: string | undefined;
      for (let j = i + 1; j < Math.min(i + 4, lines.length); j++) {
        const nextFn = /^(?:async\s+)?def\s+([A-Za-z_][A-Za-z0-9_]*)/.exec(lines[j]);
        if (nextFn) {
          handler = nextFn[1];
          break;
        }
      }
      routes.push({
        method: routeDecoMatch[1].toUpperCase(),
        path: routeDecoMatch[2],
        ...(handler ? { handler } : {}),
      });
    }
  }

  return {
    path: relPath,
    language: "python",
    sizeBytes,
    exports: [...new Set(exports)].slice(0, 30),
    classes: [...new Set(classes)].slice(0, 20),
    functions: [...new Set(functions)].slice(0, 40),
    routes: routes.slice(0, 30),
    models: models.slice(0, 20),
  };
}

export function extractPrismaFacts(
  relPath: string,
  content: string,
  sizeBytes: number
): FileFacts {
  const models: FileFacts["models"] = [];
  const modelRegex = /model\s+([A-Za-z_][A-Za-z0-9_]*)\s*\{([^}]*)\}/g;
  let match: RegExpExecArray | null;
  while ((match = modelRegex.exec(content)) !== null) {
    const name = match[1];
    const body = match[2];
    const fields = body
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l && !l.startsWith("//") && !l.startsWith("@@"))
      .map((l) => l.split(/\s+/)[0])
      .filter(Boolean);
    models.push({ name, fields });
  }

  return {
    path: relPath,
    language: "prisma",
    sizeBytes,
    exports: models.map((m) => m.name),
    classes: [],
    functions: [],
    routes: [],
    models,
  };
}

export function extractSqlFacts(
  relPath: string,
  content: string,
  sizeBytes: number
): FileFacts {
  const models: FileFacts["models"] = [];
  const tableRegex = /CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?["`]?([A-Za-z_][A-Za-z0-9_]*)["`]?\s*\(([^;]+)\)/gi;
  let match: RegExpExecArray | null;
  while ((match = tableRegex.exec(content)) !== null) {
    const name = match[1];
    const cols = match[2]
      .split(",")
      .map((c) => c.trim().split(/\s+/)[0]?.replace(/["`]/g, ""))
      .filter((c) => c && !/^(PRIMARY|FOREIGN|CONSTRAINT|UNIQUE|CHECK|INDEX)$/i.test(c));
    models.push({ name, fields: cols });
  }
  return {
    path: relPath,
    language: "sql",
    sizeBytes,
    exports: [],
    classes: [],
    functions: [],
    routes: [],
    models,
  };
}

export function extractFileFacts(
  relPath: string,
  content: string,
  sizeBytes: number
): FileFacts {
  const language = detectLanguage(relPath);
  if (language === "typescript" || language === "javascript") {
    return extractTypeScriptFacts(relPath, content, language, sizeBytes);
  }
  if (language === "python") {
    return extractPythonFacts(relPath, content, sizeBytes);
  }
  if (language === "prisma") {
    return extractPrismaFacts(relPath, content, sizeBytes);
  }
  if (language === "sql") {
    return extractSqlFacts(relPath, content, sizeBytes);
  }
  return {
    path: relPath,
    language,
    sizeBytes,
    exports: [],
    classes: [],
    functions: [],
    routes: [],
    models: [],
  };
}

function isTestFilePath(relPath: string): boolean {
  const normalized = relPath.replace(/\\/g, "/");
  return (
    /(?:^|\/)(?:__tests__|tests|test)\//.test(normalized) ||
    /\.(?:test|spec)\.[jt]sx?$/.test(normalized) ||
    /(?:^|\/)test_[^/]+\.py$/.test(normalized) ||
    /_test\.py$/.test(normalized)
  );
}

function parseRequirementsTxt(raw: string): Record<string, string> {
  const deps: Record<string, string> = {};
  for (const line of raw.split(/\r?\n/)) {
    const cleaned = line.trim().split("#")[0]?.trim();
    if (!cleaned || cleaned.startsWith("-")) continue;
    const match = /^([A-Za-z0-9_.-]+)(?:\[[^\]]+\])?\s*([=<>!~]+.+)?$/.exec(cleaned);
    if (match) {
      deps[match[1]] = (match[2] ?? "*").trim();
    }
  }
  return deps;
}

function parsePyprojectDeps(raw: string): Record<string, string> {
  const deps: Record<string, string> = {};
  const depMatches = raw.matchAll(/["']([A-Za-z0-9_.-]+)(?:[=<>!~][^"']*)?["']/g);
  for (const m of depMatches) {
    if (m[1]) deps[m[1]] = "*";
  }
  return deps;
}

function groupModuleName(relPath: string): string {
  const normalized = relPath.replace(/\\/g, "/");
  const parts = normalized.split("/");
  if (parts.length === 1) return "root";
  if ((parts[0] === "src" || parts[0] === "app" || parts[0] === "lib" || parts[0] === "packages") && parts.length >= 2) {
    return `${parts[0]}/${parts[1]}`;
  }
  return parts[0];
}

export async function analyzeCodebase(params: {
  workDir: string;
  repoUrl: string;
  commitSha: string;
  branch: string;
  maxFileBytes?: number;
}): Promise<{ snapshot: Snapshot; architecture: ArchitectureMap }> {
  const maxFileBytes = params.maxFileBytes ?? DEFAULT_MAX_FILE_BYTES;
  const snapshotFiles: SnapshotFile[] = [];
  const allFilePaths: string[] = [];
  let totalBytes = 0;

  async function walk(current: string): Promise<void> {
    const entries = await fs.readdir(current, { withFileTypes: true });
    entries.sort((a, b) => a.name.localeCompare(b.name));
    for (const entry of entries) {
      if (entry.isSymbolicLink()) continue;
      if (entry.isDirectory()) {
        if (IGNORED_DIRS.has(entry.name)) continue;
        await walk(path.join(current, entry.name));
      } else if (entry.isFile()) {
        if (IGNORED_FILES.has(entry.name)) continue;
        const fullPath = path.join(current, entry.name);
        const relPath = path.relative(params.workDir, fullPath).replace(/\\/g, "/");
        const stat = await fs.stat(fullPath);
        allFilePaths.push(relPath);
        totalBytes += stat.size;
        if (stat.size > maxFileBytes) continue;
        if (snapshotFiles.length >= MAX_SNAPSHOT_FILES) continue;

        const lang = detectLanguage(relPath);
        if (
          lang === "other" &&
          !relPath.endsWith(".toml") &&
          !relPath.endsWith(".txt") &&
          !relPath.endsWith(".yaml") &&
          !relPath.endsWith(".yml") &&
          !relPath.endsWith(".html") &&
          !relPath.endsWith(".htm") &&
          !relPath.endsWith(".css")
        ) {
          continue;
        }

        const buf = await fs.readFile(fullPath);
        if (isBinaryContent(buf)) continue;
        const content = buf.toString("utf8");
        const facts = extractFileFacts(relPath, content, stat.size);
        const excerpt =
          content.length > MAX_EXCERPT_CHARS
            ? content.slice(0, MAX_EXCERPT_CHARS) + "\n// ... [truncated]"
            : content;

        snapshotFiles.push({
          path: relPath,
          language: lang,
          sizeBytes: stat.size,
          excerpt,
          facts,
        });
      }
    }
  }

  await walk(params.workDir);

  let readmeExcerpt = "";
  const readmeFile = snapshotFiles.find((f) => /^readme\.md$/i.test(f.path));
  if (readmeFile) {
    readmeExcerpt = readmeFile.excerpt;
  }

  let packageJson: Record<string, unknown> | undefined;
  let requirementsTxt: string | undefined;
  let pyprojectToml: string | undefined;

  const pkgPath = path.join(params.workDir, "package.json");
  try {
    packageJson = JSON.parse(await fs.readFile(pkgPath, "utf8")) as Record<string, unknown>;
  } catch {
    // No package.json
  }

  try {
    requirementsTxt = await fs.readFile(path.join(params.workDir, "requirements.txt"), "utf8");
  } catch {
    // No requirements.txt
  }

  try {
    pyprojectToml = await fs.readFile(path.join(params.workDir, "pyproject.toml"), "utf8");
  } catch {
    // No pyproject.toml
  }

  const runtimeDeps: Record<string, string> = {};
  const devDeps: Record<string, string> = {};

  if (packageJson) {
    Object.assign(
      runtimeDeps,
      (packageJson.dependencies as Record<string, string> | undefined) ?? {}
    );
    Object.assign(
      devDeps,
      (packageJson.devDependencies as Record<string, string> | undefined) ?? {}
    );
  }
  if (requirementsTxt) {
    Object.assign(runtimeDeps, parseRequirementsTxt(requirementsTxt));
  }
  if (pyprojectToml) {
    Object.assign(runtimeDeps, parsePyprojectDeps(pyprojectToml));
  }

  const moduleMap = new Map<
    string,
    {
      name: string;
      path: string;
      exports: Set<string>;
      classes: Set<string>;
      functions: Set<string>;
      files: string[];
    }
  >();

  const routes: ArchitectureMap["routes"] = [];
  const models: ArchitectureMap["models"] = [];
  const testFiles: string[] = [];

  for (const file of snapshotFiles) {
    if (isTestFilePath(file.path)) {
      testFiles.push(file.path);
    }

    const modName = groupModuleName(file.path);
    let mod = moduleMap.get(modName);
    if (!mod) {
      mod = {
        name: modName,
        path: modName === "root" ? "." : modName,
        exports: new Set(),
        classes: new Set(),
        functions: new Set(),
        files: [],
      };
      moduleMap.set(modName, mod);
    }
    mod.files.push(file.path);
    file.facts.exports.forEach((e) => mod.exports.add(e));
    file.facts.classes.forEach((c) => mod.classes.add(c));
    file.facts.functions.forEach((fn) => mod.functions.add(fn));

    for (const r of file.facts.routes) {
      routes.push({
        method: r.method,
        path: r.path,
        file: file.path,
        ...(r.handler ? { handler: r.handler } : {}),
      });
    }
    for (const m of file.facts.models) {
      models.push({
        name: m.name,
        source: file.path,
        fields: m.fields,
      });
    }
  }

  const hasTs = snapshotFiles.some((f) => f.language === "typescript");
  const hasJs = snapshotFiles.some((f) => f.language === "javascript");
  const hasPy = snapshotFiles.some((f) => f.language === "python");

  const detectedLanguage =
    hasTs && hasPy
      ? "TypeScript / Python"
      : hasTs
        ? "TypeScript"
        : hasJs
          ? "JavaScript"
          : hasPy
            ? "Python"
            : "Unknown";

  let packageManager = "unknown";
  if (allFilePaths.includes("pnpm-lock.yaml")) packageManager = "pnpm";
  else if (allFilePaths.includes("yarn.lock")) packageManager = "yarn";
  else if (allFilePaths.includes("bun.lockb")) packageManager = "bun";
  else if (packageJson) packageManager = "npm";
  else if (pyprojectToml?.includes("[tool.poetry]")) packageManager = "poetry";
  else if (requirementsTxt || pyprojectToml) packageManager = "pip";

  let framework = "custom";
  if (runtimeDeps["next"]) framework = "Next.js";
  else if (runtimeDeps["express"]) framework = "Express";
  else if (runtimeDeps["fastify"]) framework = "Fastify";
  else if (runtimeDeps["fastapi"] || runtimeDeps["FastAPI"]) framework = "FastAPI";
  else if (runtimeDeps["flask"] || runtimeDeps["Flask"]) framework = "Flask";
  else if (runtimeDeps["django"] || runtimeDeps["Django"]) framework = "Django";
  else if (runtimeDeps["react"]) framework = "React";

  let testFramework: string | undefined;
  if (devDeps["vitest"] || runtimeDeps["vitest"]) testFramework = "vitest";
  else if (devDeps["jest"] || runtimeDeps["jest"]) testFramework = "jest";
  else if (runtimeDeps["pytest"] || devDeps["pytest"] || hasPy) testFramework = "pytest";
  else if (
    typeof packageJson?.scripts === "object" &&
    packageJson.scripts !== null &&
    "test" in packageJson.scripts
  ) {
    testFramework = "node-script";
  }

  const entryCandidates = [
    "src/index.ts",
    "src/main.ts",
    "src/app.ts",
    "src/server.ts",
    "index.ts",
    "index.js",
    "app/layout.tsx",
    "app/page.tsx",
    "main.py",
    "app.py",
    "src/main.py",
    "manage.py",
  ];
  const entryPoints = entryCandidates.filter((p) => allFilePaths.includes(p));

  const snapshot: Snapshot = {
    repoUrl: params.repoUrl,
    commitSha: params.commitSha,
    branch: params.branch,
    fileCount: allFilePaths.length,
    totalBytes,
    readmeExcerpt,
    packageManifests: {
      ...(packageJson ? { packageJson } : {}),
      ...(requirementsTxt ? { requirementsTxt } : {}),
      ...(pyprojectToml ? { pyprojectToml } : {}),
    },
    files: snapshotFiles,
  };

  const architecture: ArchitectureMap = {
    repoUrl: params.repoUrl,
    commitSha: params.commitSha,
    branch: params.branch,
    detectedLanguage,
    packageManager,
    framework,
    entryPoints,
    modules: [...moduleMap.values()].map((m) => ({
      name: m.name,
      path: m.path,
      purpose: "",
      exports: [...m.exports].slice(0, 25),
      classes: [...m.classes].slice(0, 15),
      functions: [...m.functions].slice(0, 25),
      files: m.files.slice(0, 40),
    })),
    routes: routes.slice(0, 60),
    models: models.slice(0, 40),
    dependencies: {
      runtime: runtimeDeps,
      dev: devDeps,
    },
    tests: {
      ...(testFramework ? { framework: testFramework } : {}),
      testFiles: testFiles.slice(0, 50),
      ...(typeof (packageJson?.scripts as Record<string, string> | undefined)?.test ===
      "string"
        ? { testCommand: `${packageManager === "npm" ? "npm test" : `${packageManager} test`}` }
        : testFramework === "pytest"
          ? { testCommand: "pytest" }
          : {}),
    },
    narrative: {
      overview: "",
      apiSurface: "",
      dataModel: "",
      extensionPoints: [],
    },
  };

  return { snapshot, architecture };
}
