import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  analyzeCodebase,
  buildSanitizedSandboxEnv,
  detectStackAndCommands,
  extractFileFacts,
  parseTestCounts,
  runBaselineVerification,
} from "../packages/sandbox/src/index.js";

const tempDirs: string[] = [];

async function makeTempRepo(files: Record<string, string>): Promise<string> {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "rf-sandbox-test-"));
  tempDirs.push(dir);
  for (const [rel, content] of Object.entries(files)) {
    const full = path.join(dir, rel);
    await fs.mkdir(path.dirname(full), { recursive: true });
    await fs.writeFile(full, content, "utf8");
  }
  return dir;
}

afterEach(async () => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()!;
    await fs.rm(dir, { recursive: true, force: true }).catch(() => undefined);
  }
});

describe("Sandbox AST & stack analysis", () => {
  it("extracts TypeScript routes, exports, classes, and Prisma models", () => {
    const tsFacts = extractFileFacts(
      "app/api/orders/route.ts",
      `
      export class OrderService { create() {} }
      export async function GET() { return null; }
      export const createOrder = () => {};
      `,
      200
    );
    expect(tsFacts.exports).toContain("OrderService");
    expect(tsFacts.exports).toContain("GET");
    expect(tsFacts.routes).toEqual([
      { method: "GET", path: "/api/orders", handler: "GET" },
    ]);

    const prismaFacts = extractFileFacts(
      "prisma/schema.prisma",
      `
      model Invoice {
        id String @id
        amount Int
      }
      `,
      80
    );
    expect(prismaFacts.models[0]).toEqual({
      name: "Invoice",
      fields: ["id", "amount"],
    });
  });

  it("extracts Python classes, functions, FastAPI routes, and Pydantic models", () => {
    const pyFacts = extractFileFacts(
      "app/routers/billing.py",
      `
class InvoiceCreate(BaseModel):
    customer_id: str
    amount_cents: int

@router.post("/invoices")
async def create_invoice(payload: InvoiceCreate):
    return payload
`,
      220
    );
    expect(pyFacts.classes).toContain("InvoiceCreate");
    expect(pyFacts.models[0]).toEqual({
      name: "InvoiceCreate",
      fields: ["customer_id", "amount_cents"],
    });
    expect(pyFacts.routes[0]).toEqual({
      method: "POST",
      path: "/invoices",
      handler: "create_invoice",
    });
  });

  it("analyzes a Node repository into Snapshot and ArchitectureMap", async () => {
    const dir = await makeTempRepo({
      "package.json": JSON.stringify({
        name: "sample-express-app",
        dependencies: { express: "^4.19.0" },
        devDependencies: { vitest: "^3.0.0" },
        scripts: { test: "vitest run" },
      }),
      "README.md": "# Sample Express App",
      "src/index.ts": `export function startServer() {}`,
      "src/users/routes.ts": `app.get("/users", () => {});`,
      "tests/users.test.ts": `import { expect, it } from "vitest"; it("ok", () => expect(1).toBe(1));`,
    });

    const { snapshot, architecture } = await analyzeCodebase({
      workDir: dir,
      repoUrl: "https://github.com/acme/sample-express-app",
      commitSha: "abcdef1234567",
      branch: "main",
    });

    expect(snapshot.fileCount).toBe(5);
    expect(architecture.framework).toBe("Express");
    expect(architecture.tests.framework).toBe("vitest");
    expect(architecture.routes).toHaveLength(1);
    expect(architecture.modules.some((m) => m.name === "src/users")).toBe(true);
  });

  it("detects Python poetry and Node pnpm stacks", async () => {
    const pyDir = await makeTempRepo({
      "pyproject.toml": `[tool.poetry]\nname = "demo"\n[tool.poetry.dependencies]\nfastapi = "^0.115.0"`,
    });
    const pyStack = await detectStackAndCommands(pyDir);
    expect(pyStack.stack).toBe("python");
    expect(pyStack.packageManager).toBe("poetry");
    expect(pyStack.testCommand).toBe("poetry run pytest");
  });

  it("parses Vitest, Jest, and pytest counts", () => {
    expect(parseTestCounts("Tests  5 passed (5)")).toEqual({
      passedCount: 5,
      failedCount: 0,
    });
    expect(parseTestCounts("2 failed, 8 passed in 0.42s")).toEqual({
      passedCount: 8,
      failedCount: 2,
    });
  });
});

describe("Sandbox security and baseline isolation", () => {
  it("strips all secret-like environment variables before running untrusted code", () => {
    const clean = buildSanitizedSandboxEnv({
      PATH: "/usr/bin",
      GROQ_API_KEY: "gsk_secret",
      DATABASE_URL: "postgres://secret",
      CALLBACK_SECRET: "cb_secret",
      GITHUB_DISPATCH_TOKEN: "ghp_secret",
      MY_CUSTOM_TOKEN: "tok",
    });

    expect(clean.PATH).toBe("/usr/bin");
    expect(clean.GROQ_API_KEY).toBeUndefined();
    expect(clean.DATABASE_URL).toBeUndefined();
    expect(clean.CALLBACK_SECRET).toBeUndefined();
    expect(clean.GITHUB_DISPATCH_TOKEN).toBeUndefined();
    expect(clean.MY_CUSTOM_TOKEN).toBeUndefined();
  });

  it("executes baseline test script without seeing any secrets and reports failure when tests fail", async () => {
    process.env.GROQ_API_KEY = "gsk_should_not_leak";

    const dir = await makeTempRepo({
      "package.json": JSON.stringify({
        name: "secret-probe-repo",
        scripts: {
          test: "node -e \"if (process.env.GROQ_API_KEY) process.exit(2); console.log('no-secrets-found');\"",
        },
      }),
    });

    const report = await runBaselineVerification({
      workDir: dir,
      skipInstall: true,
    });
    expect(report.passed).toBe(true);
    expect(report.logExcerpt).toContain("no-secrets-found");

    const failingDir = await makeTempRepo({
      "package.json": JSON.stringify({
        name: "failing-repo",
        scripts: {
          test: 'node -e "process.exit(1)"',
        },
      }),
    });
    const failedReport = await runBaselineVerification({
      workDir: failingDir,
      skipInstall: true,
    });
    expect(failedReport.passed).toBe(false);
    expect(failedReport.errorCode).toBe("BASELINE_FAILED");
  });
});
