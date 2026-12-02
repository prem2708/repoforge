# RepoForge AI

AI-powered **Task Factory Engine** built to run entirely on free tiers:
- **Web App (`frontend/`)**: Next.js App Router, Tailwind CSS, Clerk OAuth (GitHub + Google), Prisma + Neon Postgres (`pgvector`), deployed on Vercel Hobby.
- **Pipeline Runner (`backend/`)**: Isolated two-job GitHub Actions workflow (`Job A` secret-free sandbox + `Job B` LangGraph.js + Groq + local `@huggingface/transformers` 384-dim embeddings).

## Repository Structure

```text
frontend/                       # Next.js web app & API (Vercel)
  app/                          # App Router pages & REST route handlers
  components/                   # UI components
  lib/                          # Prisma client, Clerk auth, HMAC tokens, quota, GitHub dispatch, ZIP export
  prisma/                       # Schema and pgvector migration (0001_init)
  tests/                        # Vitest unit tests
  e2e/                          # Playwright smoke tests

backend/                        # Public runner repo (GitHub Actions)
  .github/workflows/            # pipeline.yml (Job A -> Job B) & maintenance.yml (retention + watchdog)
  packages/shared/              # Zod schemas, validation, Markdown/JSON formatters
  packages/sandbox/             # Job A: git clone, AST scan, stack detect, secret-free baseline tests
  packages/pipeline/            # Job B: LangGraph agents, Groq rate-limit wrapper, pgvector similarity
  tests/                        # Unit, contract, integration, golden, and security tests
```

## Quick Local Setup

1. Build and test `backend`:
   ```bash
   cd backend
   npm install
   npm run prisma:generate
   npm run build
   npm test
   ```

2. Build and test `frontend`:
   ```bash
   cd frontend
   npm install
   npx prisma generate
   npm test
   npm run build
   ```

3. Configure environment variables from `frontend/.env.example` and `backend/.env.example`, then run `npx prisma migrate deploy` against your Neon Postgres database.
