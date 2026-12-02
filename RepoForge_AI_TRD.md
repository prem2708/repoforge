# RepoForge AI – Technical Requirements Document (TRD)

Version 1.0 · December 2, 2026 · Companion to the RepoForge AI PRD · Status: Draft

## 1. Purpose and Scope

This document defines how RepoForge AI is built: architecture, data model, pipeline design, AI agent contracts, APIs, security, and deployment. The stack is chosen so the entire MVP runs on **free tiers**: Groq for LLM inference, Neon Postgres with Prisma, Clerk for OAuth authentication, Vercel for the web app, and GitHub Actions for pipeline compute.

## 2. Key Technical Decisions

- **One language, TypeScript end to end.** The original suggestion of Python and FastAPI is replaced by TypeScript, because Prisma is a TypeScript/Node ORM. Using one language lets the web app and pipeline share Prisma client, Zod schemas, and types.
- **Pipeline runs on GitHub Actions, not on Vercel.** Cloning repos, installing dependencies, and running tests exceeds serverless time limits and must be isolated. A public runner repository gives free, ephemeral, containerized compute.
- **Two-job trust split.** Job A runs untrusted repository code with **no secrets**. Job B runs the AI pipeline with secrets and never executes repository code.
- **Postgres replaces Redis and Celery.** Run state, stage events, and quotas live in Neon. There is no separate queue service; GitHub Actions is the executor and its concurrency settings are the queue.
- **Embeddings run locally in the pipeline job** (open-source model, CPU), because Groq does not provide embeddings. Vectors are stored in Neon with pgvector.
- **LangGraph.js for orchestration** of the agents, with Zod-validated structured outputs.
- **Public repositories only in v1**, which avoids moving user OAuth tokens into the pipeline.

## 3. Technology Stack

- **Frontend:** Next.js (App Router), React, Tailwind CSS, shadcn/ui. Hosted on Vercel Hobby.
- **API layer:** Next.js route handlers and server actions, validated with Zod.
- **Authentication:** Clerk (`@clerk/nextjs`) with GitHub and Google social connections. Clerk middleware protects all app routes and API routes.
- **Database:** Neon Postgres (free tier) with Prisma ORM. pgvector enabled via Prisma's `postgresqlExtensions` preview feature.
- **LLM:** Groq API via the official `groq-sdk` (or `@langchain/groq`). Model IDs come from environment variables, so they can be swapped as Groq's catalog changes.
- **Orchestration:** LangGraph.js (`@langchain/langgraph`).
- **Code analysis:** `tree-sitter` (Node bindings) for TypeScript, JavaScript, and Python, plus manifest parsers for `package.json`, `requirements.txt`, `pyproject.toml`, and Prisma/SQL schema files.
- **Git operations:** `simple-git`, shallow clone and checkout by SHA.
- **Similarity detection:** `@huggingface/transformers` running a small sentence-embedding model (384 dimensions), plus cosine similarity in pgvector.
- **Pipeline compute:** GitHub Actions workflow in a public runner repo, triggered through the GitHub REST `workflow_dispatch` endpoint.
- **Testing:** Vitest for unit tests, Playwright for a small end-to-end suite, GitHub Actions for CI.
- **Export:** Markdown templating and JSON serialization, ZIP bundle generated with `archiver` or `jszip`.

## 4. System Architecture

The system has four parts:

1. **Web app (Vercel):** Next.js UI and API. Authenticates users via Clerk, validates input, enforces quotas, creates a `Run` row, and dispatches the GitHub Actions workflow.
2. **Database (Neon):** system of record for users, runs, stage events, architecture maps, tasks, embeddings, and exports.
3. **Sandbox job (GitHub Actions Job A, no secrets):** clones the repo at the requested SHA, detects the stack, installs dependencies, runs existing tests, and emits a `sandbox-report.json` and a stripped `snapshot` artifact (file tree and bounded source excerpts, never the full repo).
4. **Pipeline job (GitHub Actions Job B, with secrets):** downloads the sandbox artifacts, runs the analysis, discovery, generation, validation, QA, and packaging stages, calls Groq, writes all results to Neon through Prisma, and marks the run complete.

### Run lifecycle

1. User submits repo URL and optional commit SHA in the dashboard.
2. API checks Clerk session, validates the URL is a public GitHub repo, checks daily quota, and creates `Run` with status `QUEUED`.
3. API calls GitHub `workflow_dispatch` on the runner repo with inputs `runId`, `repoUrl`, `commitSha`, and a one-time signed token.
4. Job A executes stages 1 to 3 (ingestion, structure scan, baseline verification) and uploads artifacts. If baseline fails, Job A uploads the failure logs and Job B marks the run `BASELINE_FAILED` without calling Groq.
5. Job B executes stages 2 (analysis enrichment) and 4 to 7, writing a `StageEvent` after each step.
6. The UI polls `GET /api/runs/:id` every 2 to 3 seconds and renders stage progress. Polling is used instead of long-lived streams to stay within free serverless limits.
7. On completion, tasks are visible in the dashboard and exportable.

## 5. Pipeline Stages (Technical Detail)

### Stage 1 – Repository Ingestion (Job A)

- Shallow `git clone`, then `git fetch` and checkout of the exact SHA. If no SHA is given, resolve HEAD of the default branch and record it.
- Enforce limits: repo size cap, file-count cap, no git submodules, no files over a size threshold.
- Output: `snapshot/` directory and `commitSha`.

### Stage 2 – Codebase Intelligence (Job A scan, Job B enrichment)

- Walk the tree, ignore build output, vendored directories, lockfiles, and binaries.
- Parse source with Tree-sitter to extract exports, classes, functions, route definitions, and model definitions.
- Parse dependency manifests and schema files (Prisma, SQL migrations, ORMs).
- Locate test files and test framework.
- Output: `ArchitectureMap` JSON (modules, routes, models, dependencies, tests, entry points). Large repos are summarized hierarchically: per-file facts, then per-module summaries, then a repository summary, to fit Groq context limits.

### Stage 3 – Baseline Verification (Job A)

- Detect the stack (Node with npm, pnpm, or yarn; Python with pip or poetry). Install dependencies, then run the test command (auto-detected, or user-supplied in advanced settings).
- Hard timeout per step. After install, outbound network is not required for tests, and no secrets exist in the job environment.
- Output: `sandbox-report.json` with install status, test command, pass/fail counts, duration, and truncated logs. Run is verified only if all baseline tests pass.

### Stage 4 – Feature Opportunity Discovery (Job B)

- Feature Discovery Agent receives the `ArchitectureMap` and produces 10 to 15 opportunities, each with title, rationale, touched modules, and new business rules.

### Stage 5 – Task Generation (Job B)

- Task Generation Agent produces 8 to 10 candidate tasks in the task schema, grounded in referenced modules and files from the map.
- Candidates are generated in small batches to stay inside token-per-minute limits.

### Stage 6 – Diversity and Scope Validation (Job B)

- **Embedding similarity:** each candidate's title, description, and expected behavior are embedded. Any pair with cosine similarity above a configurable threshold (default 0.82) is a duplicate.
- **Module overlap:** Jaccard overlap of affected modules above a threshold marks a conflict.
- **Behavior/business-logic check:** a small Groq model classifies whether two tasks introduce the same user-visible behavior.
- **Scope check:** a classifier rejects bug fixes, refactors, upgrades, docs-only, and out-of-scope tasks. Rule-based keyword checks run first, then the LLM classifier.
- **Selection:** greedy max-diversity selection of the best five. If fewer than five survive, the graph loops back to Stage 5 with the rejection reasons, up to a retry limit.

### Stage 7 – QA, Packaging, and Export (Job B)

- QA Agent verifies that referenced modules and files exist in the map, acceptance criteria are measurable, and validation requirements reference the verified baseline commit.
- Packaging writes final tasks to the database and renders Markdown and JSON.
- Output: five `Task` rows and an `Export` record.

## 6. AI Agent Specifications

All agents are LangGraph nodes with typed state, a Zod output schema, automatic JSON repair, and a retry budget (default 2 retries). Temperature is low (0.2) for analysis and validation and moderate (0.7) for generation.

- **Repository Analyst Agent:** input is file facts and module summaries; output is the `ArchitectureMap` narrative layer (module purposes, API surface, data model description).
- **Feature Discovery Agent:** input is the map; output is a list of `FeatureOpportunity` objects.
- **Task Generation Agent:** input is an opportunity plus targeted code excerpts; output is a `TaskCandidate` conforming to the task schema.
- **Diversity and Scope Agent:** input is candidates plus embeddings; output is accept/reject decisions with reasons and a similarity matrix.
- **Quality Assurance Agent:** input is the selected set plus the map and baseline report; output is quality scores, issues, and required fixes. Tasks that fail QA are sent back for one targeted regeneration.

### Model usage (free-tier aware)

- **Large model** (for example Groq-hosted Llama 70B class): analysis narrative, generation, QA.
- **Small fast model** (for example Llama 8B class): scope and behavior classification, JSON repair.
- A central `GroqClient` wrapper provides token counting, a per-run token budget, request queuing, exponential backoff on HTTP 429 using the `retry-after` header, and fallback from the large to the small model when a limit is exhausted.
- Actual free-tier limits (requests per minute, tokens per minute, tokens per day) must be read from the Groq console and stored as configuration, since they change over time.

## 7. Data Model (Prisma)

Users are identified by their Clerk user ID; no passwords or OAuth tokens are stored.

```prisma
generator client {
  provider        = "prisma-client-js"
  previewFeatures = ["postgresqlExtensions"]
}

datasource db {
  provider   = "postgresql"
  url        = env("DATABASE_URL")   // Neon pooled connection
  directUrl  = env("DIRECT_URL")     // Neon direct connection for migrations
  extensions = [vector]
}

enum RunStatus {
  QUEUED
  RUNNING
  BASELINE_FAILED
  RATE_LIMITED
  FAILED
  COMPLETED
}

enum StageName {
  INGESTION
  CODEBASE_INTELLIGENCE
  BASELINE_VERIFICATION
  FEATURE_DISCOVERY
  TASK_GENERATION
  DIVERSITY_VALIDATION
  PACKAGING
}

enum StageStatus { PENDING RUNNING SUCCEEDED FAILED SKIPPED }

model User {
  id        String   @id            // Clerk user ID
  email     String?
  createdAt DateTime @default(now())
  runs      Run[]
}

model Run {
  id          String    @id @default(cuid())
  userId      String
  user        User      @relation(fields: [userId], references: [id])
  repoUrl     String
  commitSha   String?
  branch      String?
  status      RunStatus @default(QUEUED)
  errorMessage String?
  tokenUsage  Int       @default(0)
  createdAt   DateTime  @default(now())
  completedAt DateTime?
  stages      StageEvent[]
  architecture ArchitectureMap?
  baseline    BaselineReport?
  tasks       Task[]
  exports     Export[]
  @@index([userId, createdAt])
}

model StageEvent {
  id        String      @id @default(cuid())
  runId     String
  run       Run         @relation(fields: [runId], references: [id], onDelete: Cascade)
  stage     StageName
  status    StageStatus
  message   String?
  startedAt DateTime    @default(now())
  endedAt   DateTime?
  @@index([runId])
}

model ArchitectureMap {
  id     String @id @default(cuid())
  runId  String @unique
  run    Run    @relation(fields: [runId], references: [id], onDelete: Cascade)
  data   Json
}

model BaselineReport {
  id          String  @id @default(cuid())
  runId       String  @unique
  run         Run     @relation(fields: [runId], references: [id], onDelete: Cascade)
  passed      Boolean
  testCommand String?
  passedCount Int?
  failedCount Int?
  durationMs  Int?
  logExcerpt  String?
}

model Task {
  id                 String   @id @default(cuid())
  runId              String
  run                Run      @relation(fields: [runId], references: [id], onDelete: Cascade)
  ordinal            Int      // 1..5 (TASK-001 ...)
  title              String
  category           String   @default("New Feature")
  description        String
  expectedBehavior   Json
  acceptanceCriteria Json
  repositoryContext  Json
  implementationHints Json
  dependencies       Json
  validationRequirements Json
  qualityScore       Float?
  diversityScore     Float?
  embedding          Unsupported("vector(384)")?
  status             String   @default("ACTIVE") // ACTIVE | REGENERATED | REJECTED
  @@unique([runId, ordinal])
}

model Export {
  id        String   @id @default(cuid())
  runId     String
  run       Run      @relation(fields: [runId], references: [id], onDelete: Cascade)
  format    String   // MARKDOWN | JSON | ZIP
  content   String?  // Markdown/JSON stored inline (small)
  createdAt DateTime @default(now())
}

model DailyUsage {
  userId String
  day    DateTime @db.Date
  runs   Int      @default(0)
  @@id([userId, day])
}
```

Notes: embeddings are written with a raw SQL statement (`$executeRaw`) because Prisma treats `vector` as `Unsupported`. Similarity queries use `$queryRaw` with pgvector's cosine distance operator. Rows cascade-delete with their run, and a scheduled cleanup removes runs older than the retention window.

## 8. API Design

All routes require a valid Clerk session unless stated. Inputs are validated with Zod and errors return a consistent `{ error: { code, message } }` shape.

- `POST /api/runs` – body `{ repoUrl, commitSha?, branch?, testCommand? }`. Validates, checks quota, creates run, dispatches workflow. Returns `{ runId }`.
- `GET /api/runs` – paginated run history for the current user.
- `GET /api/runs/:id` – run status, stage events, baseline summary, and tasks if complete.
- `GET /api/runs/:id/architecture` – architecture map JSON.
- `GET /api/runs/:id/tasks` – the five tasks.
- `POST /api/runs/:id/tasks/:ordinal/regenerate` – regenerates one task through the same validation gates (dispatches a lightweight workflow).
- `GET /api/runs/:id/export?format=md|json|zip` – downloadable export.
- `DELETE /api/runs/:id` – deletes the run and all derived data.
- `POST /api/internal/runs/:id/callback` – used only by the workflow for status pings; authenticated by an HMAC-signed, expiring token, not by Clerk.

Ownership is enforced on every route: a user can only read or modify runs where `Run.userId` equals their Clerk ID.

## 9. Authentication and Authorization (Clerk)

- Enable GitHub and Google social connections in the Clerk dashboard.
- `clerkMiddleware()` protects `/dashboard`, `/runs/*`, and `/api/*` except webhooks and the signed callback.
- On first sign-in, a Clerk webhook (`user.created`, verified with Svix) or a lazy upsert creates the `User` row.
- Server code reads the user via `auth()`; the Clerk user ID is the foreign key everywhere.
- GitHub OAuth is used for identity only in v1. No GitHub access token is stored or forwarded to the pipeline.

## 10. Security Requirements

- **Untrusted code isolation:** repository code runs only in Job A, which has no repository secrets, a read-only default `GITHUB_TOKEN` (`permissions: contents: read`), step timeouts, and an ephemeral VM discarded after the run.
- **Pipeline job never executes repo code.** It only reads the sanitized snapshot as data.
- **Prompt injection defense:** repository text is wrapped as quoted data, system prompts instruct agents to ignore instructions embedded in code or README content, and outputs are schema-validated so injected instructions cannot change the output shape.
- **Secrets:** `GROQ_API_KEY`, `DATABASE_URL`, and `CALLBACK_SECRET` exist only as GitHub Actions secrets for Job B and as Vercel environment variables for the web app. The dispatch token is a fine-grained token scoped only to the runner repository's Actions permission.
- **Input validation:** only `https://github.com/{owner}/{repo}` URLs are accepted. SHA must match `^[0-9a-f]{7,40}$`. User-supplied test commands are restricted to an allowlist of package-manager test invocations.
- **Rate limiting and quotas:** per-user daily run count in `DailyUsage`, a global daily cap, and a maximum of one active run per user.
- **Data minimization:** the full repository is never persisted; only the architecture map, bounded excerpts used for generation, and the tasks are stored.
- **Transport and headers:** HTTPS only, standard security headers set in Next.js config.

## 11. Deployment and Infrastructure (All Free Tier)

- **Vercel (Hobby):** Next.js app. Environment variables: Clerk keys, `DATABASE_URL`, `DIRECT_URL`, `GITHUB_DISPATCH_TOKEN`, `RUNNER_REPO`, `CALLBACK_SECRET`.
- **Neon (Free):** one project with `main` and `dev` branches. Use the pooled connection string for the app and the direct string for `prisma migrate deploy`. Run `CREATE EXTENSION IF NOT EXISTS vector;` via the first migration.
- **Clerk (Free):** one application, GitHub and Google enabled, production and development instances.
- **GitHub Actions runner repo (public):** `repoforge-runner` containing the workflow, the pipeline package, and a pinned dependency lockfile. Workflow uses `concurrency` to limit parallel runs and `timeout-minutes` on every job.
- **Groq (Free):** an API key stored as a GitHub secret and in local `.env` only.
- **CI/CD:** pull requests run lint, typecheck, Vitest, and Prisma schema validation. Merges to `main` deploy to Vercel. Prisma migrations run in a protected workflow step.
- **Free-tier watch list:** Neon storage cap and autosuspend cold starts, Vercel Hobby function duration and non-commercial terms, Groq per-minute and per-day limits, and GitHub Actions concurrency. Each has a mitigation in this document (retention cleanup, polling, backoff and budgets, concurrency control). All limits must be rechecked against current provider pricing pages before launch.

## 12. Repository Layout

```
repoforge/                      # web app (Vercel)
  app/                          # Next.js App Router pages and route handlers
  components/                   # UI components
  lib/                          # prisma client, zod schemas, quota, github dispatch
  prisma/schema.prisma
  prisma/migrations/

repoforge-runner/               # public runner repo (GitHub Actions)
  .github/workflows/pipeline.yml
  packages/sandbox/             # Job A: clone, detect, install, test
  packages/pipeline/            # Job B: analysis, agents, validation, export
    agents/                     # five agent nodes
    graph.ts                    # LangGraph definition
    groq-client.ts              # rate-limit aware wrapper
    similarity.ts               # embeddings and pgvector queries
  packages/shared/              # zod schemas and types shared with web app
```

## 13. Observability and Error Handling

- Every stage writes `StageEvent` rows with status, message, and timings. The UI renders these directly.
- Run-level `tokenUsage` and per-stage durations are stored for cost and performance review.
- Error categories: `BASELINE_FAILED`, `RATE_LIMITED` (auto-retry with backoff), `INVALID_LLM_OUTPUT` (repair then retry), `REPO_TOO_LARGE`, `UNSUPPORTED_STACK`, and `INTERNAL`. Each maps to a user-readable message.
- A watchdog marks runs stuck in `RUNNING` beyond the job timeout as `FAILED`, and a scheduled workflow performs retention cleanup.
- Free logging: Vercel function logs and GitHub Actions logs, with structured JSON log lines.

## 14. Testing Strategy

- **Unit tests (Vitest):** URL and SHA validation, stack detection, Tree-sitter extractors, similarity and selection logic, Groq wrapper backoff, Markdown and JSON renderers.
- **Contract tests:** every agent output is validated against its Zod schema using recorded fixtures, so tests do not call Groq.
- **Integration tests:** full pipeline on two small fixture repositories (one Node, one Python) with the LLM mocked, against a Neon dev branch.
- **Golden tests:** a known fixture repo must yield five tasks with no pair above the similarity threshold and zero bug-fix classifications.
- **End-to-end (Playwright):** sign in with a Clerk test user, submit a run against a mocked backend, view tasks, export.
- **Security tests:** a fixture repo whose README contains prompt-injection text must not alter output structure; a fixture whose test script attempts to read environment variables must find none in Job A.

## 15. Acceptance Criteria for MVP

1. A signed-in user can submit a public GitHub repo and receive exactly five validated tasks.
2. A repo with failing baseline tests stops with `BASELINE_FAILED` and no LLM calls are made.
3. No two delivered tasks exceed the similarity threshold, and none is classified as a bug fix.
4. Tasks export as Markdown, JSON, and ZIP matching the schema in the PRD.
5. The system runs entirely on free tiers with no paid service enabled.
6. Secrets are verifiably absent from the sandbox job environment.
7. Quotas and Groq rate-limit backoff work without causing failed runs under normal use.

## 16. Risks and Open Technical Questions

- **Free-tier ceilings:** Groq daily token limits may cap throughput. Mitigations are caching by repo and commit, small-model offloading, and token budgets. A paid-tier toggle should be a config change only.
- **Job time limits and queueing:** GitHub Actions concurrency on free plans is limited, so simultaneous users may queue. The UI shows queue position.
- **Heterogeneous test setups:** many repos need databases or services to pass tests. v1 treats those as `UNSUPPORTED_STACK` with a clear message, and may later support service containers.
- **Embedding model in CI:** model download time on each run can be reduced with Actions caching.
- **Open:** exact Groq model IDs and limits at build time; whether to add private-repo support through a GitHub App in a later phase; whether to publish the runner as a reusable action.
