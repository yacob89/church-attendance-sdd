import { expect, test } from '@playwright/test';
import { signInScreen } from './support/auth';

test.use({ storageState: { cookies: [], origins: [] } });

test('unauthenticated visit is gated by the Authenticator', async ({ page }) => {
  await page.goto('/settings');

  await expect(signInScreen(page)).toBeVisible({ timeout: 30_000 });
  await expect(
    page.getByRole('heading', { name: 'Dashboard', level: 1 }),
  ).toHaveCount(0);
  await expect(page.getByRole('button', { name: /sign out/i })).toHaveCount(0);
});

test('sign-up UI is present', async ({ page }) => {
  await page.goto('/');
  await expect(signInScreen(page)).toBeVisible({ timeout: 30_000 });

  await page.getByRole('tab', { name: /create account/i }).click();

  const panel = page.getByRole('tabpanel', { name: /^create account$/i });
  await expect(panel.getByLabel(/^email$/i)).toBeVisible();
  await expect(panel.getByLabel(/^confirm password$/i)).toBeVisible();
  await expect(
    panel.getByRole('button', { name: /^create account$/i }),
  ).toBeVisible();
});
