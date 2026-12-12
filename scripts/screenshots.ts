#!/usr/bin/env tsx
/**
 * Automated screenshot script for documentation
 * Logs in per role and saves 1440x900 PNGs to docs/screenshots/
 */

import { chromium, Browser, Page } from 'playwright';
import { mkdirSync, existsSync } from 'fs';
import { resolve } from 'path';

const SCREENSHOTS_DIR = resolve(__dirname, '..', 'docs', 'screenshots');
const BASE_URL = process.env.PLAYWRIGHT_BASE_URL || 'http://localhost:3000';
const VIEWPORT = { width: 1440, height: 900 };

interface ScreenshotConfig {
  name: string;
  url: string;
  role?: 'creator' | 'manager' | 'reviewer' | 'admin';
  waitFor?: string;
  actions?: (page: Page) => Promise<void>;
}

const SCREENSHOTS: ScreenshotConfig[] = [
  // Login page (no auth)
  { name: '01-login', url: '/login' },

  // Creator role
  { name: '02-dashboard-creator', url: '/', role: 'creator' },
  { name: '03-new-draft', url: '/new', role: 'creator' },
  { name: '04-workspace-findings', url: '/submissions/sample', role: 'creator', waitFor: '[id^="finding-card-"]' },
  { name: '05-review-diff', url: '/submissions/sample', role: 'creator', actions: async (page) => await page.click('button:has-text("Full Diff")') },

  // Reviewer role
  { name: '06-dashboard-reviewer', url: '/', role: 'reviewer' },
  { name: '07-review-queue', url: '/queue', role: 'reviewer' },

  // Manager role
  { name: '08-dashboard-manager', url: '/', role: 'manager' },
  { name: '09-audit-verified', url: '/audit', role: 'manager' },

  // Admin role
  { name: '10-dashboard-admin', url: '/', role: 'admin' },
  { name: '11-insights', url: '/insights', role: 'admin' },
  { name: '12-knowledge-base', url: '/sources', role: 'admin' },
  { name: '13-rule-builder', url: '/rules', role: 'admin' },
];

const ROLE_BUTTONS: Record<string, string> = {
  creator: 'Continue as Creator',
  manager: 'Continue as Manager',
  reviewer: 'Continue as Reviewer',
  admin: 'Continue as Admin',
};

async function login(page: Page, role: string) {
  await page.goto(`${BASE_URL}/login`);
  await page.click(`button:has-text("${ROLE_BUTTONS[role]}")`);
  await page.waitForURL(`${BASE_URL}/`);
}

async function takeScreenshots() {
  if (!existsSync(SCREENSHOTS_DIR)) {
    mkdirSync(SCREENSHOTS_DIR, { recursive: true });
  }

  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: VIEWPORT });
  const page = await context.newPage();

  try {
    for (const config of SCREENSHOTS) {
      console.log(`📸 Capturing ${config.name}...`);

      if (config.role) {
        await login(page, config.role);
      }

      await page.goto(`${BASE_URL}${config.url}`, { waitUntil: 'networkidle' });

      if (config.waitFor) {
        await page.waitForSelector(config.waitFor, { timeout: 15000 });
      }

      if (config.actions) {
        await config.actions(page);
        await page.waitForTimeout(500); // Let animations settle
      }

      await page.screenshot({
        path: resolve(SCREENSHOTS_DIR, `${config.name}.png`),
        fullPage: true,
      });

      console.log(`   ✅ Saved ${config.name}.png`);
    }

    console.log('\n🎉 All screenshots captured!');
    console.log(`📁 Output directory: ${SCREENSHOTS_DIR}`);
  } catch (error) {
    console.error('❌ Screenshot capture failed:', error);
    process.exit(1);
  } finally {
    await browser.close();
  }
}

// Record creator flow as GIF/WebM if ffmpeg available
async function recordCreatorFlow() {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    viewport: VIEWPORT,
    recordVideo: { dir: SCREENSHOTS_DIR, size: VIEWPORT },
  });
  const page = await context.newPage();

  try {
    console.log('🎬 Recording creator flow...');

    await login(page, 'creator');
    await page.goto(`${BASE_URL}/new`);

    await page.click('button:has-text("Load Sample Flawed Content")');
    await page.waitForTimeout(500);

    await page.click('button:has-text("Save & Run Analysis")');
    await page.waitForSelector('text=Analysis complete', { timeout: 30000 });

    await page.click('a:has-text("Open Review")');
    await page.waitForSelector('[id^="finding-card-"]', { timeout: 10000 });

    // Accept a finding
    await page.locator('[id^="finding-card-"]').first().locator('button:has-text("Accept")').click();
    await page.waitForSelector('text=Fix accepted', { timeout: 10000 });

    // Reject a finding
    await page.locator('[id^="finding-card-"]').nth(1).locator('button:has-text("Reject")').click();
    await page.fill('textarea[placeholder*="reason"]', 'False positive for demo');
    await page.click('button:has-text("Confirm Reject")');
    await page.waitForSelector('text=Finding rejected', { timeout: 10000 });

    // Submit for review
    await page.click('button:has-text("Submit for Review")');
    await page.waitForSelector('text=submitted to review queue', { timeout: 10000 });

    console.log('   ✅ Creator flow recorded');

    // Video will be saved automatically by Playwright
    await context.close();
    await browser.close();

    console.log(`📹 Video saved to ${SCREENSHOTS_DIR}/`);
  } catch (error) {
    console.error('❌ Recording failed:', error);
    await browser.close();
  }
}

async function main() {
  const args = process.argv.slice(2);

  if (args.includes('--video')) {
    await recordCreatorFlow();
  } else {
    await takeScreenshots();
  }
}

main();