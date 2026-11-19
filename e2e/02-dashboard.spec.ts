import { expect, test } from '@playwright/test';
import { testUser } from './support/test-user';

test('authenticated user lands on the dashboard', async ({ page }) => {
  await page.goto('/');

  await expect(page).toHaveURL(/\/dashboard$/, { timeout: 30_000 });
  await expect(
    page.getByRole('heading', { name: 'Dashboard', level: 1 }),
  ).toBeVisible();
  await expect(page.getByTestId('current-user')).toContainText(testUser.email);
});
