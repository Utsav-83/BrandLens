# BrandLens — Roadmap

> Only features **NOT yet in the codebase** (verified against `src/`, `tests/`, `prisma/`).  
> Each item: **Why it matters** + **Rough size** (S = 1-2 weeks, M = 3-4 weeks, L = 6-8 weeks).

---

## 1. Visual & Accessibility Review Engine  (L)

**Why**: Marketing copy frequently ships as rendered images — social banners, display ads, Figma exports, PDF proofs. Text-only review misses:
- Contrast violations (WCAG AA 4.5:1 text, 3:1 graphical)
- Font size / legibility issues on mobile
- Logo color / clear-space violations
- Unapproved imagery or off-brand visual elements

**Design & Approach**:
- WebAssembly Tesseract OCR (`tesseract.js` WASM build) for text extraction from PNG/JPG/SVG/PDF
- Canvas-based color palette extraction (dominant colors → WCAG contrast calculation)
- Logo detection via template matching / perceptual hashing against approved asset library
- Automated contrast ratio calculator (text vs background, graphical elements vs adjacent)
- Results surfaced as findings with visual snippets (bounding boxes) in Submission Workspace

**Success Metric**: 100% automated detection of contrast violations and unapproved logo color variations on uploaded PNG/JPG/SVG creative assets.

**Code Touchpoints**: New `src/lib/vision/` module; extend `SubmissionWorkspace` with image preview + overlay; new API `/api/submissions/[id]/vision-analyse`

---

## 2. Governance Insights & Conflict Detection Dashboard  (M)

**Why**: Over time, enterprise brand guidelines accumulate silent contradictions:
- Updated brand guide vs. unarchived legacy fact sheet
- Glossary term `AVOID: X → USE: Y` conflicts with older `AVOID: Y → USE: Z`
- Claims register permits "instant settlement" but approved facts say "2 business days"
- Team-specific glossaries drift from central brand guide

**Design & Approach**:
- Background worker (`src/lib/insights/worker.ts`) runs cross-source contradiction checks on schedule (cron) and on source publish
- Checks: glossary↔glossary, glossary↔facts, facts↔claims, claims↔brand guide
- Contradiction types: direct negation, numeric mismatch, mutually exclusive categories
- Aggregated dashboard (`/insights`) with: contradiction count by severity, recurring team errors, stale fact expiration warnings, rule hit frequency heatmap
- Slack/Email alert webhook for new high-severity contradictions

**Success Metric**: Proactive alert generation for 100% of mutually contradictory statements across active knowledge base sources.

**Code Touchpoints**: New `src/app/insights/` page; background worker; new Prisma models `Contradiction`, `InsightAlert`; cron job via Vercel Cron or external scheduler

---

## 3. Evaluation Suite & Local Open-Model Inference  (L)

**Why**: Enterprises in regulated sectors (healthcare, finance, gov) often restrict transmitting confidential copy to external cloud APIs (Gemini, OpenAI, Anthropic). They need:
- **Local inference**: Llama 3, Mistral, Phi-3 via Ollama / vLLM / llama.cpp
- **Evaluation harness**: Golden test fixtures + automated precision/recall benchmarks
- **No outbound cloud calls** in "private mode"

**Design & Approach**:
- **Provider abstraction**: Extend `LLMClient` interface (`src/lib/llm/index.ts`) with `local` provider; support Ollama HTTP API (`/api/generate`), vLLM OpenAI-compatible endpoint, llama.cpp server
- **Golden fixtures**: Expand `tests/fixtures/` to 50+ labelled edge cases (glossary edge cases, numeric edge cases, tone edge cases, injection attempts, numeric hallucinations, expired fact detection)
- **Automated benchmarks**: `npm run eval:rules` (rules precision/recall), `npm run eval:retrieval` (BM25 vs hybrid Recall@3, MRR), `npm run eval:ai` (AI judge precision on supported/unsupported claims, citation validation precision, hallucination detection recall)
- **Private mode flag**: `LLM_PROVIDER=local` + `LLM_LOCAL_ENDPOINT=http://localhost:11434` → zero outbound cloud network calls
- **CI integration**: Benchmarks run on PR; regression gate on precision < 95%

**Success Metric**: ≥ 95% precision on hallucination detection, ≥ 90% recall on citation validation, with **zero outbound cloud network calls** when operating in private local mode.

**Code Touchpoints**: Extend `src/lib/llm/`; new `scripts/eval-*.ts` scripts; new Vitest suites; Docker Compose for local vLLM/Ollama in CI

---

## 4. Multi-Tenant Workspace Switching & SSO  (M)

**Why**: Current demo is single-workspace ("Aurora Pay"). Enterprise needs:
- Multiple workspaces per org (brand, region, product line)
- SAML/OIDC SSO (Okta, Azure AD, Google Workspace)
- Role mapping from IdP groups → BrandLens roles
- Cross-workspace analytics for global brand teams

**Design & Approach**:
- Prisma: add `Organization` model, `Workspace` → `Organization` relation, `User` → `Organization` membership
- NextAuth.js v5 integration (or custom SAML/OIDC via `@node-saml` / `openid-client`)
- Workspace switcher in Navbar (org → workspace)
- Admin: workspace provisioning, role mapping UI, audit log aggregation across workspaces

**Success Metric**: Enterprise can onboard 10+ workspaces under single org with SSO in < 30 min.

**Code Touchpoints**: Prisma schema migration; `src/lib/auth/sso.ts`; Navbar workspace switcher; new admin pages

---

## 5. Parallel Review Branches with SLA Escalation  (M)

**Why**: Current workflow is strictly sequential (Brand → Legal → Compliance). Real orgs need:
- Parallel Brand + Legal review (independent, concurrent)
- SLA timers: "Legal must respond within 48h" → auto-escalate to manager
- "Fast track" for low-risk content (only Brand stage)
- Conditional stages: high-severity numeric finding → mandatory Legal; tone-only → Brand only

**Design & Approach**:
- Prisma: `ApprovalStage.parallelGroup` (stages in same group run concurrently)
- SLA: `ApprovalStage.slaHours` + background worker checks overdue → auto-escalate / notify
- Fast-track: `ApprovalRule.minimumSeverity = "high" AND category IN (...)` → skip to Compliance
- Dashboard: `/queue` shows SLA countdown per submission per stage

**Success Metric**: 50% reduction in median review cycle time for multi-stage submissions.

**Code Touchpoints**: Prisma schema migration; `src/lib/workflow.ts` (stage resolution logic); background worker; `/queue` UI enhancements

---

## 6. Merkle Tree Anchoring / RFC 3161 Timestamping  (S)

**Why**: SHA-256 hash chain proves internal consistency. External anchoring proves *when* the chain existed — critical for legal non-repudiation.

**Design & Approach**:
- Periodic (hourly) Merkle root of latest audit hashes → submit to public transparency log (Cloudflare Logs, Google Trillian) or RFC 3161 TSA (FreeTSA, DigiCert)
- Store anchor receipt (TSA token or Merkle proof) in `AuditLog.anchor` column
- Verification UI: "Show external anchor" → displays timestamp + verification link

**Success Metric**: Every audit entry has verifiable external timestamp within 1 hour of creation.

**Code Touchpoints**: Prisma migration (`anchor` column on `auditLog`); background anchor worker; `/audit` UI enhancement

---

## 7. Automated Contrast & Font Legibility Audit on Imagery  (M)

**Why**: Part of Visual Engine (Item 1) but standalone value — can run on uploaded creative assets *without* full OCR pipeline.

**Design & Approach**:
- Canvas-based analysis: sample text regions → compute font size (px) → check against WCAG 14pt/18pt thresholds
- Color contrast: dominant text color vs dominant background color in sampled regions
- Font family detection (via OCR font classification) → check against approved font stack

**Success Metric**: 100% detection of sub-14px body text and contrast < 4.5:1 on uploaded creative assets.

**Code Touchpoints**: `src/lib/vision/accessibility.ts`; integrate with `/api/submissions/[id]/vision-analyse`

---

## Summary Table

| # | Feature | Size | Dependencies |
|---|---------|------|--------------|
| 1 | Visual & Accessibility Review Engine | L | WASM Tesseract, canvas |
| 2 | Governance Insights & Conflict Detection | M | Background worker, cron |
| 3 | Evaluation Suite & Local Inference | L | Ollama/vLLM, golden fixtures |
| 4 | Multi-Tenant + SSO | M | Prisma migration, NextAuth |
| 5 | Parallel Review + SLA Escalation | M | Prisma migration, worker |
| 6 | Merkle/RFC3161 Anchoring | S | Background worker |
| 7 | Automated Contrast/Font Audit | M | Canvas, OCR |

---

## Not in Current Roadmap (Explicitly Deferred)

| Feature | Reason |
|---------|--------|
| Real-time collaborative editing (Google Docs style) | Requires CRDT/OT infrastructure; out of scope |
| AI-powered rewrite generation (beyond suggestedFix) | High hallucination risk; contradicts "humans decide" |
| Auto-translation / i18n for global brands | Requires translation memory + glossary sync; separate product |
| Plugin ecosystem (Figma, Contentful, HubSpot) | Requires stable API v1 + OAuth apps; post-launch |
| Advanced analytics / BI dashboards | Can be built on top of audit log API; not core |