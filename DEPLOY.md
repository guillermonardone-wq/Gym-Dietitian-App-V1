# Deploying The Gym Dietitian (thegymdietitian.com)

Stack: Next.js 14 (App Router) on Vercel + Supabase Postgres + Anthropic API.
Node is pinned to 22.x (`package.json engines`); the build runs
`prisma generate && next build` (also configured in `vercel.json`).

Work through the steps in order. Steps 1–2 happen once; 3–7 repeat per
environment.

---

## 1. Create the Supabase project

1. Sign in at https://supabase.com/dashboard and create a new project
   (org: The Gym Dietitian, region: closest to your clients, e.g. `us-east-1`
   to match the Vercel `iad1` region in `vercel.json`).
2. Choose a strong database password and store it in a password manager.
3. From **Project Settings → Database → Connection string**, note both:
   - **Pooled** connection (port `6543`, `pgbouncer=true`) — used by the app
     at runtime (`DATABASE_URL` in Vercel).
   - **Direct** connection (port `5432`) — used for running migrations.

   For the pooled URL, append `?pgbouncer=true&connection_limit=1` so Prisma
   works correctly behind PgBouncer in serverless functions.

## 2. HIPAA: execute the BAA BEFORE any real client data enters

**Do not enter, import, or let clients submit any real health information
until a Business Associate Agreement is executed with Supabase** (and the
project is on a HIPAA-eligible plan with the HIPAA add-on enabled for this
project). Intake records contain PHI (health history, symptoms, medications).

- Supabase HIPAA docs: https://supabase.com/docs/guides/security/hipaa-compliance
- Shared responsibility model: https://supabase.com/docs/guides/deployment/shared-responsibility-model
- The BAA is available on the Team/Enterprise plans — contact Supabase via
  https://supabase.com/contact/enterprise if needed.

The same review applies to the other processors in the chain before real PHI
flows through them: Vercel (hosting; BAA available on Enterprise) and
Anthropic (guide generation sends intake-derived data to the Claude API —
a BAA / appropriate agreement must be in place; see
https://trust.anthropic.com). Until all BAAs are signed, use only the seeded
test client and synthetic data.

## 3. Set environment variables in Vercel

Create the Vercel project (import the GitHub repo; framework auto-detects
Next.js). Then in **Project → Settings → Environment Variables** add, for
Production (see `.env.example` for descriptions):

| Variable | Value |
| --- | --- |
| `DATABASE_URL` | Supabase **pooled** connection string (`...:6543/postgres?pgbouncer=true&connection_limit=1`) |
| `JWT_SECRET` | `openssl rand -hex 32` |
| `ENCRYPTION_KEY` | `openssl rand -hex 32` |
| `ANTHROPIC_API_KEY` | from https://platform.claude.com (Console → API keys) |
| `ANTHROPIC_MODEL` | `claude-fable-5` (default; optional) |
| `ANTHROPIC_FALLBACK_MODEL` | `claude-opus-4-8` (default; optional) |
| `APP_URL` | `https://thegymdietitian.com` |
| `APP_VERSION` | current release, e.g. `1.0.0` |
| `LOG_LEVEL` | `info` |

Notes:
- Do NOT set `ADMIN_PASSWORD`/`TEST_CLIENT_PASSWORD` in Vercel; those are
  seed-time inputs you pass locally in step 6.
- Guide generation with `claude-fable-5` can run for minutes; `vercel.json`
  sets `maxDuration: 300` for the generate route, which requires a plan with
  extended function durations (Pro, or Hobby with Fluid Compute enabled).

## 4. Run migrations against Supabase

From your machine (or CI), using the **direct** (port 5432) connection:

```bash
DATABASE_URL="postgresql://postgres:<password>@db.<project-ref>.supabase.co:5432/postgres" \
  npx prisma migrate deploy
```

Expected output: both migrations applied
(`20260328005529_init`, `20260328030432_add_guide_generation_jobs`).

Optional sanity check (should print "No difference detected"):

```bash
DATABASE_URL="...5432/postgres" npx prisma migrate diff \
  --from-schema-datasource prisma/schema.prisma \
  --to-schema-datamodel prisma/schema.prisma
```

## 5. Point thegymdietitian.com DNS at Vercel

1. Vercel → Project → **Settings → Domains** → add `thegymdietitian.com`
   and `www.thegymdietitian.com` (set the www → apex redirect, or the
   reverse, per preference).
2. At the DNS registrar:
   - Apex `thegymdietitian.com`: `A` record → `76.76.21.21`
     (or switch nameservers to Vercel DNS, which Vercel will offer).
   - `www`: `CNAME` → `cname.vercel-dns.com`.
3. Wait for the domain to show **Valid Configuration** in Vercel; TLS
   certificates are provisioned automatically.
4. `middleware.ts` already allows `https://thegymdietitian.com` in CORS and
   sets HSTS; auth cookies are `httpOnly`, `secure` (in production), and
   `SameSite=Strict` — no changes needed for the production domain.

## 6. Run the seed

From your machine, against the **direct** connection:

```bash
DATABASE_URL="postgresql://postgres:<password>@db.<project-ref>.supabase.co:5432/postgres" \
ADMIN_EMAIL="dietitiansandra@gmail.com" \
ADMIN_PASSWORD="<choose-a-strong-password>" \
TEST_CLIENT_PASSWORD="<choose-a-test-password>" \
  npm run db:seed
```

This creates (idempotently — safe to re-run):
- Admin user **Sandra** (`ADMIN_EMAIL`)
- The active `guide_generation_system` prompt template — **a PLACEHOLDER**.
  Replace it with Sandra's master prompt (insert a new row with `version: 2`,
  `active: true`) before generating client-facing guides.
- Test client `test.client@thegymdietitian.com` with a complete 7-section
  STANDARD_BODY_RECOMP intake.

## 7. Verify the pipeline against production

Health first:

```bash
curl -s https://thegymdietitian.com/api/health | jq
# expect: {"status":"healthy", "database":{"status":"connected", ...}}
```

Then the end-to-end generation check using the seeded test client:

```bash
BASE_URL="https://thegymdietitian.com" \
TEST_CLIENT_PASSWORD="<test password from step 6>" \
  npm run verify:pipeline
```

This logs in as the test client, calls `POST /api/guides/generate` (real
Claude call — uses the production `ANTHROPIC_API_KEY`), and asserts the
guide is created and that a second call is idempotent. For deep job-row
assertions (raw response, prompts, token counts) run the in-process mode
pointed at the same database:

```bash
DATABASE_URL="...5432/postgres" JWT_SECRET="<prod JWT_SECRET>" \
ENCRYPTION_KEY="<prod ENCRYPTION_KEY>" ANTHROPIC_API_KEY="<key>" \
  npm run verify:pipeline
```

Afterwards, delete the test guide (or leave it — it belongs to the synthetic
test client only).

---

## Production posture notes (M1 review)

- **Security headers** (`src/middleware.ts`): CSP, HSTS (`includeSubDomains;
  preload`), `X-Frame-Options: DENY`, `nosniff`, referrer and permissions
  policies are applied to every response. CSP currently allows
  `'unsafe-inline' 'unsafe-eval'` for scripts — required by Next.js 14
  without a nonce setup; tightening this is an M2+ hardening item.
- **Cookies**: `httpOnly`, `secure` in production, `SameSite=Strict`, scoped
  to `/`. Correct for the production domain.
- **Error responses**: `apiError` returns generic messages/codes; stack
  traces are logged server-side only. `/api/health` exposes no secrets.
- **Known limitation**: the login rate limiter is in-memory and per-instance,
  so it is largely ineffective on serverless. Acceptable for beta; replace
  with an edge/KV-based limiter (e.g. Upstash) in M2+.
