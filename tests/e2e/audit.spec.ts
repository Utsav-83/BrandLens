import { test, expect } from '@playwright/test';
import { db } from '@/lib/db';

test.describe('Audit Trail', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/login');
    await page.click('button:has-text("Continue as Manager")');
    await page.waitForURL('/');
  });

  test('audit page shows verify integrity and passes for valid chain', async ({ page }) => {
    await page.goto('/audit');
    await expect(page.locator('h1:has-text("Audit Ledger")')).toBeVisible();

    // Click Verify Integrity
    await page.click('button:has-text("Verify Integrity")');

    // Wait for verification result
    await expect(page.locator('text=Verifying hashes...')).toBeVisible();
    await expect(page.locator('text=Audit Chain Intact')).toBeVisible({ timeout: 15000 });

    // Verify green success badge
    await expect(page.locator('text=Cryptographically Verified')).toBeVisible();
  });

  test('tampered audit chain shows invalid indicator', async ({ page }) => {
    await page.goto('/audit');

    // First verify it's valid
    await page.click('button:has-text("Verify Integrity")');
    await expect(page.locator('text=Audit Chain Intact')).toBeVisible({ timeout: 15000 });

    // Now tamper with an audit log directly in DB
    const logs = await db.auditLog.findMany({
      where: { workspaceId: 'test-workspace' },
      take: 1,
      orderBy: { createdAt: 'desc' },
    });

    if (logs.length > 0) {
      const logId = logs[0].id;
      // Tamper with the hash
      await db.auditLog.update({
        where: { id: logId },
        data: { hash: 'tampered-' + logs[0].hash },
      });

      // Refresh and verify
      await page.reload();
      await page.click('button:has-text("Verify Integrity")');
      await expect(page.locator('text=Integrity Compromised')).toBeVisible({ timeout: 15000 });
      await expect(page.locator('text=Chain Break Detected')).toBeVisible();

      // Restore the hash
      await db.auditLog.update({
        where: { id: logId },
        data: { hash: logs[0].hash },
      });
    }
  });
});