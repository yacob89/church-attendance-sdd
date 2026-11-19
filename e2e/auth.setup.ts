import { expect, test as setup } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { performSignIn, signInScreen } from './support/auth';
import { testUser } from './support/test-user';

const authFile = 'playwright/.auth/user.json';

setup('authenticate', async ({ page }) => {
  await performSignIn(page);
  await expect(signInScreen(page)).toHaveCount(0);
  await expect(page.getByTestId('current-user')).toContainText(testUser.email);

  mkdirSync(dirname(authFile), { recursive: true });
  await page.context().storageState({ path: authFile });
});
