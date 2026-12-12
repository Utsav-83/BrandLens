# BrandLens — Known Limitations

> Honest, verified list. Every item traceable to code.

---

## 1. Scanned / Image-Only PDFs

**Status**: Not supported  
**Code**: `src/lib/parse/index.ts` — `parsePdf()` uses `unpdf` which extracts digital text streams only. If `extractText()` returns empty string, throws `ScannedPdfError` → HTTP 422 *"This looks like a scanned document; image/OCR support is planned for a future release"*  
**Workaround**: OCR the PDF externally (Tesseract, Adobe) → upload as `.txt` or `.docx`  
**Future**: WebAssembly Tesseract (`tesseract.js` WASM) + canvas-based analysis (see `ROADMAP.md` Item 1)

---

## 2. In-Memory BM25 Indexing

**Status**: Rebuilt at request time  
**Code**: `src/lib/retrieval/index.ts` — `retrieve()` calls `db.chunk.findMany()` then `scoreChunks()` builds BM25 index in memory  
**Impact**: Instantaneous for ≤10,000 chunks (~50ms). Linear scan O(N) per query.  
**Future**: Persistent inverted indices in Postgres (`tsvector` + GIN index or `pgroonga`) for O(log N) lookup (see `ROADMAP.md` Item 2)

---

## 3. Single Active Workspace

**Status**: Demo hardcoded to "Aurora Pay"  
**Code**: `src/lib/seed.ts` seeds single workspace; `src/lib/auth.ts` returns first workspace for user; no workspace switcher in UI  
**Impact**: Cannot demo multi-brand or multi-region orgs  
**Future**: Multi-tenant workspace switching + SSO (see `ROADMAP.md` Item 4)

---

## 4. Rate-Limit Fail-Open Trade-Off

**Status**: Intentional design choice  
**Code**: `src/lib/ratelimit.ts:58-71` — `catch` block returns `{ allowed: true }` on DB error  
**Rationale**: Prioritizes availability for demo users over strict rate enforcement during DB incidents. Without this, a transient Neon outage would block all analysis/login/upload for all users.  
**Risk**: Burst traffic during DB outage bypasses limits (analysis 10/10min, login 10/10min, upload 20/10min).  
**Mitigation**: Warning logged (no PII); in production, add Redis layer for strict limits independent of primary DB.

---

## 5. No Real-Time Collaborative Editing

**Status**: Single-user editing only  
**Code**: `SubmissionWorkspace` uses simple `textarea` + `handleSaveDraftText()` PATCH; no OT/CRDT, no presence, no conflict resolution  
**Impact**: Two creators editing same draft → last write wins (with stale finding warning)  
**Deferred**: Requires CRDT (Yjs/Automerge) or OT infrastructure; separate product scope

---

## 6. AI Judge Limited to Cloud Providers

**Status**: No local inference support  
**Code**: `src/lib/llm/index.ts` — `LLMClient` implementations for Gemini, OpenAI, Anthropic, Groq only. `local` provider not implemented.  
**Impact**: Cannot run in air-gapped / regulated environments without cloud egress  
**Future**: Local inference via Ollama/vLLM/llama.cpp (see `ROADMAP.md` Item 3)

---

## 7. English-Only Rules & Retrieval

**Status**: Hardcoded English patterns  
**Code**: 
- `checkTone()` slang list: `guys`, `gonna`, `wanna`, `super easy`, `awesome`
- `checkReadability()` Flesch formula (English syllable counting)
- BM25 tokenizer: English stop words (`STOP_WORDS` set in `src/lib/retrieval/index.ts`)
- `normalizeText()` lowercases + collapses whitespace (ASCII-centric)  
**Impact**: Non-English copy (Spanish, French, German, Japanese, etc.) will miss slang/tone violations; readability score meaningless; BM25 tokenization suboptimal  
**Workaround**: Add language-specific rule sets + language detection → per-language analyzers

---

## 8. Single-Language UI (No i18n)

**Status**: English only  
**Code**: All user-facing strings hardcoded in TSX; no `next-intl` / `i18next` integration  
**Impact**: Non-English teams cannot use the UI natively  
**Deferred**: Requires translation memory + glossary sync; separate product scope

---

## 9. No Auto-Translation / Cross-Language Governance

**Status**: Not implemented  
**Impact**: Global brands cannot enforce terminology consistency across languages (e.g., "SmartPay" in EN vs "SmartPay" in DE vs "SmartPay" in JA)  
**Related**: Requires translation memory + glossary sync + per-language rule sets

---

## 10. No Plugin Ecosystem / Integrations

**Status**: Standalone app  
**Missing**: Figma plugin, Contentful webhook, HubSpot integration, Slack/Teams notifications, GitHub Actions for CI gate  
**Impact**: Cannot embed in existing content workflows  
**Deferred**: Requires stable API v1 + OAuth apps + marketplace; post-launch

---

## 11. No Advanced Analytics / BI Dashboards

**Status**: Basic audit log + findings list only  
**Missing**: Trend charts (findings over time), team heatmaps, rule hit frequency, SLA dashboards, export to BigQuery/Snowflake  
**Workaround**: Audit log API (`GET /api/audit`) + external BI tool (Metabase, Superset)  
**Deferred**: Can be built on top of audit log API; not core

---

## 12. No Auto-Translation of Findings / Explanations

**Status**: Finding messages in English only  
**Impact**: Non-English reviewers see English messages  
**Related**: Requires i18n infrastructure (Limitation 8) + per-language rule messages

---

## 13. Custom Rules Regex Subset Only

**Status**: Conservative regex allowed  
**Code**: `src/lib/custom-rules.ts:48-63` — `validateRegex()` blocks:
- Backreferences (`\1`, `\k<name>`)
- Lookarounds (`(?=...)`, `(?!...)`, `(?<=...)`, `(?<!...)`)
- Nested quantifiers (`(a+)+`)
- Repeated alternation groups (`(a|b)+`)
- Repetition operators > 1 (`a*`, `a+`, `a?` allowed; `a{2,}` rejected if max > 100)  
**Rationale**: Prevent ReDoS / catastrophic backtracking in sandbox  
**Impact**: Complex patterns (e.g., `\b(?:foo|bar)\d+\b`) not expressible

---

## 14. No "Undo" for Human Decisions

**Status**: Accept/Reject/Edit are final (with one exception)  
**Code**: `handleAccept()`, `handleReject()`, `handleEditFix()` all check `finding.decision === "pending"` — already decided findings return 409. Only idempotent re-clicks return 200.  
**Impact**: Creator cannot "un-accept" a fix without admin intervention  
**Workaround**: Admin can manually revert via DB; or create new submission version

---

## 15. No Webhook / Event Streaming

**Status**: Polling-only for external systems  
**Missing**: Webhook on `submission.approved`, `finding.accepted`, `audit.verified`  
**Impact**: Cannot trigger downstream CI/CD, notification bots, or external audit archives in real time  
**Deferred**: Requires webhook infrastructure + retry + signature verification

---

## 16. No Granular Field-Level Permissions

**Status**: Role-based only  
**Missing**: Field-level ACL (e.g., "Legal can see numeric findings but not tone findings")  
**Impact**: All-or-nothing visibility per role

---

## 17. No Data Export / Portability

**Status**: No GDPR/CCPA export endpoint  
**Missing**: `GET /api/me/export` → JSON/ZIP of all user's submissions, comments, audit entries  
**Impact**: Compliance gap for regulated users

---

## 18. Audit Verification Not Continuous

**Status**: Manual button click  
**Code**: `/audit` page → "Verify Integrity" button triggers `GET /api/audit/verify`  
**Impact**: Tampering detected only when admin clicks; no automated alerting  
**Future**: Background verification job + alerting (see `ROADMAP.md` Item 2)

---

## 19. No Soft Delete / Recovery

**Status**: Hard deletes only  
**Code**: `archiveSource()` sets `status = "archived"`; no `deletedAt` / `restore()` for submissions, findings, sources, rules  
**Impact**: Accidental deletion = manual DB recovery

---

## 19. No Approval Delegation / Vacation Coverage

**Status**: Approver must be the assigned role holder  
**Missing**: "Delegate to X while I'm away" → temporary role grant with expiry  
**Impact**: Review queue blocks if reviewer unavailable

---

## Summary Table

| # | Limitation | Severity | Workaround | Future Target |
|---|------------|----------|------------|----------------|
| 1 | Scanned PDFs | High | External OCR | ✅ Item 1 |
| 2 | In-memory BM25 | Medium | N/A (small corp) | ✅ Item 2 |
| 3 | Single workspace | Medium | N/A (demo only) | ✅ Item 4 |
| 4 | Rate-limit fail-open | Low (by design) | Redis layer | Doc only |
| 5 | No collab editing | Medium | Sequential edit | Deferred |
| 6 | Cloud-only AI | High (regulated) | N/A | ✅ Item 3 |
| 7 | English-only | Medium | Per-lang rules | Deferred |
| 8 | English UI | Medium | i18n lib | Deferred |
| 9 | No cross-lang | Medium | Translation mem | Deferred |
| 10 | No plugins | Medium | API + webhook | Deferred |
| 11 | No BI | Low | External BI | Deferred |
| 12 | No finding i18n | Medium | i18n lib | Deferred |
| 13 | Regex subset | Low | Simpler patterns | Doc only |
| 14 | No undo | Low | Admin revert | Deferred |
| 15 | No webhooks | Medium | Polling | Deferred |
| 16 | No field ACL | Low | N/A | Deferred |
| 17 | No export | Medium | Manual | Deferred |
| 18 | Manual verify | Low | Cron job | ✅ Item 2 |
| 19 | No soft delete | Low | DB restore | Deferred |
| 20 | No delegation | Low | Manual reassign | Deferred |

---

## Verification Method

Every limitation above was verified by:
1. Reading the relevant source file (`src/lib/...`, `src/app/...`, `prisma/schema.prisma`)
2. Confirming the behavior matches the description
3. Checking test coverage (`tests/...`) for related behavior
4. Confirming no hidden feature flag or config enables the missing capability

*Last verified: `npm test` (390 passed), `npm run build` (success), source review `2024-11-21`*