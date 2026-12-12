import { test, expect } from '@playwright/test';

test.describe('Rules-Only Mode', () => {
  test('shows AI unavailable notice when LLM_PROVIDER=none', async ({ page }) => {
    await page.goto('/login');
    await page.click('button:has-text("Continue as Creator")');
    await page.waitForURL('/');

    await page.click('a:has-text("New Draft")');
    await page.click('button:has-text("Load Sample Flawed Content")');
    await page.click('button:has-text("Save & Run Analysis")');

    await page.waitForSelector('text=Analysis complete', { timeout: 30000 });

    // Should show rules-only banner
    await expect(page.locator('text=AI review unavailable, rules-only results')).toBeVisible();

    // Navigate to workspace
    await page.click('a:has-text("Open Review")');

    // Banner should still be visible
    await expect(page.locator('text=AI review unavailable, rules-only results')).toBeVisible();

    // Findings should still be from rules engine only
    await expect(page.locator('[id^="finding-card-"]').first()).toBeVisible();
  });
});