import { test, expect } from '@playwright/test';

test.describe('Creator Flow', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/login');
    // Login as creator
    await page.click('button:has-text("Continue as Creator")');
    await page.waitForURL('/');
  });

  test('creator can create draft, load sample, run analysis, and see expected findings', async ({ page }) => {
    // Navigate to new draft
    await page.click('a:has-text("New Draft")');
    await expect(page).toHaveURL('/new');

    // Load sample flawed content
    await page.click('button:has-text("Load Sample Flawed Content")');

    // Verify sample content loaded
    await expect(page.locator('#title')).toHaveValue(/Flawed/);
    await expect(page.locator('#content')).toHaveValue(/guys/);
    await expect(page.locator('#content')).toHaveValue(/Smart-Pay/);
    await expect(page.locator('#content')).toHaveValue(/100% secure/);
    await expect(page.locator('#content')).toHaveValue(/0.5%/);
    await expect(page.locator('#content')).toHaveValue(/!!!/);

    // Save & Run Analysis
    await page.click('button:has-text("Save & Run Analysis")');

    // Wait for analysis to complete
    await page.waitForSelector('text=Analysis complete', { timeout: 30000 });

    // Navigate to submission workspace
    await page.click('a:has-text("Open Review")');

    // Verify findings are present
    await expect(page.locator('text=guys')).toBeVisible(); // Slang
    await expect(page.locator('text=Smart-Pay')).toBeVisible(); // Glossary
    await expect(page.locator('text=100% secure')).toBeVisible(); // Absolute
    await expect(page.locator('text=0.5%')).toBeVisible(); // Outdated fact
    await expect(page.locator('text=!!!')).toBeVisible(); // Exclamation

    // Check severity badges
    await expect(page.locator('text=High').first()).toBeVisible();
    await expect(page.locator('text=Medium')).toBeVisible();
  });

  test('creator can accept, reject, and submit for review', async ({ page }) => {
    await page.goto('/login');
    await page.click('button:has-text("Continue as Creator")');
    await page.waitForURL('/');

    // Create a new submission with sample content
    await page.click('a:has-text("New Draft")');
    await page.click('button:has-text("Load Sample Flawed Content")');
    await page.click('button:has-text("Save & Run Analysis")');
    await page.waitForSelector('text=Analysis complete', { timeout: 30000 });

    // Navigate to workspace
    await page.click('a:has-text("Open Review")');

    // Accept first finding (slang "guys")
    const firstFinding = page.locator('[id^="finding-card-"]').first();
    await expect(firstFinding).toBeVisible();
    await firstFinding.locator('button:has-text("Accept")').click();

    // Wait for acceptance
    await page.waitForSelector('text=Fix accepted', { timeout: 10000 });

    // Reject second finding with reason
    const secondFinding = page.locator('[id^="finding-card-"]').nth(1);
    await expect(secondFinding).toBeVisible();
    await secondFinding.locator('button:has-text("Reject")').click();

    // Fill reject reason
    await page.fill('textarea[placeholder*="reason"]', 'This is a false positive');
    await page.click('button:has-text("Confirm Reject")');

    await page.waitForSelector('text=Finding rejected', { timeout: 10000 });

    // Try to submit for review - should be blocked by high findings
    const submitButton = page.locator('button:has-text("Submit for Review")');
    await expect(submitButton).toBeDisabled();

    // Accept/reject remaining high findings
    const highFindings = page.locator('text=High').count();
    for (let i = 0; i < highFindings; i++) {
      const finding = page.locator('[id^="finding-card-"]').filter({ hasText: 'High' }).first();
      if (await finding.isVisible()) {
        await finding.locator('button:has-text("Accept")').click();
        await page.waitForSelector('text=Fix accepted', { timeout: 5000 });
      }
    }

    // Now submit should work
    await expect(submitButton).toBeEnabled();
    await submitButton.click();

    // Confirm submission
    await page.waitForSelector('text=submitted to review queue', { timeout: 10000 });
  });
});