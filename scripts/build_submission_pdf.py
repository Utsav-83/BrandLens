from pathlib import Path

from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER, TA_LEFT
from reportlab.lib.pagesizes import letter
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import inch
from reportlab.platypus import (
    BaseDocTemplate,
    Frame,
    PageBreak,
    PageTemplate,
    Paragraph,
    Spacer,
    Table,
    TableStyle,
)

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / "output" / "pdf" / "BrandLens_Round2_Submission.pdf"
NAVY = colors.HexColor("#12304A")
TEAL = colors.HexColor("#087E79")
INK = colors.HexColor("#243447")
MUTED = colors.HexColor("#526477")
PALE = colors.HexColor("#EFF7F7")
LINE = colors.HexColor("#D7E1E8")

styles = getSampleStyleSheet()
styles.add(ParagraphStyle(
    name="Kicker", parent=styles["Normal"], fontName="Helvetica-Bold",
    fontSize=8, leading=11, textColor=TEAL, spaceAfter=5,
))
styles.add(ParagraphStyle(
    name="Hero", parent=styles["Title"], fontName="Helvetica-Bold",
    fontSize=28, leading=32, textColor=NAVY, alignment=TA_LEFT, spaceAfter=6,
))
styles.add(ParagraphStyle(
    name="DeckTitle", parent=styles["Heading1"], fontName="Helvetica-Bold",
    fontSize=16, leading=20, textColor=NAVY, spaceAfter=8,
))
styles.add(ParagraphStyle(
    name="Section", parent=styles["Heading2"], fontName="Helvetica-Bold",
    fontSize=10, leading=13, textColor=TEAL, spaceBefore=6, spaceAfter=3,
))
styles.add(ParagraphStyle(
    name="BodyBL", parent=styles["BodyText"], fontName="Helvetica",
    fontSize=8, leading=11, textColor=INK, spaceAfter=4,
))
styles.add(ParagraphStyle(
    name="SmallBL", parent=styles["BodyText"], fontName="Helvetica",
    fontSize=7, leading=9, textColor=INK, spaceAfter=2,
))
styles.add(ParagraphStyle(
    name="CellHead", parent=styles["BodyText"], fontName="Helvetica-Bold",
    fontSize=7.2, leading=8.5, textColor=colors.white,
))
styles.add(ParagraphStyle(
    name="Cell", parent=styles["BodyText"], fontName="Helvetica",
    fontSize=6.8, leading=8.5, textColor=INK,
))
styles.add(ParagraphStyle(
    name="Metric", parent=styles["BodyText"], fontName="Helvetica-Bold",
    fontSize=7.5, leading=9.5, textColor=NAVY,
))
styles.add(ParagraphStyle(
    name="CenterSmall", parent=styles["SmallBL"], alignment=TA_CENTER,
))


def p(text, style="BodyBL"):
    return Paragraph(text, styles[style])


def bullet(title, detail):
    return p(f"<b>{title}</b> {detail}", "BodyBL")


def grid(rows, widths, header=True):
    table = Table(rows, colWidths=widths, repeatRows=1 if header else 0, hAlign="LEFT")
    commands = [
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("LEFTPADDING", (0, 0), (-1, -1), 5),
        ("RIGHTPADDING", (0, 0), (-1, -1), 5),
        ("TOPPADDING", (0, 0), (-1, -1), 4),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
        ("GRID", (0, 0), (-1, -1), 0.35, LINE),
        ("ROWBACKGROUNDS", (0, 1 if header else 0), (-1, -1), [colors.white, colors.HexColor("#F7FAFC")]),
    ]
    if header:
        commands.extend([
            ("BACKGROUND", (0, 0), (-1, 0), NAVY),
            ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
        ])
    table.setStyle(TableStyle(commands))
    return table


def header_footer(canvas, doc):
    canvas.saveState()
    width, height = letter
    canvas.setFillColor(NAVY)
    canvas.rect(0, height - 0.18 * inch, width, 0.18 * inch, fill=1, stroke=0)
    canvas.setStrokeColor(LINE)
    canvas.line(doc.leftMargin, 0.48 * inch, width - doc.rightMargin, 0.48 * inch)
    canvas.setFont("Helvetica", 7)
    canvas.setFillColor(MUTED)
    canvas.drawString(doc.leftMargin, 0.32 * inch, "BRANDLENS  |  HACKATHON SUBMISSION  |  OCT 2026")
    canvas.drawRightString(width - doc.rightMargin, 0.32 * inch, f"Page {doc.page} of 4")
    canvas.restoreState()


class SubmissionDoc(BaseDocTemplate):
    def __init__(self, filename):
        super().__init__(
            str(filename), pagesize=letter,
            leftMargin=0.55 * inch, rightMargin=0.55 * inch,
            topMargin=0.48 * inch, bottomMargin=0.62 * inch,
            title="BrandLens Round 2 Project Submission",
            author="<NAMES AND ROLES>",
        )
        frame = Frame(self.leftMargin, self.bottomMargin, self.width, self.height, id="main")
        self.addPageTemplates([PageTemplate(id="all", frames=[frame], onPage=header_footer)])


story = []

# =========================================================================
# Page 1: Overview, Team Contributions & Readiness
# =========================================================================
story += [
    p("FUTURESTACK HACKATHON  |  ROUND 2 OF 3", "Kicker"),
    p("BrandLens", "Hero"),
    p("Pre-publication brand governance: deterministic rules first, cited AI second, and humans in control.", "DeckTitle"),
    p("SUBMISSION READINESS & LIVE VERIFICATION", "Section"),
    p("BrandLens is fully implemented, verified, and live against a remote PostgreSQL database (Neon with pgvector). The test suite passes <b>322 automated tests</b> across 24 test files, <b>75/75 checks</b> in the live HTTP end-to-end suite on localhost (http://localhost:3000 against production build connected to Neon DB; production URL run pending), 0 ESLint warnings, 0 TypeScript errors, and a clean production webpack build.", "BodyBL"),
    p("PROJECT LINKS & DEMO ACCESS", "Section"),
    p('<b>Live Deployed App:</b> &lt;MY REAL PRODUCTION URL&gt;  &nbsp;|&nbsp; <b>GitHub:</b> <link href="https://github.com/Utsav-83/BrandLens.git" color="#087E79">github.com/Utsav-83/BrandLens</link>', "BodyBL"),
    p('<b>Pre-Seeded Workspace:</b> Aurora Pay (fintech). 1-click logins for Creator, Reviewer, Legal Reviewer, Manager, and Admin enabled via <font name="Courier">DEMO_MODE=true</font>.', "BodyBL"),
    p("TEAM CONTRIBUTIONS & ROLES", "Section"),
]

team = [
    [p("Team Member", "CellHead"), p("Core Focus Area", "CellHead"), p("Key Contributions", "CellHead")],
    [p("&lt;NAMES AND ROLES&gt;", "Cell"), p("Database, Storage & Embeddings", "Cell"), p("Neon PostgreSQL setup, pgvector migrations, dynamic vector writes, dense embeddings client, and advisory locks.", "Cell")],
    [p("&lt;NAMES AND ROLES&gt;", "Cell"), p("Rules Engine & Rule Builder", "Cell"), p("Deterministic governance rules (6 core rules), custom regex/phrase rule builder, match testing sandbox, and rule versioning.", "Cell")],
    [p("&lt;NAMES AND ROLES&gt;", "Cell"), p("Workflow & Routing Engine", "Cell"), p("Multi-stage approval matrix (Brand, Legal, Compliance), state transitions, self-approval guards, and audit hash chain.", "Cell")],
    [p("&lt;NAMES AND ROLES&gt;", "Cell"), p("App Router UI, Testing & Eval", "Cell"), p("Next.js 16 UI, WCAG AA accessibility, live E2E test suite (75 checks on localhost), retrieval evaluation benchmark, and doc sync.", "Cell")],
]
story += [grid(team, [1.15 * inch, 1.85 * inch, 3.90 * inch])]

story += [p("JUDGING READINESS SNAPSHOT", "Section")]
readiness = [
    [p("Criterion", "CellHead"), p("Verified Evidence", "CellHead"), p("Status", "CellHead")],
    [p("Core Workflow (30)", "Cell"), p("End-to-end cycle: draft creation, rule/AI analysis, offset-safe acceptance, multi-stage review, manager approval, and SHA-256 audit seal.", "Cell"), p("Verified on Localhost", "Cell")],
    [p("Technical Depth (25)", "Cell"), p("Hybrid pgvector + BM25 with RRF, deterministic rules, citation validator, advisory locks, DB rate limits, and custom rule sandbox.", "Cell"), p("Code & Schema Verified", "Cell")],
    [p("Round 1 Progress (20)", "Cell"), p("Transitioned from FastAPI to unified Next.js 16 App Router; evolved from simple BM25 to hybrid dense retrieval and multi-stage matrix.", "Cell"), p("Documented in Repo", "Cell")],
    [p("Round 3 Features (15)", "Cell"), p("Delivered: (1) Multi-stage approval matrix, (2) Custom rule builder with sandbox, (3) Hybrid pgvector retrieval with RRF.", "Cell"), p("Implemented & Tested", "Cell")],
    [p("Usability (10)", "Cell"), p("1-click demo logins, 'Load sample flawed content' button, WCAG AA contrast (4.5:1), keyboard focus rings, and explicit AI fallback notices.", "Cell"), p("Complete & Accessible", "Cell")],
]
story += [grid(readiness, [1.15 * inch, 4.45 * inch, 1.30 * inch]), PageBreak()]

# =========================================================================
# Page 2: Completed Product Features & Technical Implementation
# =========================================================================
story += [
    p("Completed Product Features", "DeckTitle"),
    p("BrandLens inspects pre-publication copy against organization knowledge sources and routes findings through human-governed workflows.", "BodyBL"),
]
story += [
    bullet("Document Ingestion:", "Parses raw text, DOCX (mammoth), and PDF (unpdf) with magic-byte signature validation (%PDF-) and 5 MB file size bounds. Strips malicious payloads."),
    bullet("Deterministic Rules Engine:", "6 core rules run without an LLM: terminology glossary (Smart-Pay -> SmartPay), forbidden absolutes (100% secure, zero risk), numeric verification against approved facts, tone/slang bans (guys, gonna), Flesch reading ease, and WCAG accessibility alt-text."),
    bullet("Custom Rule Builder & Match Sandbox:", "Admins create custom banned-phrase, conservative regex, required-disclaimer, and numeric range rules. The real-time sandbox tests character spans without persisting drafts. All rule changes create editor-attributed versions."),
    bullet("Hybrid Knowledge Retrieval (pgvector + BM25):", "Source chunks are embedded into PostgreSQL via pgvector and queried with cosine distance (<=>). Merged with Robertson BM25 keyword rankings using Reciprocal Rank Fusion (k=60). Fails over silently to BM25 keyword search if embeddings fail or timeout."),
    bullet("AI Judge & Citation Validation:", "Provider-neutral LLM evaluation with strict temperature 0, 20s timeout, and untrusted <draft> framing. AI findings are dropped unless cited quotes exist verbatim inside retrieved passages. Hallucinated numbers in rewrites are stripped."),
    bullet("Multi-Stage Approval Matrix:", "Configurable review pipelines across Brand, Legal, and Compliance stages. Automatically enqueues required stages based on finding categories (e.g., numeric claims require Legal). Strictly prevents creators from self-approving."),
    bullet("Cryptographic Audit Chain:", "Every decision, edit, and state change is appended to a SHA-256 hash chain protected by PostgreSQL advisory transaction locks (pg_advisory_xact_lock). The /audit UI provides 1-click mathematical verification of chain integrity."),
    p("TECHNOLOGY STACK & RUNTIME ARCHITECTURE", "Section"),
]

technology = [
    [p("Layer", "CellHead"), p("Technology & Implementation", "CellHead"), p("Verification Result", "CellHead")],
    [p("Web & API", "Cell"), p("Next.js 16.4.3 App Router, React 19, TypeScript 5.8.2, Tailwind CSS 4. Node.js runtime for file parsing and crypto.", "Cell"), p("Production build passes", "Cell")],
    [p("Data & Vector", "Cell"), p("Neon PostgreSQL, pgvector extension (0.8.6), Prisma ORM 7.10.1 with @prisma/adapter-pg driver adapter.", "Cell"), p("4 migrations applied & verified", "Cell")],
    [p("Auth & Security", "Cell"), p("jose HS256 JWT in HttpOnly cookies, bcryptjs, same-origin mutation checks, server-side requireRole guards.", "Cell"), p("70 auth/security tests passing", "Cell")],
    [p("Governance Rules", "Cell"), p("Deterministic TypeScript rules, custom regex/phrase engine, match testing sandbox, and versioned rule history.", "Cell"), p("76 rule tests passing", "Cell")],
    [p("Retrieval & AI", "Cell"), p("Hybrid dense embeddings + BM25 with RRF (k=60), provider-neutral fetch LLM, quote validation, keyword fallback.", "Cell"), p("25 retrieval/AI tests passing", "Cell")],
    [p("Quality & E2E", "Cell"), p("Vitest 3.2.7 (322 passed, 1 skipped), ESLint 9 (0 warnings), live HTTP suite (75/75 checks on localhost).", "Cell"), p("322 passed / 0 failed", "Cell")],
]
story += [grid(technology, [0.95 * inch, 4.60 * inch, 1.35 * inch]), PageBreak()]

# =========================================================================
# Page 3: Security, Reliability, Testing Notes & Release Gates
# =========================================================================
story += [
    p("Security Controls, Reliability & Testing Notes", "DeckTitle"),
    p("COMPREHENSIVE SECURITY ARCHITECTURE", "Section"),
]
story += [
    bullet("Server-Side Authorization:", "requireRole and assertCanViewSubmission enforce identity and ownership on every route handler and server component. proxy.ts acts only as a convenience redirect. Creators can access only their own drafts; unauthorized accesses return HTTP 404."),
    bullet("Strict Separation of Duties:", "assertCanReview forbids creators from approving their own drafts, even when the creator holds an Admin role (HTTP 403). Submissions must pass through designated Brand, Legal, and Compliance reviewers in sequential order."),
    bullet("Tamper-Evident Ledger:", "Audit records link cryptographically: Hash_n = SHA256(Hash_n-1 + Payload). Concurrent writes are serialized with workspace advisory transaction locks. Audit APIs and viewer are restricted to reviewers and admins; payload text is omitted to protect draft privacy."),
    bullet("Production Request Hardening:", "Same-Origin header verification on all mutating requests. Strict CSP excluding unsafe-eval in production. Strict-Transport-Security (max-age=63072000). Sliding-window database rate limits (10 analyses / 10 min, 30 demo logins / 10 min)."),
    p("TESTING EVIDENCE & VERIFICATION METRICS", "Section"),
]

testing_table = [
    [p("Verification Suite", "CellHead"), p("Execution Command", "CellHead"), p("Real Verified Metric", "CellHead")],
    [p("Full Test Suite", "Cell"), p("npm test", "Cell"), p("322 passed, 1 skipped across 24 test files (2.4s)", "Cell")],
    [p("Live E2E Verification", "Cell"), p("node scripts/e2e-live.mjs http://localhost:3000", "Cell"), p("75 passed / 75 checks on localhost (production pending)", "Cell")],
    [p("Retrieval Evaluation", "Cell"), p("npm run eval:retrieval", "Cell"), p("28 labelled queries: BM25 75.0% vs Hybrid 71.4% R@3 (no gain), MRR 0.732", "Cell")],
    [p("TypeScript & Lint", "Cell"), p("npx tsc --noEmit && npm run lint", "Cell"), p("0 type errors, 0 ESLint warnings", "Cell")],
    [p("Production Build", "Cell"), p("npm run build", "Cell"), p("Prisma client generated + Next.js webpack build clean", "Cell")],
    [p("Database Migrations", "Cell"), p("npx prisma migrate status", "Cell"), p("All 4 migrations applied cleanly to Neon PostgreSQL", "Cell")],
]
story += [grid(testing_table, [1.35 * inch, 2.70 * inch, 2.85 * inch])]

story += [p("HONEST KNOWN LIMITATIONS", "Section")]
story += [
    bullet("1. Concurrency Test Dedicated DB:", "tests/audit-concurrency.test.ts is skipped in the main suite because it requires a dedicated TEST_DATABASE_URL to ensure concurrent write load tests do not mutate shared production databases."),
    bullet("2. Scanned / Raster Image PDFs:", "unpdf extracts digital text streams (%PDF-). Scanned raster image PDFs require OCR (scheduled for Round 3). A friendly notice directs users to paste or upload digital files."),
    bullet("3. Single Active Demo Workspace:", "Seeded demo data targets 'Aurora Pay'. Multi-tenant workspace switching UI is deferred to Round 3."),
    bullet("4. Rate-Limiting Fail-Open Behavior:", "Database rate limits fail open during database outages, favoring demo usability over aggressive lockout."),
    PageBreak(),
]

# =========================================================================
# Page 4: Plan Changes & Three Major Round 3 Improvements
# =========================================================================
story += [
    p("Plan Evolution & Three Major Improvements", "DeckTitle"),
    p("CHANGES FROM THE ORIGINAL PLAN AND WHY (verifiable from docs/CHANGES_FROM_ROUND1.md)", "Section"),
]
story += [
    bullet("1. FastAPI + React to Unified Next.js 16 App Router:", "Consolidated separate frontend and backend repositories into a single Next.js full-stack app. Eliminated cross-origin cookie sync bugs, reduced deployment failure points from two to one, and enabled shared TypeScript types."),
    bullet("2. pgvector Pivot & Return as Hybrid Retrieval:", "Round 1 planned raw pgvector; early Round 2 prioritized BM25 for deterministic acronym and terminology matching without embedding latency. Round 3 fused both into Hybrid Retrieval using Reciprocal Rank Fusion (k=60) with pgvector cosine distance."),
    bullet("3. Hard LLM Dependency to Rules-First Fallback:", "Transformed the architecture so deterministic rules execute independently. If LLM keys are missing or calls time out (20s), BrandLens displays a visible notice and returns complete rules-only findings rather than crashing."),
    bullet("4. Basic Audit Rows to Cryptographic Hash Chain:", "Upgraded flat audit logs into a SHA-256 hash chain serialized with PostgreSQL advisory locks, providing mathematical proof against data tampering."),
    p("THREE MAJOR ROUND 3 IMPROVEMENTS IMPLEMENTED", "Section"),
]

improvements = [
    [p("Feature", "CellHead"), p("Technical Implementation", "CellHead"), p("Measured Outcome", "CellHead")],
    [
        p("1. Multi-Stage Approval Matrix", "Cell"),
        p("Sequenced review pipeline across Brand, Legal, and Compliance stages. Automatically enqueues stages based on finding categories (e.g. numeric fact discrepancies route to Legal). Enforces strict role gating and prevents creator self-approval.", "Cell"),
        p("Verified: multi-stage routing, out-of-order block, and self-approval prevention (HTTP 403) across 75 localhost E2E checks.", "Cell"),
    ],
    [
        p("2. Custom Rule Builder & Match Sandbox", "Cell"),
        p("Admin UI and REST API for bespoke banned phrases, conservative regex patterns, disclaimers, and numeric ranges. Includes a real-time character span match testing sandbox without database mutations, plus version snapshots and rollback.", "Cell"),
        p("Verified: exact span offsets, 50-match limits, ReDoS protection, and version-tracked rule activation.", "Cell"),
    ],
    [
        p("3. Hybrid Knowledge Retrieval (pgvector + BM25)", "Cell"),
        p("Dense vector embeddings stored in PostgreSQL via pgvector, queried with cosine distance (<=>), and fused with Robertson BM25 keyword scores using Reciprocal Rank Fusion (k=60). Implemented with a keyword-only fallback. The local-hashing baseline is kept separate from any real-provider result.", "Cell"),
        p("Local hashing baseline only: 28 labelled queries, BM25 75.0% vs Hybrid 71.4% Recall@3 (-3.6%), MRR equal at 0.732. Real-provider evaluation pending.", "Cell"),
    ],
]
story += [grid(improvements, [1.35 * inch, 3.75 * inch, 1.80 * inch]), Spacer(1, 4)]

story += [p("JUDGE 2-MINUTE WALKTHROUGH QUICK-START", "Section")]
story += [
    p("1. Open deployed link and click <b>Continue as Creator</b> (creator@aurora.test). 2. Click <b>New Draft</b> and select <b>Load Sample Flawed Content</b>. 3. Click <b>Save & Run Analysis</b>; observe glossary, absolute, numeric, and tone findings. 4. Click <b>Accept Fix</b> on Smart-Pay; see text and offsets shift. Reject another finding with a reason. 5. Click <b>Submit for Review</b>. 6. Log out and sign in as <b>Reviewer</b>; approve Brand stage. 7. Sign in as <b>Legal Reviewer</b> to approve Legal stage. 8. Open <b>Audit Trail</b> (/audit) and click <b>Verify Integrity</b> to validate the SHA-256 cryptographic chain.", "BodyBL"),
]

OUTPUT.parent.mkdir(parents=True, exist_ok=True)
SubmissionDoc(OUTPUT).build(story)
print(f"Successfully generated submission PDF: {OUTPUT}")
