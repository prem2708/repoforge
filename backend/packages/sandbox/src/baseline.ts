import fs from "node:fs/promises";
import path from "node:path";
import { spawn } from "node:child_process";
import {
  isAllowedTestCommand,
  type SandboxReport,
} from "@repoforge/shared";

const DEFAULT_INSTALL_TIMEOUT_MS = Number(
  process.env.SANDBOX_INSTALL_TIMEOUT_MS ?? 180_000
);
const DEFAULT_TEST_TIMEOUT_MS = Number(
  process.env.SANDBOX_TEST_TIMEOUT_MS ?? 180_000
);

const SENSITIVE_ENV_PATTERN =
  /^(?:GROQ_.*|DATABASE_.*|DIRECT_URL|CALLBACK_.*|GITHUB_.*|CLERK_.*|AWS_.*|OPENAI_.*|ANTHROPIC_.*|.*(?:SECRET|TOKEN|KEY|PASSWORD|PRIVATE|CREDENTIAL).*)$/i;

/**
 * Builds a minimal, secret-free environment for running untrusted repository commands.
 */
export function buildSanitizedSandboxEnv(
  sourceEnv: NodeJS.ProcessEnv = process.env
): NodeJS.ProcessEnv {
  const clean: NodeJS.ProcessEnv = {};
  for (const [k, v] of Object.entries(sourceEnv)) {
    if (v === undefined) continue;
    if (SENSITIVE_ENV_PATTERN.test(k)) continue;
    clean[k] = v;
  }
  clean.CI = "true";
  clean.NODE_ENV = "test";
  return clean;
}

export interface DetectedStack {
  stack: SandboxReport["stack"];
  packageManager: string;
  installCommand?: string;
  testCommand?: string;
}

async function fileExists(p: string): Promise<boolean> {
  return fs
    .access(p)
    .then(() => true)
    .catch(() => false);
}

export async function detectStackAndCommands(
  workDir: string,
  userTestCommand?: string
): Promise<DetectedStack> {
  const hasPkg = await fileExists(path.join(workDir, "package.json"));
  const hasReq = await fileExists(path.join(workDir, "requirements.txt"));
  const hasPyproject = await fileExists(path.join(workDir, "pyproject.toml"));

  if (userTestCommand && !isAllowedTestCommand(userTestCommand)) {
    throw new Error("Supplied test command is not in the allowlist.");
  }

  let stack: SandboxReport["stack"] = "unknown";
  if (hasPkg && (hasReq || hasPyproject)) stack = "mixed";
  else if (hasPkg) stack = "node";
  else if (hasReq || hasPyproject) stack = "python";

  if (stack === "unknown") {
    return { stack: "unknown", packageManager: "unknown" };
  }

  if (hasPkg) {
    const pkg = JSON.parse(
      await fs.readFile(path.join(workDir, "package.json"), "utf8")
    ) as { scripts?: Record<string, string> };

    let pm = "npm";
    if (await fileExists(path.join(workDir, "pnpm-lock.yaml"))) pm = "pnpm";
    else if (await fileExists(path.join(workDir, "yarn.lock"))) pm = "yarn";
    else if (await fileExists(path.join(workDir, "bun.lockb"))) pm = "bun";

    const installCommand =
      pm === "pnpm"
        ? "pnpm install --frozen-lockfile || pnpm install"
        : pm === "yarn"
          ? "yarn install --frozen-lockfile || yarn install"
          : pm === "bun"
            ? "bun install"
            : (await fileExists(path.join(workDir, "package-lock.json")))
              ? "npm ci || npm install"
              : "npm install";

    let testCommand = userTestCommand;
    if (!testCommand && pkg.scripts?.test) {
      const scriptBody = pkg.scripts.test;
      if (!/no test specified/i.test(scriptBody)) {
        testCommand = pm === "npm" ? "npm test" : `${pm} test`;
      }
    }

    return { stack, packageManager: pm, installCommand, testCommand };
  }

  // Python stack
  let pm = "pip";
  let installCommand = "python -m pip install -r requirements.txt";
  let defaultTest = "pytest";

  if (hasPyproject) {
    const pyproject = await fs.readFile(
      path.join(workDir, "pyproject.toml"),
      "utf8"
    );
    if (pyproject.includes("[tool.poetry]")) {
      pm = "poetry";
      installCommand = "poetry install --no-interaction";
      defaultTest = "poetry run pytest";
    } else if (hasReq) {
      installCommand = "python -m pip install -r requirements.txt";
    } else {
      installCommand = "python -m pip install -e .";
    }
  }

  return {
    stack,
    packageManager: pm,
    installCommand,
    testCommand: userTestCommand ?? defaultTest,
  };
}

function runShellCommand(
  command: string,
  cwd: string,
  env: NodeJS.ProcessEnv,
  timeoutMs: number
): Promise<{ code: number; output: string; timedOut: boolean }> {
  return new Promise((resolve) => {
    const child = spawn(command, {
      cwd,
      env,
      shell: true,
      stdio: ["ignore", "pipe", "pipe"],
    });

    let output = "";
    let timedOut = false;

    const append = (chunk: Buffer) => {
      if (output.length < 32_000) {
        output += chunk.toString("utf8");
      }
    };

    child.stdout?.on("data", append);
    child.stderr?.on("data", append);

    const timer = setTimeout(() => {
      timedOut = true;
      child.kill("SIGKILL");
    }, timeoutMs);

    child.on("close", (code) => {
      clearTimeout(timer);
      resolve({
        code: code ?? (timedOut ? 124 : 1),
        output,
        timedOut,
      });
    });

    child.on("error", (err) => {
      clearTimeout(timer);
      resolve({
        code: 1,
        output: output + `\nSpawn error: ${err.message}`,
        timedOut: false,
      });
    });
  });
}

export function parseTestCounts(log: string): {
  passedCount?: number;
  failedCount?: number;
} {
  // Vitest / Jest style: "Tests  12 passed (12)" or "Tests: 2 failed, 10 passed, 12 total"
  const vitestMatch = /Tests\s+(?:(\d+)\s+failed\s+\|\s+)?(\d+)\s+passed/i.exec(log);
  if (vitestMatch) {
    return {
      failedCount: vitestMatch[1] ? Number(vitestMatch[1]) : 0,
      passedCount: Number(vitestMatch[2]),
    };
  }

  const jestPassed = /Tests:\s+(?:(\d+)\s+failed,\s+)?(\d+)\s+passed/i.exec(log);
  if (jestPassed) {
    return {
      failedCount: jestPassed[1] ? Number(jestPassed[1]) : 0,
      passedCount: Number(jestPassed[2]),
    };
  }

  // pytest style: "12 passed" or "2 failed, 10 passed"
  const pytestFailed = /(\d+)\s+failed/.exec(log);
  const pytestPassed = /(\d+)\s+passed/.exec(log);
  if (pytestPassed || pytestFailed) {
    return {
      passedCount: pytestPassed ? Number(pytestPassed[1]) : 0,
      failedCount: pytestFailed ? Number(pytestFailed[1]) : 0,
    };
  }

  return {};
}

export async function runBaselineVerification(params: {
  workDir: string;
  userTestCommand?: string;
  installTimeoutMs?: number;
  testTimeoutMs?: number;
  skipInstall?: boolean;
}): Promise<SandboxReport> {
  const start = Date.now();
  const detected = await detectStackAndCommands(
    params.workDir,
    params.userTestCommand
  );

  if (detected.stack === "unknown" || !detected.testCommand) {
    return {
      passed: false,
      stack: detected.stack,
      packageManager: detected.packageManager,
      installCommand: detected.installCommand,
      testCommand: detected.testCommand,
      durationMs: Date.now() - start,
      logExcerpt:
        "No supported test runner or test script was detected. Supply a valid test command in advanced settings.",
      errorCode: "UNSUPPORTED_STACK",
    };
  }

  const sandboxEnv = buildSanitizedSandboxEnv();
  let combinedLogs = "";

  if (!params.skipInstall && detected.installCommand) {
    const installRes = await runShellCommand(
      detected.installCommand,
      params.workDir,
      sandboxEnv,
      params.installTimeoutMs ?? DEFAULT_INSTALL_TIMEOUT_MS
    );
    combinedLogs += `> ${detected.installCommand}\n${installRes.output}\n`;
    if (installRes.code !== 0) {
      return {
        passed: false,
        stack: detected.stack,
        packageManager: detected.packageManager,
        installCommand: detected.installCommand,
        testCommand: detected.testCommand,
        durationMs: Date.now() - start,
        logExcerpt: combinedLogs.slice(-8000),
        errorCode: installRes.timedOut ? "BASELINE_FAILED" : "BASELINE_FAILED",
      };
    }
  }

  const testRes = await runShellCommand(
    detected.testCommand,
    params.workDir,
    sandboxEnv,
    params.testTimeoutMs ?? DEFAULT_TEST_TIMEOUT_MS
  );
  combinedLogs += `> ${detected.testCommand}\n${testRes.output}`;
  const counts = parseTestCounts(testRes.output);

  return {
    passed: testRes.code === 0,
    stack: detected.stack,
    packageManager: detected.packageManager,
    installCommand: detected.installCommand,
    testCommand: detected.testCommand,
    ...(counts.passedCount !== undefined ? { passedCount: counts.passedCount } : {}),
    ...(counts.failedCount !== undefined ? { failedCount: counts.failedCount } : {}),
    durationMs: Date.now() - start,
    logExcerpt: combinedLogs.slice(-8000),
    ...(!testRes.code ? {} : { errorCode: "BASELINE_FAILED" }),
  };
}
