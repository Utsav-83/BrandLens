#!/usr/bin/env tsx
/**
 * Reset Demo Data Script
 * Restores the seed data (workspace, users, sources, approval matrix) to clean state
 *
 * Usage: npx tsx scripts/reset-demo.ts [--history]
 */

import { db } from "../src/lib/db";
import { ensureSeeded, seedHistory } from "../src/lib/seed";

async function main() {
  const args = process.argv.slice(2);
  const withHistory = args.includes("--history");

  console.log("🔄 Resetting demo data...");

  try {
    // 1. Delete all submissions, findings, comments, audit logs
    console.log("  Deleting submissions, findings, comments, audit logs...");

    await db.finding.deleteMany({});
    console.log("    ✓ Findings deleted");

    await db.comment.deleteMany({});
    console.log("    ✓ Comments deleted");

    await db.auditLog.deleteMany({});
    console.log("    ✓ Audit logs deleted");

    await db.submissionStage.deleteMany({});
    console.log("    ✓ Submission stages deleted");

    await db.submission.deleteMany({});
    console.log("    ✓ Submissions deleted");

    // 2. Re-run the seed (idempotent)
    console.log("  Re-seeding workspace, users, sources, approval matrix...");
    const result = await ensureSeeded();

    if (result.seeded) {
      console.log("  ✓ Workspace re-seeded successfully");
    } else {
      console.log("  ✓ Workspace already seeded (idempotent)");
    }

    // 3. Optional: seed historical data
    if (withHistory) {
      console.log("  Seeding 30-day historical data...");
      await seedHistory();
      console.log("  ✓ Historical data seeded");
    }

    console.log("\n✅ Demo data reset complete!");
    console.log("   Workspace ID:", result.workspaceId);
    console.log("   Demo accounts restored:");
    console.log("     creator@aurora.test / AuroraDemo2026!");
    console.log("     manager@aurora.test / AuroraDemo2026!");
    console.log("     reviewer@aurora.test / AuroraDemo2026!");
    console.log("     legal_reviewer@aurora.test / AuroraDemo2026!");
    console.log("     admin@aurora.test / AuroraDemo2026!");

  } catch (error) {
    console.error("❌ Demo reset failed:", error);
    process.exit(1);
  } finally {
    await db.$disconnect();
  }
}

main();