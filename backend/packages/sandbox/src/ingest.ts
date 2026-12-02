import fs from "node:fs/promises";
import path from "node:path";
import { simpleGit } from "simple-git";
import { isValidCommitSha, normalizeGitHubRepoUrl } from "@repoforge/shared";

export interface IngestOptions {
  repoUrl: string;
  targetDir: string;
  commitSha?: string;
  branch?: string;
  maxRepoBytes?: number;
  maxRepoFiles?: number;
}

export interface IngestResult {
  repoUrl: string;
  workDir: string;
  commitSha: string;
  branch: string;
  fileCount: number;
  totalBytes: number;
}

export class SandboxError extends Error {
  constructor(
    public readonly code: "REPO_TOO_LARGE" | "UNSUPPORTED_STACK" | "INTERNAL",
    message: string
  ) {
    super(message);
    this.name = "SandboxError";
  }
}

const DEFAULT_MAX_BYTES = Number(process.env.MAX_REPO_BYTES ?? 52_428_800); // 50 MB
const DEFAULT_MAX_FILES = Number(process.env.MAX_REPO_FILES ?? 1500);

async function measureRepoDir(dir: string): Promise<{ fileCount: number; totalBytes: number }> {
  let fileCount = 0;
  let totalBytes = 0;

  async function walk(current: string): Promise<void> {
    const entries = await fs.readdir(current, { withFileTypes: true });
    for (const entry of entries) {
      if (entry.name === ".git") continue;
      const fullPath = path.join(current, entry.name);
      if (entry.isSymbolicLink()) continue;
      if (entry.isDirectory()) {
        await walk(fullPath);
      } else if (entry.isFile()) {
        fileCount += 1;
        const stat = await fs.stat(fullPath);
        totalBytes += stat.size;
      }
    }
  }

  await walk(dir);
  return { fileCount, totalBytes };
}

export async function ingestRepository(options: IngestOptions): Promise<IngestResult> {
  const normalizedUrl = normalizeGitHubRepoUrl(options.repoUrl);
  if (!normalizedUrl) {
    throw new SandboxError("INTERNAL", "Invalid public GitHub repository URL.");
  }

  if (options.commitSha && !isValidCommitSha(options.commitSha)) {
    throw new SandboxError("INTERNAL", "Invalid commit SHA format.");
  }

  const maxBytes = options.maxRepoBytes ?? DEFAULT_MAX_BYTES;
  const maxFiles = options.maxRepoFiles ?? DEFAULT_MAX_FILES;

  await fs.mkdir(options.targetDir, { recursive: true });
  const git = simpleGit();

  const cloneArgs = ["--depth", "1", "--no-recurse-submodules"];
  if (options.branch) {
    cloneArgs.push("--branch", options.branch);
  }

  await git.clone(normalizedUrl, options.targetDir, cloneArgs);

  const repoGit = simpleGit(options.targetDir);

  if (options.commitSha) {
    const currentHead = (await repoGit.revparse(["HEAD"])).trim();
    if (!currentHead.toLowerCase().startsWith(options.commitSha.toLowerCase())) {
      // Fetch exact commit when not at shallow HEAD
      await repoGit.fetch(["origin", options.commitSha, "--depth", "1"]).catch(async () => {
        await repoGit.fetch(["--unshallow"]).catch(() => undefined);
      });
      await repoGit.checkout(options.commitSha);
    }
  }

  // Reject git submodules per TRD Stage 1
  const gitmodulesPath = path.join(options.targetDir, ".gitmodules");
  const hasSubmodules = await fs
    .access(gitmodulesPath)
    .then(() => true)
    .catch(() => false);
  if (hasSubmodules) {
    throw new SandboxError(
      "UNSUPPORTED_STACK",
      "Repositories with git submodules are not supported in v1."
    );
  }

  const resolvedSha = (await repoGit.revparse(["HEAD"])).trim();
  const resolvedBranch =
    options.branch ??
    ((await repoGit.revparse(["--abbrev-ref", "HEAD"])).trim() || "main");

  const { fileCount, totalBytes } = await measureRepoDir(options.targetDir);
  if (fileCount > maxFiles || totalBytes > maxBytes) {
    throw new SandboxError(
      "REPO_TOO_LARGE",
      `Repository has ${fileCount} files (${Math.round(totalBytes / 1024 / 1024)} MB), exceeding limits (${maxFiles} files / ${Math.round(maxBytes / 1024 / 1024)} MB).`
    );
  }

  return {
    repoUrl: normalizedUrl,
    workDir: options.targetDir,
    commitSha: resolvedSha,
    branch: resolvedBranch,
    fileCount,
    totalBytes,
  };
}
