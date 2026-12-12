import { test, expect } from '@playwright/test';

test.describe('Reviewer Flow', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/login');
    await page.click('button:has-text("Continue as Reviewer")');
    await page.waitForURL('/');
  });

  test('reviewer can review queue, inspect diff, and approve through all stages', async ({ page }) => {
    // Navigate to review queue
    await page.click('a:has-text("Review Queue")');
    await expect(page).toHaveURL('/queue');

    // Wait for queue to load
    await page.waitForSelector('table', { timeout: 10000 });

    // Click on first submission to review
    const firstRow = page.locator('tbody tr').first();
    await expect(firstRow).toBeVisible();
    await firstRow.locator('a:has-text("Review Draft")').click();

    // Verify we're in the workspace
    await expect(page.locator('h1')).toBeVisible();

    // Check that diff tab exists and works
    await page.click('button:has-text("Full Diff")');
    await expect(page.locator('text=Original')).toBeVisible();
    await expect(page.locator('text=Current')).toBeVisible();

    // Go back to findings
    await page.click('button:has-text("Findings")');

    // Approve at Brand stage (reviewer role)
    await page.click('button:has-text("Approve Publication")');
    await page.waitForSelector('text=Approved', { timeout: 10000 });

    // Verify stage updated
    await expect(page.locator('text=Brand: approved')).toBeVisible();

    // Reload to check final state after all stages
    await page.reload();
    await page.waitForSelector('text=Approved', { timeout: 10000 });

    // Final state should be approved
    await expect(page.locator('text=Approved').first()).toBeVisible();

    // Text should be locked (no edit button for approved)
    await expect(page.locator('button:has-text("Edit Copy")')).not.toBeVisible();
  });
});