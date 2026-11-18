# BrandLens (Round 2 Hackathon Release)

> **Pre-publication brand-governance & compliance platform**  
> *Rules first. AI second. Humans in control. Sealed with cryptographic integrity.*

---

## 🚀 Live Demo & Links

- **Live Deployed App**: <MY REAL PRODUCTION URL>
- **GitHub Repository**: `https://github.com/Utsav-83/BrandLens`
- **Team**: <NAMES AND ROLES>

---

## 📖 What is BrandLens?

BrandLens is a pre-publication brand-governance platform for marketing, copy, and legal teams. Creators submit drafts (raw text, `.docx`, `.pdf`). The system verifies the content against the organisation’s own approved sources (brand voice guide, terminology glossary, approved facts, and claims register).

### Non-Negotiable Core Principles
1. **No source, no verdict**: An AI finding is surfaced **only** if its cited source quote appears verbatim (normalised) inside retrieved source passages. Otherwise, it is dropped. Unsubstantiated claims are reported strictly as `unsupported_claim` (capped at medium severity), never fabricated.
2. **Rules first, AI second**: Deterministic checks (glossary, banned absolutes, numerical fact comparisons, tone/slang, accessibility, reading ease) execute without an LLM. The AI judge evaluates nuanced tone and claim context only.
3. **The AI never publishes or overwrites**: Human creators accept, edit, or reject each proposed rewrite. Managers and reviewers approve or request revisions.
4. **Resilient zero-failure mode**: If no LLM key is configured or the LLM times out (20s timeout), BrandLens degrades gracefully to **rules-only mode** with a visible banner (`AI review unavailable, rules-only results`).
5. **Zero-guidance judging**: 1-click demo logins (`creator`, `reviewer`, `legal_reviewer`, `manager`, `admin`), pre-seeded "Aurora Pay" fintech workspace, and a **"Load sample flawed content"** button.
6. **Cryptographic tamper-evident audit ledger**: Every review event, human decision, edit, comment, and state change is sealed in a SHA-256 hash chain protected by transaction-level Postgres advisory locks.

---

### 🌟 Round 3 Major Features
1. **Multi-Stage Approval Matrix & Routing Engine**: Sequenced review stages across Brand (`reviewer`), Legal (`legal_reviewer`), and Compliance (`manager`). Stage requirements are dynamically derived from finding categories (e.g. numeric fact disputes enforce mandatory Legal sign-off).
2. **Custom Workspace Rule Builder & Test Sandbox**: Admins create bespoke banned phrases, regex patterns, required disclaimers, and numeric ranges. Includes a real-time character span match testing sandbox, immutable version snapshots, and one-click rollback.
3. **Hybrid Knowledge Retrieval (`pgvector` + BM25)**: Dense embeddings in PostgreSQL via `pgvector` fused with Robertson BM25 using Reciprocal Rank Fusion ($k=60$), with keyword-only fallback (`"Semantic search unavailable, keyword search only"`). The recorded 28-query benchmark uses a local hashing embedder and is labelled separately in [the evaluation report](docs/retrieval-eval.md); it is not a real-provider measurement. The real-provider evaluation remains pending a successful Neon connection and full backfill.

---

## 🏛️ System Architecture

```mermaid
flowchart TD
    subgraph INGESTION["1. Content Ingestion"]
        A["Creator Input: Text / DOCX / PDF"] --> B["Magic-Byte & Parser\n(mammoth / unpdf)"]
    end

    subgraph ENGINE["2. Hybrid Review Engine"]
        B --> C["Deterministic Rules Engine\n(Glossary, Absolutes, Numbers, Tone, Readability, A11y)"]
        B --> D["Knowledge Base Retrieval\n(BM25 Okapi / TF-IDF Scoring)"]
        D --> E["Active Sources\n(Voice Guide, Facts, Claims, Glossary)"]
        D --> F["Expired Facts Pool\n(Outdated Claim Detector)"]
        
        C --> G["Rule Findings (Conf: 1.0)"]
        D --> H["AI Judge (LLM)\n(Gemini / OpenAI / Anthropic / Groq)"]
        H --> I["Citation & Math Validator\n(Normalised Quote & Number Matching)"]
        I --> J["Validated AI Findings"]
    end

    subgraph WORKFLOW["3. Human Decision & State Machine"]
        G & J --> K["Deduplication & Union"]
        K --> L["Submission Workspace\n(Inline Severity Highlights)"]
        L --> M["Creator: Accept / Edit / Reject"]
        M --> N["Submit for Review\n(Blocked if High Severity Pending)"]
        N --> O["Review Queue\n(Manager / Reviewer Signoff)"]
        O --> P["Approved & Sealed Copy"]
    end

    subgraph AUDIT["4. Cryptographic Security"]
        M & N & O & P --> Q["Transaction-Level Advisory Lock\n(pg_advisory_xact_lock)"]
        Q --> R["SHA-256 Hash Chain\n(Hash_n = SHA256(Hash_n-1 + Payload))"]
        R --> S["Audit Verification Badge\n(Green / Red Integrity Indicator)"]
    end
```

---

## ⚡ 2-Minute Judge Walkthrough

1. **Launch App**: Open the deployed link or `http://localhost:3000/login`.
2. **1-Click Login**: Click the large teal button **"Continue as Creator"** (`creator@aurora.test`).
3. **Load Sample Copy**: Click **"New Draft"** in the top navigation, then click the **"Load Sample Flawed Content"** button. This pre-fills:
   > *"Hey guys, our Smart-Pay app is the #1 fastest and 100% secure! Fees are just 0.5% and we settle in 5 minutes!!!"*
4. **Run Analysis**: Click **"Save & Run Analysis"**. Notice how the hybrid engine flags:
   - Glossary violation: `Smart-Pay` $\rightarrow$ `SmartPay`
   - Banned slang: `guys`
   - Forbidden absolutes: `#1`, `fastest`, `100% secure`
   - Numeric mismatch: `0.5%` (unsupported; approved fact is `1.8%`) and `5 minutes` (unsupported; approved fact is `2 business days`)
   - Excess exclamation marks (`!!!`)
5. **Human Governance**:
   - Click **"Accept Fix"** on the glossary finding. Notice how the draft text updates in real time and offsets shift cleanly!
   - Click **"Reject"** on a finding and enter a justification (e.g. *"Approved by legal council"*).
6. **Submit for Review**: Resolve remaining High findings, then click **"Submit for Review"**.
7. **Switch to Reviewer**: Click **Logout**, then click **"Continue as Reviewer"** (`reviewer@aurora.test`).
8. **Approve by Stage**: Brand reviewer approves Brand, Legal reviewer approves Legal, then manager approves Compliance when a high-severity finding requires it. Each stage must be decided in order.
9. **Verify Audit Trail**: Go to **"Audit Trail"** (`/audit`) and click **"Verify Integrity"**. See the green cryptographic verification badge confirming that all SHA-256 records match without tampering!

---

## 👥 Demo Accounts (Pre-Seeded)

| Role | Email | Password | Permissions |
| :--- | :--- | :--- | :--- |
| **Creator** | `creator@aurora.test` | `AuroraDemo2026!` | Create submissions, upload docs, accept/edit/reject fixes, submit for review |
| **Reviewer** | `reviewer@aurora.test` | `AuroraDemo2026!` | Access review queue, inspect diffs, comment, approve or request revisions |
| **Legal Reviewer** | `legal_reviewer@aurora.test` | `AuroraDemo2026!` | Decide Legal approval stages after Brand |
| **Manager** | `manager@aurora.test` | `AuroraDemo2026!` | Review queue, approve/request changes, view audit trail, verify integrity |
| **Admin** | `admin@aurora.test` | `AuroraDemo2026!` | Full knowledge base write access, custom rule builder, upload sources, audit trail verification |

*When `DEMO_MODE=true` is enabled, one-click demo login buttons are active on the `/login` screen.*

### Approval stage assignment

- **Brand** → `reviewer@aurora.test` (`reviewer` role)
- **Legal** → `legal_reviewer@aurora.test` (`legal_reviewer` role)
- **Compliance** → `manager@aurora.test` (`manager` role); required for any high-severity finding
- Admin can act on any stage, but cannot decide a submission they created.

At submission time, the matrix uses every finding category present, including pending findings and findings with accepted, edited, or rejected-with-reason decisions. For example, a rejected `tone` finding still routes through Brand. Matching category/severity rules add their stages; when no rule matches, Brand is required.

### Custom workspace rules

Admins can open **Rules** (`/rules`) to create deterministic banned-phrase, regex, required-disclaimer, and numeric-threshold rules. Numeric ranges use `minimum..maximum` (for example `0..100`). The sandbox returns matching character spans and does not save rules or create findings. Regex rules accept a deliberately conservative subset: patterns are limited to 200 characters, may use at most one repetition operator, and cannot use nested quantified groups, repeated alternation groups, backreferences, or lookarounds. Sample text is limited to 100,000 characters and each rule returns at most 50 matches. Every save and enable/disable action creates an editor-attributed version and an audit-chain entry.

---

## 🛠️ Tech Stack & Real Versions

- **Framework**: Next.js 16.4.3 (App Router, Turbopack for development, webpack for production builds, dynamic routing)
- **Runtime**: Node 22 LTS or newer (unpdf requires Node >= 22; Prisma 7 requires ^20.19 || ^22.12 || >=24)
- **Language**: TypeScript 5.8.2
- **Database & ORM**: PostgreSQL with Prisma ORM 7.10.1 (`@prisma/adapter-pg` driver adapter, custom generated client)
- **UI & Styling**: Tailwind CSS v4, Lucide React icons, WCAG AA compliant contrast
- **Security & Auth**: `jose` 6.2.13 (HS256 JWT in HttpOnly cookies), `bcryptjs` 3.0.3, Same-Origin enforcement, Postgres Advisory Locks
- **Document Parsing**: `mammoth` 1.13.0 (DOCX), `unpdf` 1.9.1 (PDF with magic-byte `%PDF-` validation)
- **Diffing**: `diff` 9.0.0
- **Testing**: Vitest 3.2.7 (322 passed, 1 skipped across 23 passed test files, 24 test files total; the skipped test is a live PostgreSQL concurrency check requiring a separate test DB)

---

## 📦 Local Setup Instructions

### 1. Clone & Install
```bash
git clone https://github.com/Utsav-83/BrandLens.git
cd Brandlens
npm install
```

### 2. Configure Environment
Copy `.env.example` to `.env`:
```bash
cp .env.example .env
```
Ensure your `.env` contains:
```ini
DATABASE_URL="postgresql://user:password@localhost:5432/brandlens?sslmode=disable"
DIRECT_URL="postgresql://user:password@localhost:5432/brandlens?sslmode=disable"
TEST_DATABASE_URL="postgresql://user:password@localhost:5432/brandlens_test?sslmode=disable"
JWT_SECRET="super-secret-at-least-32-chars-long-brandlens-hackathon-2026"
DEMO_MODE="true"

# LLM Configuration (Set to "none" for resilient rules-only mode)
# When a provider is set, LLM_MODEL is required; falls back to rules-only mode if empty
LLM_PROVIDER="none"   # "gemini" | "openai" | "anthropic" | "groq" | "none"
LLM_MODEL=""          # Set to a model id from your chosen provider
LLM_API_KEY=""

# Dense Embeddings Configuration (Hybrid Retrieval)
# Provider options: gemini | openai | none (falls back to BM25 if none or unconfigured)
EMBEDDING_PROVIDER="none"
EMBEDDING_MODEL=""
EMBEDDING_API_KEY=""
```

### 3. Generate Prisma Client & Run Migrations
```bash
npx prisma generate && npx prisma migrate deploy
```

### 4. Seed Database
```bash
npm run db:seed
```
*Seeds the "Aurora Pay" workspace with brand voice guide, 10+ glossary terms, approved facts (with an expired fact), claims register, and demo accounts.*

### 5. Start Development Server
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## 🧪 Running Tests & Quality Checks

```bash
# Run complete test suite (322 passed, 1 skipped across 23 passed test files, 24 test files total)
npm test

# Run integration tests against a live database (requires DIRECT_URL/TEST_DATABASE_URL)
npm run test:integration

# Run ESLint (Flat Config 9, zero warnings)
npm run lint

# Production build check
npm run build

# End-to-end smoke test against local or deployed server
npx tsx scripts/smoke-test.ts http://localhost:3000

# Strict TypeScript verification
npx tsc --noEmit

# Idempotent batch embedding of active source chunks in PostgreSQL
npm run embed:backfill

# Retrieval evaluation: benchmark BM25 vs Hybrid retrieval (Recall@3 and MRR)
npm run eval:retrieval

# End-to-end live test suite (75 automated checks verified on localhost http://localhost:3000 against production build + live Neon database; production deployment URL run pending)
node scripts/e2e-live.mjs http://localhost:3000
```

---

## ☁️ Deployment Guide (Vercel + Neon)

### 1. Database Provisioning (Neon)
1. Create a project on [Neon](https://neon.tech).
2. Copy the **Pooled connection string** (contains `-pooler` in host) and assign to `DATABASE_URL`.
3. Copy the **Direct connection string** (non-pooled) and assign to `DIRECT_URL`.
4. Create a separate branch in Neon for testing and assign to `TEST_DATABASE_URL`.

### 2. Apply Migrations & Seed
The repository includes the baseline migration in `prisma/migrations/0_init`. Run from your local environment against `DIRECT_URL` (or using `npx prisma migrate deploy` which reads `DIRECT_URL` directly from `.env`):
```bash
npx prisma migrate deploy
npm run db:seed
```

### 3. Deploy on Vercel
1. Import the repository into Vercel.
2. In **Project Settings $\rightarrow$ Build & Development Settings**:
   - Framework Preset: **Next.js**
   - Build Command: `prisma generate && next build`
   - Node.js Version: **22.x only**
3. In **Environment Variables**, add:
   - `DATABASE_URL`: *(Neon pooled connection string)*
   - `DIRECT_URL`: *(Neon direct connection string)*
   - `JWT_SECRET`: *(32+ character random secret)*
   - `DEMO_MODE`: `true`
   - `LLM_PROVIDER`: `gemini` (or `openai`, `anthropic`, `groq`, `none`)
   - `LLM_MODEL`: *(Set to a model id from your provider; required if LLM_PROVIDER != none, falls back to rules-only if empty)*
   - `LLM_API_KEY`: *(Your private API key; never committed to Git)*
   - `EMBEDDING_PROVIDER`: `gemini` (or `openai`, `none`)
   - `EMBEDDING_MODEL`: *(Set to an embedding model id from your provider; required if EMBEDDING_PROVIDER != none, falls back to BM25 keyword search if empty)*
   - `EMBEDDING_API_KEY`: *(Your private embedding API key; never committed to Git)*
4. Click **Deploy**. Vercel will build and deploy the application.

### 4. Safe Migrations, Redeployment & Rollback
- **Redeploy**: Push to `main` branch or trigger a redeploy from Vercel dashboard.
- **Database Migrations**: The baseline migration is located at `prisma/migrations/0_init`. Always deploy migrations with `npx prisma migrate deploy` (or `DATABASE_URL="$DIRECT_URL" npx prisma migrate deploy`) against the direct connection before triggering application code deployment.
- **Instant Rollback**: Use Vercel's **Instant Rollback** button to restore previous deployment. Use Neon point-in-time restore or branch restore if a database rollback is required.

---

## 📋 Feature Checklist: Done vs Round 3 Plan

| Feature Area | Round 2 (Current Status) | Planned for Round 3 |
| :--- | :--- | :--- |
| **Deterministic Rules** | ✅ 6 core rules + custom workspace rule builder with regex test sandbox & version history | 🚀 Automated grammar/spelling rule suggestions from corpus |
| **Knowledge Retrieval** | ✅ Hybrid dense semantic vectors (`pgvector`) + BM25 reciprocal rank fusion ($k=60$) | 🚀 Dynamic vector partition re-indexing and HNSW graph tuning |
| **AI Judge & Validation** | ✅ Multi-query retrieval, injection defense `<draft>`, verbatim quote validation | 🚀 Fine-tuned domain judge model + multi-turn conversational rewrite mode |
| **Document Ingestion** | ✅ `.docx`, `.pdf`, `.txt`, `.md` with magic-byte validation (5 MB limit) | 🚀 Vision OCR for scanned PDFs, banner ads, and Figma image layers |
| **Workflow & Decisions** | ✅ Multi-stage approval matrix (Brand, Legal, Compliance) + idempotent decisions & approval lock | 🚀 Parallel review branches with SLA escalation timers |
| **Tamper-Evident Audit** | ✅ Advisory locked SHA-256 hash chain with instant integrity verification | 🚀 Merkle tree anchoring to public blockchain or RFC 3161 timestamping |
| **Accessibility (a11y)** | ✅ WCAG AA contrast (4.5:1), keyboard accessible, icons paired with color | 🚀 Automated contrast and font legibility audit on uploaded imagery |

---

## ⚠️ Known Limitations & Future Work

1. **Scanned / Image-Only PDFs**: PDF text extraction relies on embedded text streams via `unpdf`. Scanned document OCR is scheduled for Round 3.
2. **In-Memory BM25 Indexing**: Currently constructs the BM25 index over active chunks at request time. This is blazingly fast for workspaces up to 10,000 chunks, but will transition to database-persisted inverted indices in Round 3.
3. **Single Active Workspace**: Demo environment is pre-configured for "Aurora Pay". Multi-tenant workspace switching will be exposed in Round 3.
4. **Rate-Limit Availability Trade-off**: Rate limiting is database-backed, but fails open if PostgreSQL is unavailable so database incidents do not block demo users. Limits therefore do not protect endpoints while the database is unreachable.

---

## 🔒 Security Summary

### Security Model
- **Server-Side Authorization**: `requireRole` is enforced on every protected Route Handler and Server Component (creators submit/edit, reviewers/managers sign off and read audit records, admins manage knowledge sources).
- **Audit Privacy**: Audit pages and APIs are limited to managers, reviewers, and admins; event payloads are omitted from the audit views so draft excerpts and comment text are not exposed there.
- **Ownership Enforcement**: Creators can view and edit their own submissions; admins can view and edit any submission in their workspace. Managers and reviewers can view submissions in review-related states. `assertCanViewSubmission` and `assertCanEditSubmission` enforce workspace and role boundaries, returning HTTP 404 for inaccessible submissions.
- **Separation of Duties**: `assertCanReview` in `src/lib/guards.ts` strictly forbids users (including admins) from approving or requesting changes on submissions they created (returning HTTP 403), and requires the submission to be in `in_review` status.
- **CSRF & Origin Verification**: `assertSameOrigin` validates request origins against the host on all mutating requests (`POST`, `PUT`, `PATCH`).
- **Content Security Policy & HSTS**: Strict CSP headers (`default-src 'self'`, `frame-ancestors 'none'`, `base-uri 'self'`, `form-action 'self'`, with `'unsafe-eval'` excluded in production builds). Strict-Transport-Security (`max-age=63072000; includeSubDomains`) is enforced in production.
- **Database-Backed Rate Limiting**: Sliding window rate limits stored in PostgreSQL (`RateLimit` table) protect critical endpoints:
  - Analyses (`POST /api/submissions/:id/analyse`): 10 per 10 minutes per user
  - Standard Login (`POST /api/auth/login`): 10 attempts per 10 minutes per IP and email
  - Demo Login (`POST /api/auth/demo/:role`): 30 attempts per 10 minutes per IP to accommodate shared event networks
  - Document Uploads (`/api/submissions/upload` & `/api/sources/upload`): 20 uploads per 10 minutes per user
- **Secure Cookie Sessions**: Session tokens are signed via `jose` HS256 JWT in `httpOnly`, `sameSite=lax` cookies (`secure: true` in production).
- **Content Privacy & Sanitisation**: Input validated via Zod (including UUID route params via `idParamSchema`); document drafts are evaluated at Temperature 0; draft text, request bodies, and API keys are never written to logs.
