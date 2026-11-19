import { expect, test } from '@playwright/test';
import { performSignIn, signInScreen } from './support/auth';

test.use({ storageState: { cookies: [], origins: [] } });

test('sign-out returns to the sign-in screen', async ({ page }) => {
  await performSignIn(page);

  await page.getByRole('button', { name: /sign out/i }).click();
  await expect(signInScreen(page)).toBeVisible({ timeout: 15_000 });

  await page.reload();
  await expect(signInScreen(page)).toBeVisible({ timeout: 30_000 });
});
