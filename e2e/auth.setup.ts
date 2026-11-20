import { expect, test as setup, type Page } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { performSignIn, signInScreen } from './support/auth';
import { adminUser, viewerUser, type TestUser } from './support/test-user';

const adminAuthFile = 'playwright/.auth/admin.json';
const viewerAuthFile = 'playwright/.auth/viewer.json';

async function saveSession(page: Page, user: TestUser, authFile: string) {
  await performSignIn(page, user);
  await expect(signInScreen(page)).toHaveCount(0);
  await expect(page.getByTestId('current-user')).toContainText(user.email);

  mkdirSync(dirname(authFile), { recursive: true });
  await page.context().storageState({ path: authFile });
}

setup('authenticate admin', async ({ page }) => {
  await saveSession(page, adminUser, adminAuthFile);
});

setup('authenticate viewer', async ({ page }) => {
  await saveSession(page, viewerUser, viewerAuthFile);
});
