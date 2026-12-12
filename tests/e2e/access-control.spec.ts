import { test, expect } from '@playwright/test';

test.describe('Access Control', () => {
  test('logged out user redirected to login', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveURL(/login/);
  });

  test('creator cannot access review queue', async ({ page }) => {
    await page.goto('/login');
    await page.click('button:has-text("Continue as Creator")');
    await page.waitForURL('/');

    await page.goto('/queue');
    await expect(page).toHaveURL('/');
  });

  test('creator cannot access audit page', async ({ page }) => {
    await page.goto('/login');
    await page.click('button:has-text("Continue as Creator")');
    await page.waitForURL('/');

    await page.goto('/audit');
    await expect(page).toHaveURL('/');
  });

  test('creator cannot access insights page', async ({ page }) => {
    await page.goto('/login');
    await page.click('button:has-text("Continue as Creator")');
    await page.waitForURL('/');

    await page.goto('/insights');
    await expect(page).toHaveURL('/');
  });

  test('reviewer cannot access rule builder', async ({ page }) => {
    await page.goto('/login');
    await page.click('button:has-text("Continue as Reviewer")');
    await page.waitForURL('/');

    await page.goto('/rules');
    await expect(page).toHaveURL('/');
  });

  test('wrong role API requests return 403', async ({ page }) => {
    await page.goto('/login');
    await page.click('button:has-text("Continue as Creator")');
    await page.waitForURL('/');

    // Try to access protected API
    const response = await page.request.get('/api/insights');
    expect(response.status()).toBe(403);
  });
});