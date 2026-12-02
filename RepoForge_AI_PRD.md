# RepoForge AI – Product Requirements Document (PRD)

Version 1.0 · December 2, 2026 · Status: Draft

## 1. Overview

RepoForge AI is an AI-powered **Task Factory Engine**. It analyzes an existing GitHub repository at a specific commit, verifies that the commit passes its own tests, and generates **five substantially different, implementation-ready feature-development tasks** with acceptance criteria, affected modules, and validation instructions.

The product is not a prompt generator. Its value comes from understanding the real codebase first, then producing tasks that are grounded in it, distinct from one another, and verifiable.

## 2. Problem Statement

Writing realistic feature tasks for a codebase by hand is slow and inconsistent. Engineering leads, assessment designers, trainers, and open-source maintainers need several non-overlapping tasks per repository. Existing AI tools generate tasks from a short description, so the output is generic, often duplicates itself, may include bug fixes rather than features, and is not tied to a passing baseline.

## 3. Goals and Non-Goals

### Goals

- Turn any supported repository and commit into exactly five validated feature tasks in one run.
- Guarantee every task originates from a commit whose baseline tests pass.
- Guarantee diversity: no two tasks overlap materially in modules, business logic, or behavior.
- Reject bug fixes, refactors, and out-of-scope work automatically.
- Export tasks as Markdown and JSON in a consistent structure.
- Provide a simple dashboard to submit repos, watch pipeline progress, review, and export.

### Non-Goals (v1)

- Implementing the generated tasks (no code generation or auto-PRs).
- Grading candidate solutions.
- Supporting non-Git sources (zip upload, SVN).
- Private-repo analysis for teams beyond the signed-in user's own GitHub access.

## 4. Target Users and Personas

- **Engineering Lead (Priya):** needs realistic backlog-style tasks for onboarding and hiring exercises.
- **Assessment / Benchmark Designer (Daniel):** needs many distinct, verifiable tasks per repo for evaluation datasets.
- **Educator / Bootcamp Instructor (Aiko):** needs project extension assignments from sample apps.
- **OSS Maintainer (Sam):** wants "good first feature" ideas derived from the actual codebase.

## 5. User Stories

1. As a user, I sign in with GitHub or Google so my runs and repos are tied to my account.
2. As a user, I provide a repository URL and commit hash (or default branch HEAD) and start a run.
3. As a user, I see the pipeline progress stage by stage in real time.
4. As a user, I am told clearly if the baseline fails and why, instead of receiving low-quality tasks.
5. As a user, I can view an architecture summary of my repository.
6. As a user, I receive five tasks with description, expected behavior, acceptance criteria, repository context, and validation requirements.
7. As a user, I can regenerate a single task without rerunning the whole pipeline.
8. As a user, I can export all tasks as Markdown and JSON, individually or as a bundle.
9. As a user, I can view my run history and reopen past results.

## 6. Functional Requirements

### FR-1 Authentication and Accounts

- Sign-in via Clerk with GitHub and Google OAuth.
- All runs, repositories, and tasks are scoped to the authenticated user (or organization).
- GitHub OAuth scope used only to read repositories the user selects.

### FR-2 Repository Ingestion

- Accept a GitHub URL, optional branch, optional commit SHA.
- Clone to an isolated workspace and check out the exact commit.
- Output: clean repository snapshot with recorded commit SHA.
- Enforce size and file-count limits and reject unsupported repositories with a clear message.

### FR-3 Codebase Intelligence

- Analyze folder structure, source files, APIs/routes, database schemas, dependencies, README, and existing tests.
- Output: structured repository architecture map (modules, entry points, routes, models, dependencies, test layout) stored as JSON.
- Initial language support: TypeScript/JavaScript and Python. Others are best-effort.

### FR-4 Baseline Verification

- Install dependencies and run the existing test suite in a sandbox with timeouts and no outbound access to secrets.
- The commit is "verified" only if baseline checks pass.
- On failure, the run stops with logs and a clear status. An optional override lets the user continue with a warning flag on all tasks.

### FR-5 Feature Opportunity Discovery

- Identify missing functionality, extension points, business rules, and user interactions based on the architecture map.
- Output: feature opportunity pool (target 10 to 15 ideas) with rationale and touched modules.

### FR-6 Task Generation

- Generate multiple candidate tasks (target 8 to 10) from the opportunity pool using structured prompts and repository context.
- Each candidate follows the standard task schema (see Section 7).

### FR-7 Diversity and Scope Validation

- Compare candidates by semantic similarity, affected modules, business logic, expected behavior, and implementation scope.
- Reject duplicates or near-duplicates.
- Reject bug fixes, refactors, dependency upgrades, documentation-only work, and tasks outside the repository's scope.
- Select the best five distinct tasks. If fewer than five pass, regenerate until five pass or the retry budget is exhausted.

### FR-8 Quality Assurance

- Check feasibility against the architecture map, verify referenced modules exist, and verify that acceptance criteria are measurable and testable.
- Attach a quality score and validation notes to each task.

### FR-9 Packaging and Export

- Generate task documents with acceptance criteria, implementation hints, affected modules, dependencies, and validation instructions.
- Export as Markdown, JSON, and a ZIP bundle containing both.

### FR-10 Dashboard

- Pages: Sign-in, New Run, Run Detail (live pipeline), Architecture Map view, Task Review, Run History, Settings.
- Real-time pipeline status with per-stage logs.

## 7. Task Schema (Output Contract)

Every task contains:

- **ID** (e.g., TASK-001), **Title**, **Category** (always "New Feature")
- **Description**
- **Expected behavior** (bulleted)
- **Acceptance criteria** (measurable, testable)
- **Repository context** (modules, files, and models involved)
- **Implementation hints**
- **Dependencies** (other tasks or libraries)
- **Validation requirements** (new tests pass, baseline tests still pass, no unrelated breakage)
- **Baseline commit SHA**, **quality score**, **diversity score**

## 8. Non-Functional Requirements

- **Performance:** a typical small to medium repo (up to 50k lines) completes end to end in under 10 minutes, excluding queue wait.
- **Reliability:** pipeline stages are resumable. A failed stage can be retried without redoing earlier stages.
- **Security:** untrusted repository code runs only in an isolated sandbox with CPU, memory, and time limits. API keys and tokens are never exposed to the sandbox or the browser.
- **Privacy:** cloned source is deleted after a run completes. Only derived artifacts (architecture map, tasks) are persisted. Source is sent to the LLM only as bounded excerpts.
- **Cost control:** per-run token budget, per-user daily run limit, and caching of analysis by repository and commit.
- **Accessibility and UX:** responsive, keyboard accessible, clear error states.
- **Observability:** structured logs, per-stage timings, token usage, and failure reasons stored per run.

## 9. Success Metrics

- 95% of runs on supported, passing repos produce exactly five tasks.
- At least 90% of tasks rated "implementable and relevant" in user review.
- Pairwise task similarity below the configured threshold in 100% of delivered sets.
- Less than 2% of delivered tasks classified as bug fixes or out of scope on audit.
- Median run time under 8 minutes.
- Weekly active users and repeat-run rate as adoption signals.

## 10. Scope and Milestones

- **M1 – Foundation (Weeks 1 to 2):** auth, database, repo ingestion, dashboard shell.
- **M2 – Intelligence (Weeks 3 to 4):** codebase analysis, architecture map, baseline verification sandbox.
- **M3 – Generation (Weeks 5 to 6):** discovery and generation agents, structured outputs.
- **M4 – Validation and Export (Weeks 7 to 8):** diversity engine, scope validator, QA agent, Markdown/JSON export.
- **M5 – Hardening (Weeks 9 to 10):** limits, observability, regenerate-one-task, beta launch.

## 11. Risks and Mitigations

- **Baseline test setup varies wildly across repos.** Support detected stacks first, allow a user-supplied install/test command, and fail transparently.
- **Running untrusted code.** Use containerized sandboxes with no network egress after install, resource caps, and ephemeral volumes.
- **LLM output drift or invalid JSON.** Use schema-validated structured outputs with automatic retry and repair.
- **Large repos exceed context limits.** Summarize hierarchically and send only relevant excerpts.
- **Similar tasks slip through.** Combine embedding similarity with module-overlap and rule-based checks.
- **LLM provider rate limits.** Queue with backoff, model fallback, and per-run budgets.

## 12. Assumptions and Open Questions

- Primary source is GitHub. The original brief mentions a local repository, so v1 treats a local path as a post-MVP CLI feature.
- Fixed output of five tasks is a v1 constant and may become configurable.
- Open: should organizations share runs and history in v1, or is it single-user only?
- Open: pricing model (free tier with daily run limits versus paid plans).

## 13. Technology and Free-Tier Constraints

RepoForge AI must be buildable and operable at **zero infrastructure cost** for the MVP. Where this section conflicts with earlier sections, this section wins.

### Committed stack

- **LLM:** Groq API (free tier). Model names are environment-configured, with a larger model for generation and a smaller, faster one for classification and validation.
- **Database:** Neon Postgres (free tier) accessed through **Prisma**. Neon's pgvector extension stores task embeddings for similarity checks.
- **Authentication:** Clerk (free tier) with GitHub and Google OAuth. Clerk is the only identity system; no custom password handling.
- **Web app and API:** Next.js on Vercel's free (Hobby) plan.
- **Pipeline execution:** GitHub Actions in a public runner repository. It provides free, isolated, ephemeral compute for cloning, dependency install, baseline tests, and the AI pipeline.
- **Embeddings:** an open-source sentence-embedding model run inside the pipeline job, so there is no paid embedding API.

### Product implications of free tiers

- **Public GitHub repositories only in v1.** Private-repo support is deferred because it would require handing user tokens to the pipeline.
- **Run quota:** each user gets a small number of runs per day (default 3), and a global daily cap protects shared Groq limits.
- **Rate-limit awareness:** the UI shows queued, running, and rate-limited states. Runs that hit Groq limits wait and retry automatically rather than fail.
- **Repository size cap:** a hard limit on repository size and analyzed files keeps runs within model context and job time limits.
- **Data retention:** old runs are purged after a retention window to stay within the free database storage allowance. Source code is never stored.
- **Cold starts:** the free database may suspend when idle, so the first request after inactivity can be slower. The UI must tolerate this.
- **Commercial use:** free plans on some providers restrict commercial use, so a paid upgrade path is required before any monetized launch.

### Added success criteria

- Monthly infrastructure cost for the MVP is $0.
- A typical run completes within the free job time limit and within the Groq free-tier token allowance.
