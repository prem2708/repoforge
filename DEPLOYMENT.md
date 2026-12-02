# Deploying RepoForge AI (Cloudflare + Vercel + GitHub Actions)

## Architecture Overview

- **Frontend (`frontend/`) → Vercel**: Next.js App Router, Clerk Auth, Neon Postgres (`Prisma`), PDF/Markdown/JSON/ZIP exports.
- **Backend Gateway (`backend/packages/worker/`) → Cloudflare Workers**: Receives authenticated `POST /dispatch` calls from Vercel, runs prompt-guard endpoints, triggers scheduled cleanup crons, and dispatches the isolated runner workflow.
- **Isolated Code Sandbox (`backend/.github/workflows/pipeline.yml`) → GitHub Actions (Public Repo)**: Clones untrusted target repos and runs `npm test` / `pytest` in ephemeral Linux containers (Cloudflare Workers V8 isolates cannot execute `git clone` or arbitrary repo test suites directly).

---

## Step 1: Push `backend/` to a Public GitHub Repository

1. Use your public repo on GitHub (`prem2708/repoforge`), which already has `.github/workflows/pipeline.yml` at the root.
2. Push `backend/` to it:
   ```powershell
   cd c:\Users\Hp\Desktop\hackathon\backend
   git init
   git add .
   git commit -m "Initial RepoForge backend and Cloudflare worker"
   git branch -M main
   git remote add origin https://github.com/YOUR_USER/repoforge-runner.git
   git push -u origin main
   ```
3. In GitHub → **Repo Settings → Secrets and variables → Actions**, add:
   - `DATABASE_URL` (your Neon pooled URL)
   - `DIRECT_URL` (your Neon unpooled URL)
   - `GROQ_API_KEY` (your Groq API key)
4. Create a GitHub Fine-Grained Personal Access Token (`GITHUB_DISPATCH_TOKEN`) with **Actions: Read and write** and **Contents: Read** permissions scoped to `prem2708/repoforge`.

---

## Step 2: Deploy `backend` Worker to Cloudflare

1. Install worker dependencies and authenticate Wrangler:
   ```powershell
   cd c:\Users\Hp\Desktop\hackathon\backend
   npm install
   npx wrangler login
   ```
2. Generate a shared secret between Vercel and Cloudflare (`BACKEND_WORKER_SECRET`), then set Cloudflare secrets:
   ```powershell
   cd c:\Users\Hp\Desktop\hackathon\backend\packages\worker
   npx wrangler secret put BACKEND_WORKER_SECRET
   npx wrangler secret put GITHUB_DISPATCH_TOKEN
   npx wrangler secret put RUNNER_REPO
   npx wrangler secret put GROQ_API_KEY
   ```
   *(Enter `prem2708/repoforge` when prompted for `RUNNER_REPO`.)*
3. Deploy to Cloudflare Workers:
   ```powershell
   npx wrangler deploy
   ```
   Copy the deployed URL printed by Wrangler, e.g.:
   `https://repoforge-backend.YOUR_SUBDOMAIN.workers.dev`
4. Verify health:
   ```powershell
   Invoke-RestMethod "https://repoforge-backend.YOUR_SUBDOMAIN.workers.dev/health"
   ```

---

## Step 3: Deploy `frontend` to Vercel & Connect to Cloudflare

1. Install/run Vercel CLI from the **monorepo root** (so `frontend/vercel.json` can build `../backend/packages/shared` cleanly), or link the root repo in Vercel with Root Directory = `frontend`:
   ```powershell
   cd c:\Users\Hp\Desktop\hackathon\frontend
   npx vercel login
   npx vercel
   ```
2. Set the required Environment Variables in Vercel (`npx vercel env add <NAME> production` or in the Vercel Dashboard):
   - `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`
   - `CLERK_SECRET_KEY`
   - `CLERK_WEBHOOK_SECRET` *(optional until configuring Clerk webhook)*
   - `NEXT_PUBLIC_CLERK_SIGN_IN_URL=/sign-in`
   - `NEXT_PUBLIC_CLERK_SIGN_UP_URL=/sign-up`
   - `DATABASE_URL` *(Neon pooled)*
   - `DIRECT_URL` *(Neon unpooled)*
   - `BACKEND_WORKER_URL=https://repoforge-backend.YOUR_SUBDOMAIN.workers.dev`
   - `BACKEND_WORKER_SECRET=<same secret you set in Cloudflare Step 2>`
   - `CALLBACK_SECRET=<32-byte random hex>`
   - `APP_BASE_URL=https://YOUR-VERCEL-APP.vercel.app`
3. Deploy to production:
   ```powershell
   npx vercel --prod
   ```
4. Apply Prisma migrations to Neon (if not already applied):
   ```powershell
   cd c:\Users\Hp\Desktop\hackathon\frontend
   npx prisma migrate deploy
   ```
5. Update `APP_BASE_URL` in Vercel and your **Clerk Dashboard** allowed domain/redirect URLs + Webhook URL (`https://YOUR-VERCEL-APP.vercel.app/api/webhooks/clerk`) to match your live Vercel URL.
