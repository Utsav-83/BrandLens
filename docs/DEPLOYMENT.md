# BrandLens Deployment Guide

## Overview

This guide covers deploying BrandLens to **Vercel** with a **Neon** PostgreSQL database. The application uses Prisma ORM with pgvector for embeddings, and requires Node.js 22.x.

---

## 1. Neon Database Setup

### Create Neon Project

1. Go to [Neon Console](https://console.neon.tech)
2. Create a new project (choose a region close to your Vercel deployment)
3. **Enable pgvector extension** in the Neon dashboard:
   - Go to your project → Extensions
   - Search for "vector" and enable it
   - Or run `CREATE EXTENSION IF NOT EXISTS vector;` via the SQL editor

### Get Connection Strings

Neon provides two connection strings:

| Type | Use Case | Format |
|------|----------|--------|
| **Pooled** (`-pooler`) | Application runtime (Vercel functions) | `postgresql://user:pass@ep-xxx-pooler.region.aws.neon.tech/db?sslmode=require` |
| **Direct** | Migrations, seeding, local development | `postgresql://user:pass@ep-xxx.region.aws.neon.tech/db?sslmode=require` |

**Important**: Save both. You need the **Direct URL** for migrations/seed from your local machine.

---

## 2. Required Environment Variables

| Variable | Description | Example |
|----------|-------------|---------|
| `DATABASE_URL` | **Pooled** Neon connection (Vercel runtime) | `postgresql://user:pass@ep-xxx-pooler.region.aws.neon.tech/brandlens?sslmode=require` |
| `DIRECT_URL` | **Direct** Neon connection (migrations/seed) | `postgresql://user:pass@ep-xxx.region.aws.neon.tech/brandlens?sslmode=require` |
| `JWT_SECRET` | Signing key for auth tokens (48+ bytes base64) | `openssl rand -base64 48` |
| `DEMO_MODE` | Enable demo accounts & banner (`true`/`false`) | `true` (public demo) / `false` (production) |
| `LLM_PROVIDER` | AI provider: `openai`, `anthropic`, `none` | `openai` |
| `OPENAI_API_KEY` | OpenAI API key (if LLM_PROVIDER=openai) | `sk-...` |
| `ANTHROPIC_API_KEY` | Anthropic API key (if LLM_PROVIDER=anthropic) | `sk-ant-...` |
| `NODE_ENV` | Set to `production` in Vercel | `production` |

### Generate JWT_SECRET

```bash
openssl rand -base64 48
# Example output: a1B2c3D4e5F6g7H8i9J0k1L2m3N4o5P6q7R8s9T0u1V2w3X4y5Z6=
```

---

## 3. Vercel Configuration

### Project Settings

| Setting | Value |
|---------|-------|
| Framework Preset | Next.js |
| Build Command | `prisma generate && next build` |
| Output Directory | `.next` (default) |
| Install Command | `npm install` |
| Node.js Version | 22.x (set in `.nvmrc` or Vercel settings) |

### Environment Variables in Vercel

Add all variables from section 2 to Vercel → Settings → Environment Variables.

**Critical**: Set `DATABASE_URL` to the **Pooled** connection string for runtime.

---

## 4. Database Migration & Seed (Local → Neon)

Run these from your **local machine** using the **Direct URL**:

```bash
# 1. Set DIRECT_URL to Neon direct connection string
export DIRECT_URL="postgresql://user:pass@ep-xxx.region.aws.neon.tech/brandlens?sslmode=require"

# 2. Run migrations (idempotent, safe to re-run)
npx prisma migrate deploy

# 3. Seed the database (idempotent, safe to re-run)
npm run db:seed

# 4. Optional: seed 30-day historical data for insights dashboard
npm run db:seed -- --history
```

### Verify Idempotency

Both `prisma migrate deploy` and `npm run db:seed` are **idempotent**:

- `prisma migrate deploy`: Only applies pending migrations; no-op if up to date
- `npm run db:seed`: Checks for existing "Aurora Pay" workspace with complete setup; no-op if already seeded
- `npm run db:seed -- --history`: Checks for existing historical data before inserting

---

## 5. Route Configuration Verification

All API routes using Prisma, bcrypt, jose, mammoth, or unpdf have:

```typescript
export const runtime = "nodejs";
```

The `/api/submissions/[id]/analyse` route additionally has:

```typescript
export const maxDuration = 60; // 60 seconds on Vercel Pro
```

Verified routes with `runtime = "nodejs"`:
- All `/api/auth/*` routes
- All `/api/submissions/*` routes (including `analyse` with `maxDuration=60`)
- All `/api/sources/*` routes (uses `mammoth`, `unpdf`)
- All `/api/rules/*` routes
- `/api/insights`, `/api/audit/*`, `/api/approval-matrix`

---

## 6. Health Check Endpoint

### `/api/health` (GET)

No authentication required. Returns app version and database reachability.

**Response (200 OK):**
```json
{
  "status": "healthy",
  "version": "0.1.0",
  "database": "connected",
  "timestamp": "2026-11-23T10:30:00.000Z"
}
```

**Response (503):**
```json
{
  "status": "unhealthy",
  "version": "0.1.0",
  "database": "disconnected",
  "error": "Connection timeout",
  "timestamp": "2026-11-23T10:30:00.000Z"
}
```

**Usage in monitoring:**
```bash
curl https://your-app.vercel.app/api/health
```

---

## 7. Smoke Test Script

Run the full creator → reviewer → audit-verify flow against a deployed URL:

```bash
npx tsx scripts/smoke-test.ts https://your-app.vercel.app
```

**What it tests:**
1. Creator login → New Draft → Load Sample → Save & Run Analysis
2. Verify findings (Smart-Pay, slang, absolutes, wrong numeric, exclamation)
2. Accept one fix, reject one with reason
3. Submit for review (blocked while High pending, works after resolution)
4. Reviewer login → Queue → Approve through stages
5. Final state = approved, text locked
6. Audit → Verify Integrity → valid indicator

---

## 8. Demo Mode & Reset

### DEMO_MODE

Set `DEMO_MODE=true` in Vercel env vars for public demo.

**Effects:**
- Shows "Demo workspace: data resets periodically" banner on all pages
- Enables one-click demo login buttons on `/login`
- Disables some destructive actions (optional)

### Reset Demo Data

Restores the seed data (workspace, users, sources, approval matrix) to clean state:

```bash
# From local machine with DIRECT_URL set
npm run db:reset-demo
```

**What it does:**
1. Deletes all submissions, findings, comments, audit logs
2. Re-runs the seed script (workspace, users, sources, approval matrix)
3. Optionally re-seeds historical data with `--history`

---

## 9. Redeploy & Rollback

### Redeploy

1. Push to main branch → Vercel auto-deploys
2. Or manually trigger in Vercel dashboard → Deployments → Redeploy
3. For database changes: run `prisma migrate deploy` locally against DIRECT_URL first

### Rollback

**Vercel:**
- Dashboard → Deployments → Click "..." on previous deployment → Promote to Production

**Database (Neon):**
- Neon branches: Create a branch before migration, restore from branch if needed
- Point-in-time recovery: Neon → Project → Branches → Restore to timestamp

---

## 10. Manual Steps Checklist

### In Neon Console

- [ ] Create project
- [ ] **Enable pgvector extension** (Extensions → vector)
- [ ] Note down **Pooled** connection string (for `DATABASE_URL`)
- [ ] Note down **Direct** connection string (for `DIRECT_URL`, migrations)
- [ ] Set compute size (start with 0.25 CU for dev, scale up for prod)

### In Vercel Dashboard

- [ ] Import Git repository
- [ ] Set **Build Command**: `prisma generate && next build`
- [ ] Set **Node.js Version**: 22.x
- [ ] Add all environment variables (see section 2)
- [ ] **Critical**: `DATABASE_URL` = Neon **Pooled** URL
- [ ] Deploy

### Local Machine (Post-Deploy)

- [ ] `export DIRECT_URL="<neon-direct-url>"`
- [ ] `npx prisma migrate deploy`
- [ ] `npm run db:seed`
- [ ] `npm run db:seed -- --history` (optional)
- [ ] `npx tsx scripts/smoke-test.ts https://your-app.vercel.app`
- [ ] Verify `/api/health` returns healthy

---

## 11. Troubleshooting

| Issue | Fix |
|-------|-----|
| `pgvector` not found | Enable extension in Neon dashboard or run `CREATE EXTENSION IF NOT EXISTS vector;` |
| `DATABASE_URL` connection timeout | Ensure using **Pooled** URL in Vercel, **Direct** URL locally |
| Prisma client not generated | Run `prisma generate` in build command |
| JWT_SECRET too short | Use `openssl rand -base64 48` (48+ bytes) |
| Demo mode not showing | Set `DEMO_MODE=true` in Vercel env vars, redeploy |
| Analysis times out | Increase `maxDuration` on analyse route (max 60s on Pro) |

---

## 12. Security Notes

- Never commit `.env.local` or `.env` files
- Rotate `JWT_SECRET` periodically
- Use Neon's IP allowlist for production
- Enable Vercel's WAF and DDoS protection
- Monitor audit logs via `/audit` page