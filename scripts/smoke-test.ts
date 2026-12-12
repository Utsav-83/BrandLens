#!/usr/bin/env tsx
/**
 * Smoke Test Script
 * Runs the full creator → reviewer → audit-verify flow over HTTP
 *
 * Usage: npx tsx scripts/smoke-test.ts https://your-app.vercel.app
 */

import { chromium, Page } from "playwright";

interface TestResult {
  name: string;
  passed: boolean;
  error?: string;
}

const BASE_URL = process.argv[2];
if (!BASE_URL) {
  console.error("Usage: npx tsx scripts/smoke-test.ts <base-url>");
  process.exit(1);
}

const ROLE_CREDENTIALS = {
  creator: { email: "creator@aurora.test", password: "AuroraDemo2026!" },
  reviewer: { email: "reviewer@aurora.test", password: "AuroraDemo2026!" },
  manager: { email: "manager@aurora.test", password: "AuroraDemo2026!" },
  admin: { email: "admin@aurora.test", password: "AuroraDemo2026!" },
};

const results: TestResult[] = [];

function logTest(name: string, passed: boolean, error?: string) {
  results.push({ name, passed, error });
  const status = passed ? "✅" : "❌";
  console.log(`  ${status} ${name}`);
  if (error) console.log(`     Error: ${error}`);
}

async function waitForSelectorWithText(page: Page, selector: string, text: string, timeout = 10000) {
  await page.waitForSelector(selector, { timeout });
  await page.waitForFunction(
    ([sel, txt]) => document.querySelector(sel)?.textContent?.includes(txt) ?? false,
    [selector, text],
    { timeout }
  );
}

async function login(page: Page, role: keyof typeof ROLE_CREDENTIALS) {
  await page.goto(`${BASE_URL}/login`);
  await page.fill('input[type="email"]', ROLE_CREDENTIALS[role].email);
  await page.fill('input[type="password"]', ROLE_CREDENTIALS[role].password);
  await page.click('button[type="submit"]');
  await page.waitForURL(`${BASE_URL}/`);
}

async function runCreatorFlow(page: Page) {
  console.log("\n🧪 Creator Flow Tests");

  // Navigate to new draft
  await page.goto(`${BASE_URL}/new`);

  // Load sample flawed content
  await page.click('button:has-text("Load Sample Flawed Content")');
  await page.waitForTimeout(500);

  // Verify sample loaded
  const titleVal = await page.inputValue('#title');
  const contentVal = await page.inputValue('#content');
  logTest("Sample content loaded", titleVal.includes("Flawed") && contentVal.includes("guys"));

  // Save & Run Analysis
  await page.click('button:has-text("Save & Run Analysis")');
  await page.waitForSelector('text=Analysis complete', { timeout: 30000 });
  logTest("Analysis completed", true);

  // Open workspace
  await page.click('a:has-text("Open Review")');
  await page.waitForSelector('[id^="finding-card-"]', { timeout: 10000 });

  // Verify expected findings
  const findings = [
    { term: "guys", category: "slang" },
    { term: "Smart-Pay", category: "glossary" },
    { term: "100% secure", category: "absolute" },
    { term: "0.5%", category: "numeric" },
    { term: "!!!", category: "exclamation" },
  ];

  for (const f of findings) {
    const found = await page.locator(`text=${f.term}`).first().isVisible({ timeout: 5000 }).catch(() => false);
    logTest(`Finding: ${f.term} (${f.category})`, found);
  }

  // Accept first finding
  const firstCard = page.locator('[id^="finding-card-"]').first();
  await firstCard.locator('button:has-text("Accept")').click();
  await page.waitForSelector('text=Fix accepted', { timeout: 10000 });
  logTest("Accept fix", true);

  // Reject second finding with reason
  const secondCard = page.locator('[id^="finding-card-"]').nth(1);
  await secondCard.locator('button:has-text("Reject")').click();
  await page.fill('textarea[placeholder*="reason"]', 'False positive for smoke test');
  await page.click('button:has-text("Confirm Reject")');
  await page.waitForSelector('text=Finding rejected', { timeout: 10000 });
  logTest("Reject fix with reason", true);

  // Try submit (should be blocked by high findings)
  const submitBtn = page.locator('button:has-text("Submit for Review")');
  const isDisabled = await submitBtn.isDisabled({ timeout: 5000 });
  logTest("Submit blocked while High pending", isDisabled);

  // Accept remaining high findings
  const highCards = page.locator('[id^="finding-card-"]').filter({ hasText: 'High' });
  const highCount = await highCards.count();
  for (let i = 0; i < highCount; i++) {
    const card = highCards.nth(i);
    await card.locator('button:has-text("Accept")').click();
    await page.waitForSelector('text=Fix accepted', { timeout: 5000 });
  }

  // Now submit should work
  await page.waitForFunction(
    async () => {
      const btn = document.querySelector('button:has-text("Submit for Review")');
      return btn && !(btn as HTMLButtonElement).disabled;
    },
    { timeout: 5000 }
  );
  await submitBtn.click();
  await page.waitForSelector('text=submitted to review queue', { timeout: 10000 });
  logTest("Submit for review after resolution", true);
}

async function runReviewerFlow(page: Page) {
  console.log("\n🧪 Reviewer Flow Tests");

  await page.goto(`${BASE_URL}/queue`);
  await page.waitForSelector('table', { timeout: 10000 });

  // Click first submission
  const firstRow = page.locator('tbody tr').first();
  await firstRow.locator('a:has-text("Review Draft")').click();
  await page.waitForSelector('h1', { timeout: 10000 });

  // Check diff tab
  await page.click('button:has-text("Full Diff")');
  const hasDiff = await page.locator('text=Original').isVisible({ timeout: 5000 });
  logTest("Diff view accessible", hasDiff);

  // Approve at Brand stage
  await page.click('button:has-text("Findings")');
  await page.click('button:has-text("Approve Publication")');
  await page.waitForSelector('text=Approved', { timeout: 10000 });
  logTest("Approve at Brand stage", true);

  // Verify final state
  await page.reload();
  await page.waitForSelector('text=Approved', { timeout: 10000 });
  logTest("Final state is approved", true);

  // Text should be locked
  const editBtn = page.locator('button:has-text("Edit Copy")');
  const isLocked = !(await editBtn.isVisible({ timeout: 2000 }));
  logTest("Text locked after approval", isLocked);
}

async function runAuditFlow(page: Page) {
  console.log("\n🧪 Audit Flow Tests");

  await page.goto(`${BASE_URL}/audit`);
  await page.waitForSelector('button:has-text("Verify Integrity")', { timeout: 10000 });

  await page.click('button:has-text("Verify Integrity")');
  await page.waitForSelector('text=Verifying hashes...', { timeout: 5000 });
  await page.waitForSelector('text=Audit Chain Intact', { timeout: 15000 });
  logTest("Audit integrity verified", true);
}

async function runAccessControlTests(page: Page) {
  console.log("\n🧪 Access Control Tests");

  // Test logged out access
  const context = await page.context().browser()?.newContext();
  if (context) {
    const anonPage = await context.newPage();
    await anonPage.goto(`${BASE_URL}/queue`);
    const redirected = anonPage.url().includes('/login');
    logTest("Logged out → redirected to login", redirected);
    await context.close();
  }

  // Test creator cannot access audit
  await login(page, 'creator');
  await page.goto(`${BASE_URL}/audit`);
  const creatorRedirected = page.url().includes('/') && !page.url().includes('/audit');
  logTest("Creator cannot access audit", creatorRedirected);

  // Test creator cannot access insights
  await page.goto(`${BASE_URL}/insights`);
  const creatorRedirected2 = page.url().includes('/') && !page.url().includes('/insights');
  logTest("Creator cannot access insights", creatorRedirected2);
}

async function main() {
  console.log(`🚀 Starting smoke test against ${BASE_URL}`);

  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext();
  const page = await context.newPage();

  try {
    // Login as creator and run creator flow
    await login(page, 'creator');
    await runCreatorFlow(page);

    // Login as reviewer and run reviewer flow
    await login(page, 'reviewer');
    await runReviewerFlow(page);

    // Login as manager and run audit flow
    await login(page, 'manager');
    await runAuditFlow(page);

    // Access control tests
    await runAccessControlTests(page);

    // Health check
    console.log("\n🧪 Health Check");
    const healthRes = await fetch(`${BASE_URL}/api/health`);
    const healthData = await healthRes.json();
    logTest("/api/health returns healthy", healthRes.ok && healthData.status === "healthy");

  } catch (error) {
    console.error("❌ Smoke test failed:", error);
    logTest("Smoke test execution", false, error instanceof Error ? error.message : String(error));
  } finally {
    await browser.close();
  }

  // Summary
  console.log("\n📊 Summary");
  const passed = results.filter(r => r.passed).length;
  const failed = results.filter(r => !r.passed).length;
  console.log(`  Passed: ${passed}`);
  console.log(`  Failed: ${failed}`);
  console.log(`  Total:  ${results.length}`);

  if (failed > 0) {
    console.log("\nFailed tests:");
    results.filter(r => !r.passed).forEach(r => console.log(`  - ${r.name}: ${r.error || "Assertion failed"}`));
    process.exit(1);
  }

  console.log("\n✅ All smoke tests passed!");
}

main().catch((err) => {
  console.error("Fatal error:", err);
  process.exit(1);
});