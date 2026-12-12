# BrandLens — 3-Minute Live Demo Script

> **Target**: 3 minutes (180 seconds)  
> **Persona**: Senior Brand Manager at a fintech company  
> **Environment**: Local `http://localhost:3000` (Neon DB seeded, `LLM_PROVIDER=none`)  

---

## 0:00–0:15  — The Problem (15s)

**Click**: Open `http://localhost:3000`  
**Say**:  
> "Marketing teams ship copy fast — social posts, emails, decks. But every piece risks a compliance failure: a banned superlative, a wrong fee number, a tone violation. Manual legal review is slow; generic AI tools hallucinate sources and invent claims. **BrandLens solves this: deterministic rules first, AI only for nuance, humans always in control, and every decision sealed in a tamper-evident audit trail.**"

---

## 0:15–0:35  — 1-Click Login & Zero-Setup Demo (20s)

**Click**: "Continue as Creator" (large teal button)  
**Say**:  
> "No signup, no email verify. One click logs you in as `creator@aurora.test`. Behind the scenes, the `Aurora Pay` fintech workspace is pre-seeded with 4 personas, a brand voice guide, 10+ glossary terms, approved facts (including one *expired* fact to show outdated-claim detection), and a claims register. Zero manual setup."

---

## 0:35–0:55  — Load Flawed Sample & See Rules Hit (20s)

**Click**: "New Draft" (top nav) → "Load Sample Flawed Content"  
**Say**:  
> "This sample contains every violation type we catch:  
> - Glossary: `Smart-Pay` → should be `SmartPay`  
> - Banned slang: `guys`  
> - Forbidden absolutes: `#1`, `fastest`, `100% secure`  
> - Numeric mismatch: `0.5%` (approved is `1.8%`), `5 minutes` (approved is `2 business days`)  
> - Tone: `!!!` consecutive exclamations"

**Click**: "Save & Run Analysis"  
**Say**:  
> "Analysis runs in ~4 seconds. **Rules-only mode** (`LLM_PROVIDER=none`) — no external API, deterministic, zero latency. See the amber banner: *AI review unavailable, rules-only results*."

**Observe**: 12 findings appear inline, color-coded by severity (red=high, amber=medium, blue=low). Hover shows source quote, suggested fix, category.

---

## 1:15–1:45  — Human-in-Control: Accept, Edit, Reject (30s)

**Click**: "Accept Fix" on the `Smart-Pay` → `SmartPay` finding  
**Say**:  
> "One click applies the fix. Notice the draft text updates *in real time* and all downstream finding offsets shift cleanly — no manual re-sync."

**Click**: "Reject" on the `guys` finding → enter "Approved in informal channel per brand exception" → Confirm  
**Say**:  
> "Creators can reject with a mandatory reason. The finding stays `rejected` with the reason logged. Audit trail captures *who, when, why*."

**Click**: "Submit for Review"  
**Say**:  
> "Submission blocked while high-severity findings are pending. After rejecting the high-severity `guys` finding, the gate opens. Status moves to `in_review` and approval stages are created: Brand → Legal → Compliance."

---

## 2:00–2:30  — Reviewer Workflow & Approval Gate (30s)

**Click**: Logout → "Continue as Reviewer"  
**Say**:  
> "Reviewer sees only submissions in `in_review` where their stage is next. The approval stepper shows Brand → Legal → Compliance. High-severity findings *gate* the Approve button — it's disabled until resolved."

**Click**: "Approve Publication" → enter "Approved by brand team"  
**Say**:  
> "Approval is instant. The draft is sealed: `approvedText` written, `approvedAt` timestamped, `approvedBy` recorded. No further edits allowed."

---

## 2:30–3:00  — Cryptographic Audit Verification (30s)

**Click**: Logout → "Continue as Admin" → navigate to `/audit`  
**Say**:  
> "Every event — create, analyse, accept, reject, submit, approve — is appended to a SHA-256 hash chain. Each entry carries the previous hash. A Postgres advisory lock (`pg_advisory_xact_lock`) prevents race conditions during concurrent writes."

**Click**: "Verify Integrity" button  
**Say**:  
> "Instant verification walks the chain from genesis. Green badge = **tamper-evident guarantee**. If any entry were tampered, the broken link ID is shown instantly. This is enterprise-grade immutability, not just an event log."

---

## Closing (5s)

**Say**:  
> "BrandLens: Rules first. AI second. Humans in control. Sealed with cryptographic integrity. Questions?"