import { expect, type Page } from '@playwright/test';
import { testUser } from './test-user';

export const signInScreen = (page: Page) =>
  page.getByRole('tab', { name: /^sign in$/i });

export async function performSignIn(page: Page) {
  await page.goto('/');
  await expect(signInScreen(page)).toBeVisible({ timeout: 30_000 });

  const panel = page.getByRole('tabpanel', { name: /^sign in$/i });
  await panel.getByLabel(/^(email|username)$/i).fill(testUser.email);
  await panel.getByLabel(/^password$/i).fill(testUser.password);
  await panel.getByRole('button', { name: /^sign in$/i }).click();

  await expect(
    page.getByRole('heading', { name: /^dashboard$/i, level: 1 }),
  ).toBeVisible({ timeout: 30_000 });
}
