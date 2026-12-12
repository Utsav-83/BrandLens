import { db } from "./db";
import { hashPassword } from "./auth";
import { chunkSourceContent } from "./retrieval/chunk";
import { Role, SourceType, SourceStatus, SubmissionStatus, FindingOrigin, FindingSeverity, FindingDecision, Channel, AiStatus } from "@/generated/prisma";
import crypto from "crypto";

export const DEMO_PASSWORD = "AuroraDemo2026!";

export const DEMO_USERS = [
  {
    email: "creator@aurora.test",
    name: "Cora Creator",
    role: "creator" as Role,
  },
  {
    email: "manager@aurora.test",
    name: "Marcus Manager",
    role: "manager" as Role,
  },
  {
    email: "reviewer@aurora.test",
    name: "Rachel Brand Reviewer",
    role: "reviewer" as Role,
  },
  {
    email: "legal_reviewer@aurora.test",
    name: "Leah Legal Reviewer",
    role: "legal_reviewer" as Role,
  },
  {
    email: "admin@aurora.test",
    name: "Alex Admin",
    role: "admin" as Role,
  },
];

export const BRAND_VOICE_GUIDE = `1.1 Tone and Voice Philosophy
Aurora Pay communicates with a friendly, professional, and reassuring tone. Our audience includes business owners, finance heads, and everyday consumers. We speak clearly and transparently without condescension or excessive informality.

1.2 Prohibited Slang and Conversational Fillers
Avoid overly casual colloquialisms and informal address. Words like "guys", "hey guys", "gonna", "wanna", "super easy", and "awesome" are strictly prohibited in official customer communications, marketing copy, and product releases. Address our customers as "merchants", "partners", "customers", or by name.

2.1 Exclamation Marks and Emotional Restraint
Maintain emotional restraint in written copy. Do not use more than one exclamation mark per 100 words. Never use consecutive exclamation marks (such as "!!" or "!!!"). Allow our clarity and product reliability to convey enthusiasm rather than forced punctuation.

3.1 Absolute Claims and Guarantee Restrictions
Fintech regulations and brand ethics strictly forbid unverified absolute statements. Never use terms such as "100% secure", "guaranteed", "never fails", "zero risk", "best payment app", "#1 payment solution", or "number one". All security assertions must describe the exact protocols utilized rather than promising invulnerability.

4.1 Sourcing and Verification of Numbers
Every number, percentage, fee, turnaround timeframe, or statistical assertion published in external communications must cite an approved, currently valid source from our Approved Facts register. Unapproved figures or estimates are strictly banned.

5.1 Inclusive Language and Global Standards
Use gender-neutral, globally inclusive language. Avoid idioms, regional jargon, or sports metaphors that fail to translate cleanly across our multilingual merchant base. Ensure communications welcome enterprises of all scales equally.

6.1 Visual and Digital Accessibility Standards
Digital accessibility is non-negotiable across all channels. All user interface elements and text overlays must adhere to WCAG AA guidelines with a minimum color contrast ratio of 4.5:1 against their background. All published images must include descriptive alt text. Avoid non-descriptive hyperlink text such as "click here" or "read more".`;

export const GLOSSARY_TERMS = `AVOID: Smart-Pay | Smart Pay | smartpay -> USE: SmartPay
AVOID: cash out | withdraw funds -> USE: transfer to bank
AVOID: e-wallet | cyber wallet -> USE: digital wallet
AVOID: fast money | quick cash -> USE: instant settlement
AVOID: chargeback free | zero chargebacks -> USE: dispute resolution assistance
AVOID: swipe card | card swipe -> USE: tap to pay or card payment
AVOID: customer rep | helpdesk guy -> USE: customer support specialist
AVOID: signup fee | joining charge -> USE: onboarding fee
AVOID: merchant portal | vendor console -> USE: Aurora Dashboard
AVOID: crypto payout | bitcoin rail -> USE: fiat settlement
AVOID: recurring charge | auto debit -> USE: recurring subscription billing
AVOID: app crash | glitch -> USE: temporary system disruption`;

export const APPROVED_FACTS = `SmartPay payments settle within 2 business days.
Data is encrypted in transit with TLS 1.2+ and at rest with AES-256.
Support is available 9am-6pm IST, Monday to Saturday.
Transaction fee is 1.8% per successful card payment.
Aurora Pay is licensed as a Payment Aggregator by the Reserve Bank of India.
Over 50,000 retail merchants use Aurora Pay across 140 cities.
International card transactions incur a processing fee of 2.9% plus currency conversion.
Automated merchant payout batches execute three times daily at 10:00 AM, 2:00 PM, and 6:00 PM IST.`;

export const EXPIRED_FACTS = `Promotional introductory transaction fee of 0.5% applies to all new merchants onboarding in Q1 2025.
Legacy SMS-only payment notification system is supported for accounts opened before June 2024.`;

export const CLAIMS_REGISTER = `1. Superlative Claims Status:
'Fastest' is NOT approved: no independent benchmark exists.
'100% secure' is NOT approved: absolute security guarantees violate regulatory compliance standards.
'#1' or 'Number one' is NOT approved: unverified superlative without accredited third-party market ranking.
'Best payment gateway' is NOT approved: subjective claim banned by advertising standards.
'Guaranteed zero failure rate' is NOT approved: banking rail dependencies prevent zero failure claims.
'Lowest fees in the market' is NOT approved: comparative pricing requires dated verified competitor audits.
'Zero risk' is NOT approved: financial processing inherently involves liquidity and chargeback considerations.

2. Approved Comparative and Quantitative Statements:
'Instant settlement' is approved ONLY when referencing the opt-in Aurora Instant Payout add-on feature.
'99.9% platform availability' is approved based on audited 2025 cloud infrastructure uptime metrics.
'Multi-bank redundancy' is approved referencing our active connections to 5 scheduled commercial partner banks.`;

/**
 * Idempotent seed function. Uses a PostgreSQL transaction advisory lock
 * to avoid double-seeding when multiple serverless instances trigger first-visit initialization.
 */
export async function ensureSeeded(): Promise<{ seeded: boolean; workspaceId: string }> {
  const passwordHash = await hashPassword(DEMO_PASSWORD);

  // Check if already seeded without holding lock
  const existingWorkspace = await db.workspace.findFirst({
    where: { name: "Aurora Pay" },
    include: { users: true, approvalStages: true, approvalRules: true },
  });

  if (existingWorkspace && existingWorkspace.users.some((user) => user.email === "legal_reviewer@aurora.test") && existingWorkspace.approvalStages.length === 3 && existingWorkspace.approvalRules.length >= 10) {
    return { seeded: false, workspaceId: existingWorkspace.id };
  }

  // Use interactive transaction with Postgres advisory lock
  return db.$transaction(async (tx) => {
    // Acquire session-safe advisory xact lock for seeding
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('seed_aurora_pay'))`;

    // Re-check inside locked transaction
    let workspace = await tx.workspace.findFirst({
      where: { name: "Aurora Pay" },
    });

    if (!workspace) {
      workspace = await tx.workspace.create({
        data: {
          name: "Aurora Pay",
        },
      });
    }

    const workspaceId = workspace.id;

    const stageDefinitions = [
      { name: "Brand", order: 1, requiredReviewerRole: "reviewer" as Role },
      { name: "Legal", order: 2, requiredReviewerRole: "legal_reviewer" as Role },
      { name: "Compliance", order: 3, requiredReviewerRole: "manager" as Role },
    ];
    const stageRecords = new Map<string, { id: string }>();
    for (const stage of stageDefinitions) {
      const record = await tx.approvalStage.upsert({
        where: { workspaceId_name: { workspaceId, name: stage.name } },
        update: { order: stage.order, requiredReviewerRole: stage.requiredReviewerRole },
        create: { workspaceId, ...stage },
      });
      stageRecords.set(stage.name, record);
    }
    const ruleDefinitions = [
      { category: "unsupported_claim", minimumSeverity: "low" as const, stage: "Legal" },
      { category: "outdated_fact", minimumSeverity: "low" as const, stage: "Legal" },
      { category: "inconsistent_fact", minimumSeverity: "low" as const, stage: "Legal" },
      { category: "claim", minimumSeverity: "low" as const, stage: "Legal" },
      { category: "numeric", minimumSeverity: "low" as const, stage: "Legal" },
      { category: "absolute", minimumSeverity: "low" as const, stage: "Legal" },
      { category: "tone", minimumSeverity: "low" as const, stage: "Brand" },
      { category: "brand_voice", minimumSeverity: "low" as const, stage: "Brand" },
      { category: "terminology", minimumSeverity: "low" as const, stage: "Brand" },
      { category: "glossary", minimumSeverity: "low" as const, stage: "Brand" },
      { category: "*", minimumSeverity: "high" as const, stage: "Compliance" },
    ];
    for (const rule of ruleDefinitions) {
      const stage = stageRecords.get(rule.stage)!;
      await tx.approvalRule.upsert({
        where: { workspaceId_category_minimumSeverity_stageId: { workspaceId, category: rule.category, minimumSeverity: rule.minimumSeverity, stageId: stage.id } },
        update: {},
        create: { workspaceId, category: rule.category, minimumSeverity: rule.minimumSeverity, stageId: stage.id },
      });
    }

    // Seed Users
    const userRecords: Record<string, { id: string; email: string; name: string; role: Role }> = {};
    for (const demoUser of DEMO_USERS) {
      let user = await tx.user.findUnique({
        where: { email: demoUser.email },
      });

      if (!user) {
        user = await tx.user.create({
          data: {
            workspaceId,
            email: demoUser.email,
            name: demoUser.name,
            role: demoUser.role,
            passwordHash,
          },
        });
      }
      userRecords[demoUser.role] = user;
    }

    const adminUser = userRecords["admin"];

    // Helper to seed a source with its version and chunks
    async function seedSource(
      type: SourceType,
      title: string,
      owner: string,
      content: string,
      expiresAt: Date | null = null,
      status: SourceStatus = "active"
    ) {
      const source = await tx.source.findFirst({
        where: {
          workspaceId,
          title,
        },
      });

      if (!source) {
        const createdSource = await tx.source.create({
          data: {
            workspaceId,
            type,
            title,
            owner,
            version: 1,
            status,
            expiresAt,
            content,
          },
        });

        // Create SourceVersion
        await tx.sourceVersion.create({
          data: {
            sourceId: createdSource.id,
            version: 1,
            content,
            createdById: adminUser.id,
          },
        });

        // Create Chunks
        const chunks = chunkSourceContent(type, content);
        if (chunks.length > 0) {
          await tx.chunk.createMany({
            data: chunks.map((c) => ({
              sourceId: createdSource.id,
              sourceVersion: 1,
              text: c.text,
              position: c.position,
            })),
          });
        }
      }
    }

    // 1. Brand Voice Guide
    await seedSource(
      "guide",
      "Aurora Brand Voice & Writing Guidelines",
      "Brand & Communications Team",
      BRAND_VOICE_GUIDE
    );

    // 2. Glossary
    await seedSource(
      "glossary",
      "Aurora Terminology & Product Glossary",
      "Product Strategy",
      GLOSSARY_TERMS
    );

    // 3. Approved Facts (Current)
    await seedSource(
      "fact",
      "Approved Operational & Financial Facts (2026)",
      "Compliance & Finance",
      APPROVED_FACTS,
      new Date("2026-12-31T23:59:59Z")
    );

    // 4. Outdated / Expired Fact Source (Explicitly expired in 2025)
    await seedSource(
      "fact",
      "Legacy Promotional Pricing & Deprecated Features (Expired)",
      "Marketing",
      EXPIRED_FACTS,
      new Date("2025-06-30T23:59:59Z")
    );

    // 5. Claims Register
    await seedSource(
      "claims",
      "Claims & Superlatives Governance Register",
      "Legal & Regulatory Affairs",
      CLAIMS_REGISTER
    );

    return { seeded: true, workspaceId };
  }, { maxWait: 10_000, timeout: 60_000 });
}

/**
 * Generate a hash for audit log chain
 */
function computeAuditHash(prevHash: string | null, payload: Record<string, unknown>): string {
  const data = `${prevHash || ""}${JSON.stringify(payload)}${Date.now()}`;
  return crypto.createHash("sha256").update(data).digest("hex");
}

/**
 * Seed 30-day historical data: submissions, findings, decisions, audit logs
 * Maintains valid audit hash chain
 */
export async function seedHistory(): Promise<void> {
  const workspace = await db.workspace.findFirst({
    where: { name: "Aurora Pay" },
    include: { users: true },
  });

  if (!workspace) {
    throw new Error("Workspace 'Aurora Pay' not found. Run base seed first.");
  }

  const workspaceId = workspace.id;
  const users = workspace.users;
  const creators = users.filter((u) => u.role === "creator");
  const reviewers = users.filter((u) => ["reviewer", "legal_reviewer", "manager", "admin"].includes(u.role));

  if (creators.length === 0) {
    throw new Error("No creator users found");
  }

  // Sample submission texts with various issues
  const sampleSubmissions = [
    {
      title: "Q4 Merchant Onboarding Campaign",
      channel: "email" as Channel,
      text: "Hey guys, welcome to our amazing Smart-Pay platform! You're gonna love the fastest payment processing with 100% secure guaranteed transactions. Fees are just 0.5% and we settle in 5 minutes!!!",
      status: "approved" as SubmissionStatus,
      findings: [
        { category: "tone", severity: "high" as FindingSeverity, origin: "rule" as FindingOrigin, snippet: "guys", message: "Slang term 'guys' not allowed" },
        { category: "terminology", severity: "high" as FindingSeverity, origin: "rule" as FindingOrigin, snippet: "Smart-Pay", message: "Use 'SmartPay' instead" },
        { category: "unsupported_claim", severity: "high" as FindingSeverity, origin: "rule" as FindingOrigin, snippet: "fastest", message: "Unverified superlative" },
        { category: "unsupported_claim", severity: "high" as FindingSeverity, origin: "rule" as FindingOrigin, snippet: "100% secure", message: "Absolute security claim not allowed" },
        { category: "outdated_fact", severity: "high" as FindingSeverity, origin: "rule" as FindingOrigin, snippet: "0.5%", message: "Expired promotional fee" },
        { category: "unsupported_claim", severity: "medium" as FindingSeverity, origin: "rule" as FindingOrigin, snippet: "5 minutes", message: "Unsupported settlement time" },
        { category: "tone", severity: "high" as FindingSeverity, origin: "rule" as FindingOrigin, snippet: "!!!", message: "Consecutive exclamation marks" },
      ],
    },
    {
      title: "Security Update Announcement",
      channel: "web" as Channel,
      text: "Our system uses TLS 1.2+ and AES-256 encryption. Data is encrypted in transit and at rest. Support hours are 9am-6pm IST Monday to Saturday.",
      status: "approved" as SubmissionStatus,
      findings: [],
    },
    {
      title: "New Feature: Instant Settlement",
      channel: "social" as Channel,
      text: "Introducing instant settlement for all merchants! Zero risk, zero chargebacks, and 1.5% fee. This is the #1 payment solution.",
      status: "changes_requested" as SubmissionStatus,
      findings: [
        { category: "unsupported_claim", severity: "high" as FindingSeverity, origin: "rule" as FindingOrigin, snippet: "instant settlement", message: "Only approved for Aurora Instant Payout add-on" },
        { category: "unsupported_claim", severity: "high" as FindingSeverity, origin: "rule" as FindingOrigin, snippet: "zero risk", message: "Absolute guarantee not allowed" },
        { category: "unsupported_claim", severity: "high" as FindingSeverity, origin: "rule" as FindingOrigin, snippet: "zero chargebacks", message: "Unverified claim" },
        { category: "unsupported_claim", severity: "medium" as FindingSeverity, origin: "rule" as FindingOrigin, snippet: "1.5%", message: "Unapproved fee percentage" },
        { category: "unsupported_claim", severity: "high" as FindingSeverity, origin: "rule" as FindingOrigin, snippet: "#1", message: "Unverified superlative" },
      ],
    },
    {
      title: "Merchant Dashboard Improvements",
      channel: "web" as Channel,
      text: "The Aurora Dashboard now offers better analytics. Transfer to bank is faster. SmartPay merchants can view real-time transactions.",
      status: "in_review" as SubmissionStatus,
      findings: [
        { category: "terminology", severity: "low" as FindingSeverity, origin: "rule" as FindingOrigin, snippet: "Transfer to bank", message: "Preferred term" },
      ],
    },
    {
      title: "International Fee Update",
      channel: "email" as Channel,
      text: "International card transactions now incur 2.9% plus currency conversion. This applies to all cross-border payments.",
      status: "approved" as SubmissionStatus,
      findings: [],
    },
    {
      title: "Compliance Notice: RBI License",
      channel: "print" as Channel,
      text: "Aurora Pay is licensed as a Payment Aggregator by the Reserve Bank of India. We serve over 50,000 retail merchants across 140 cities.",
      status: "approved" as SubmissionStatus,
      findings: [],
    },
    {
      title: "Payout Schedule Changes",
      channel: "web" as Channel,
      text: "Automated merchant payout batches now execute three times daily at 10:00 AM, 2:00 PM, and 6:00 PM IST. Funds settle within 2 business days.",
      status: "approved" as SubmissionStatus,
      findings: [],
    },
    {
      title: "Security Best Practices",
      channel: "deck" as Channel,
      text: "Never share your credentials. Our platform is 100% secure with guaranteed zero downtime. Use Smart-Pay for all transactions.",
      status: "analysed" as SubmissionStatus,
      findings: [
        { category: "unsupported_claim", severity: "high" as FindingSeverity, origin: "rule" as FindingOrigin, snippet: "100% secure", message: "Absolute security claim not allowed" },
        { category: "unsupported_claim", severity: "high" as FindingSeverity, origin: "rule" as FindingOrigin, snippet: "guaranteed zero downtime", message: "Absolute guarantee not allowed" },
        { category: "terminology", severity: "high" as FindingSeverity, origin: "rule" as FindingOrigin, snippet: "Smart-Pay", message: "Use 'SmartPay' instead" },
      ],
    },
  ];

  // Generate submissions over the last 30 days
  const now = new Date();
  const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

  let prevAuditHash: string | null = null;

  // Get the latest audit log to continue the hash chain
  const latestAudit = await db.auditLog.findFirst({
    where: { workspaceId },
    orderBy: { createdAt: "desc" },
  });
  if (latestAudit) {
    prevAuditHash = latestAudit.hash;
  }

  // Create a batch of submissions spread across 30 days
  const submissionsToCreate = [];
  const findingsToCreate: any[] = [];
  const auditLogsToCreate: any[] = [];

  // Create ~50 submissions over 30 days
  for (let i = 0; i < 50; i++) {
    const template = sampleSubmissions[i % sampleSubmissions.length];
    const creator = creators[i % creators.length];
    const reviewer = reviewers[i % reviewers.length];

    // Random date within last 30 days
    const daysOffset = Math.floor(Math.random() * 30);
    const hoursOffset = Math.floor(Math.random() * 24);
    const createdAt = new Date(thirtyDaysAgo.getTime() + daysOffset * 24 * 60 * 60 * 1000 + hoursOffset * 60 * 60 * 1000);

    // Determine status progression
    const status = template.status;
    let approvedAt: Date | null = null;
    let approvedById: string | null = null;

    if (status === "approved") {
      approvedAt = new Date(createdAt.getTime() + Math.random() * 5 * 24 * 60 * 60 * 1000);
      approvedById = reviewer.id;
    }

    const submissionId = crypto.randomUUID();

    submissionsToCreate.push({
      id: submissionId,
      workspaceId,
      creatorId: creator.id,
      title: template.title,
      channel: template.channel,
      originalText: template.text,
      currentText: template.text,
      status,
      aiStatus: Math.random() > 0.7 ? ("ok" as AiStatus) : ("skipped" as AiStatus),
      approvedText: status === "approved" ? template.text : null,
      approvedById,
      approvedAt,
      createdAt,
      updatedAt: createdAt,
    });

    // Create findings for this submission
    for (let j = 0; j < template.findings.length; j++) {
      const f = template.findings[j];
      const findingId = crypto.randomUUID();
      const decision = ["accepted", "edited", "rejected", "pending"][Math.floor(Math.random() * 4)] as FindingDecision;

      findingsToCreate.push({
        id: findingId,
        submissionId,
        ruleId: f.category === "terminology" ? "glossary_terms" : f.category === "tone" ? "tone_slang" : f.category === "unsupported_claim" ? "absolute_claims" : null,
        origin: f.origin,
        category: f.category,
        severity: f.severity,
        confidence: 0.8 + Math.random() * 0.2,
        start: 0,
        end: f.snippet.length,
        snippet: f.snippet,
        message: f.message,
        sourceId: null,
        sourceQuote: null,
        suggestedFix: decision === "edited" ? `Fixed: ${f.snippet}` : null,
        needsHumanReview: f.severity === "high",
        stale: false,
        decision,
        finalText: decision === "edited" ? `Fixed: ${f.snippet}` : null,
        rejectReason: decision === "rejected" ? "Not a valid finding" : null,
        createdAt: new Date(createdAt.getTime() + Math.random() * 60 * 60 * 1000),
      });

      // Audit log for finding creation
      const findingCreatedPayload = {
        action: "finding_created",
        findingId,
        submissionId,
        category: f.category,
        severity: f.severity,
        origin: f.origin,
      };
      const findingCreatedHash = computeAuditHash(prevAuditHash, findingCreatedPayload);
      auditLogsToCreate.push({
        workspaceId,
        actorId: creator.id,
        action: "finding_created",
        entity: "finding",
        entityId: findingId,
        payload: findingCreatedPayload,
        createdAt: new Date(createdAt.getTime() + Math.random() * 60 * 60 * 1000),
        prevHash: prevAuditHash,
        hash: findingCreatedHash,
      });
      prevAuditHash = findingCreatedHash;

      // Audit log for finding decision
      if (decision !== "pending") {
        const decisionPayload = {
          action: "finding_decision",
          findingId,
          submissionId,
          decision,
          decidedBy: reviewer.id,
        };
        const decisionHash = computeAuditHash(prevAuditHash, decisionPayload);
        auditLogsToCreate.push({
          workspaceId,
          actorId: reviewer.id,
          action: "finding_decision",
          entity: "finding",
          entityId: findingId,
          payload: decisionPayload,
          createdAt: new Date(createdAt.getTime() + Math.random() * 24 * 60 * 60 * 1000),
          prevHash: prevAuditHash,
          hash: decisionHash,
        });
        prevAuditHash = decisionHash;
      }
    }

    // Audit log for submission creation
    const submissionPayload = {
      action: "submission_created",
      submissionId,
      title: template.title,
      creatorId: creator.id,
    };
    const submissionHash = computeAuditHash(prevAuditHash, submissionPayload);
    auditLogsToCreate.push({
      workspaceId,
      actorId: creator.id,
      action: "submission_created",
      entity: "submission",
      entityId: submissionId,
      payload: submissionPayload,
      createdAt,
      prevHash: prevAuditHash,
      hash: submissionHash,
    });
    prevAuditHash = submissionHash;

    // Audit log for status changes
    if (status !== "draft") {
      const statusPayload = {
        action: "submission_status_changed",
        submissionId,
        fromStatus: "draft",
        toStatus: status,
        changedBy: status === "approved" ? approvedById : reviewer.id,
      };
      const statusHash = computeAuditHash(prevAuditHash, statusPayload);
      auditLogsToCreate.push({
        workspaceId,
        actorId: statusPayload.changedBy,
        action: "submission_status_changed",
        entity: "submission",
        entityId: submissionId,
        payload: statusPayload,
        createdAt: new Date(createdAt.getTime() + Math.random() * 24 * 60 * 60 * 1000),
        prevHash: prevAuditHash,
        hash: statusHash,
      });
      prevAuditHash = statusHash;
    }

    // Simulate some AI findings dropped by citation validator
    if (Math.random() < 0.3 && template.findings.length > 0) {
      const droppedPayload = {
        action: "finding_dropped",
        findingId: crypto.randomUUID(),
        submissionId,
        reason: "citation_validator",
        origin: "ai",
      };
      const droppedHash = computeAuditHash(prevAuditHash, droppedPayload);
      auditLogsToCreate.push({
        workspaceId,
        actorId: "system",
        action: "finding_dropped",
        entity: "finding",
        entityId: droppedPayload.findingId,
        payload: droppedPayload,
        createdAt: new Date(createdAt.getTime() + Math.random() * 60 * 60 * 1000),
        prevHash: prevAuditHash,
        hash: droppedHash,
      });
      prevAuditHash = droppedHash;
    }
  }

  // Bulk insert submissions
  await db.submission.createMany({
    data: submissionsToCreate,
    skipDuplicates: true,
  });

  // Bulk insert findings
  await db.finding.createMany({
    data: findingsToCreate,
    skipDuplicates: true,
  });

  // Insert audit logs in order (they must maintain hash chain)
  for (const auditLog of auditLogsToCreate) {
    await db.auditLog.create({
      data: auditLog,
    });
  }

  console.log(`Seeded ${submissionsToCreate.length} submissions, ${findingsToCreate.length} findings, ${auditLogsToCreate.length} audit logs over 30 days`);
}
