import { expect, test, type Browser, type Page } from '@playwright/test';

const adminAuthFile = 'playwright/.auth/admin.json';
const viewerAuthFile = 'playwright/.auth/viewer.json';

async function openAs(browser: Browser, storageState: string, path: string) {
  const context = await browser.newContext({
    storageState,
    baseURL: 'http://localhost:5173',
  });
  const page = await context.newPage();

  await page.goto(path);

  return { context, page };
}

async function createTag(page: Page, name: string) {
  await page.goto('/tags');
  await expect(
    page.getByRole('heading', { name: 'Tags', level: 1 }),
  ).toBeVisible({ timeout: 30_000 });

  await page.getByTestId('create-tag').click();
  const dialog = page.getByRole('dialog', { name: 'New tag' });
  await dialog.getByLabel('Name', { exact: true }).fill(name);
  await dialog.getByRole('button', { name: 'Save tag' }).click();

  await expect(dialog).toHaveCount(0);
  await expect(page.getByTestId(`tag-row-${name}`)).toBeVisible();
}

async function deleteTag(page: Page, name: string) {
  await page.goto('/tags');
  const row = page.getByTestId(`tag-row-${name}`);
  await row.waitFor({ state: 'visible', timeout: 10_000 }).catch(() => undefined);
  if (await row.count()) {
    await page.getByRole('button', { name: `Delete ${name}` }).click();
    await page
      .getByRole('alertdialog')
      .getByRole('button', { name: 'Delete' })
      .click();
    await expect(row).toHaveCount(0);
  }
}

async function createSaint(
  page: Page,
  data: {
    firstName: string;
    lastName: string;
    username: string;
    email: string;
    tagName: string;
  },
) {
  await page.goto('/saints');
  await expect(
    page.getByRole('heading', { name: 'Saints', level: 1 }),
  ).toBeVisible({ timeout: 30_000 });

  await page.getByTestId('create-saint').click();
  const dialog = page.getByRole('dialog', { name: 'New saint' });
  await dialog.getByLabel('First name').fill(data.firstName);
  await dialog.getByLabel('Last name').fill(data.lastName);
  await dialog.getByLabel('Username (optional)').fill(data.username);
  await dialog.getByLabel('Email (optional)').fill(data.email);
  await dialog
    .getByRole('button', { name: data.tagName, exact: true })
    .click();
  await dialog.getByRole('button', { name: 'Save saint' }).click();

  await expect(dialog).toHaveCount(0);
  await expect(
    page.getByTestId(`saint-row-${data.firstName} ${data.lastName}`),
  ).toBeVisible();
}

async function deleteSaint(page: Page, fullName: string) {
  await page.goto('/saints');
  const row = page.getByTestId(`saint-row-${fullName}`);
  await row.waitFor({ state: 'visible', timeout: 10_000 }).catch(() => undefined);
  if (await row.count()) {
    await page.getByRole('button', { name: `Delete ${fullName}` }).click();
    await page
      .getByRole('alertdialog')
      .getByRole('button', { name: 'Delete' })
      .click();
    await expect(row).toHaveCount(0);
  }
}

test('admin can manage a saint through the directory', async ({ page }) => {
  const run = Date.now();
  const tagName = `E2E Saint Tag ${run}`;
  const firstName = 'Ada';
  const lastName = `Lovelace ${run}`;
  const renamedLast = `Lovelace Renamed ${run}`;
  const username = `ada-${run}`;

  await createTag(page, tagName);

  await createSaint(page, {
    firstName,
    lastName,
    username,
    email: `ada-${run}@example.com`,
    tagName,
  });

  const originalName = `${firstName} ${lastName}`;
  const renamedName = `${firstName} ${renamedLast}`;
  const row = page.getByTestId(`saint-row-${originalName}`);

  await expect(row).toContainText(`ada-${run}@example.com`);
  await expect(row).toContainText(tagName);

  const search = page.getByTestId('saint-search');
  await search.fill(username);
  await expect(row).toBeVisible();

  await search.fill('no-such-saint');
  await expect(
    page.getByText('No saints match the current filters.'),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Clear filters' }).first().click();
  await expect(row).toBeVisible();

  await page.getByRole('button', { name: tagName, exact: true }).click();
  await expect(row).toBeVisible();
  await page.getByRole('button', { name: 'Clear filters' }).first().click();

  await page.getByRole('link', { name: originalName }).click();
  await expect(
    page.getByRole('heading', { name: originalName, level: 1 }),
  ).toBeVisible();
  await page.getByRole('link', { name: '← Saints' }).click();

  await page.getByRole('button', { name: `Edit ${originalName}` }).click();
  const editDialog = page.getByRole('dialog', { name: 'Edit saint' });
  await editDialog.getByLabel('Last name').fill(renamedLast);
  await editDialog.getByRole('button', { name: 'Save saint' }).click();

  const renamedRow = page.getByTestId(`saint-row-${renamedName}`);
  await expect(renamedRow).toBeVisible();

  await page.getByRole('button', { name: `Archive ${renamedName}` }).click();
  await expect(renamedRow).toContainText('Archived');
  await page.getByRole('button', { name: `Restore ${renamedName}` }).click();
  await expect(renamedRow).toContainText('Active');

  await page.getByRole('button', { name: `Delete ${renamedName}` }).click();
  await page
    .getByRole('alertdialog')
    .getByRole('button', { name: 'Delete' })
    .click();
  await expect(renamedRow).toHaveCount(0);

  await deleteTag(page, tagName);
});

test('viewer can browse saints without management controls', async ({ browser }) => {
  const run = Date.now();
  const tagName = `E2E Viewer Saint Tag ${run}`;
  const firstName = 'Grace';
  const lastName = `Hopper ${run}`;
  const fullName = `${firstName} ${lastName}`;

  const admin = await openAs(browser, adminAuthFile, '/saints');

  try {
    await createTag(admin.page, tagName);
    await createSaint(admin.page, {
      firstName,
      lastName,
      username: `grace-${run}`,
      email: `grace-${run}@example.com`,
      tagName,
    });

    const viewer = await openAs(browser, viewerAuthFile, '/saints');
    try {
      const row = viewer.page.getByTestId(`saint-row-${fullName}`);
      await expect(row).toBeVisible();
      await expect(viewer.page.getByTestId('create-saint')).toHaveCount(0);
      await expect(
        viewer.page.getByRole('button', { name: `Edit ${fullName}` }),
      ).toHaveCount(0);
      await expect(
        viewer.page.getByRole('button', { name: `Archive ${fullName}` }),
      ).toHaveCount(0);
      await expect(
        viewer.page.getByRole('button', { name: `Delete ${fullName}` }),
      ).toHaveCount(0);

      await viewer.page.getByRole('link', { name: fullName }).click();
      await expect(
        viewer.page.getByRole('heading', { name: fullName, level: 1 }),
      ).toBeVisible();
      await expect(
        viewer.page.getByRole('button', { name: 'Edit' }),
      ).toHaveCount(0);
    } finally {
      await viewer.context.close();
    }

    await deleteSaint(admin.page, fullName);
    await deleteTag(admin.page, tagName);
  } finally {
    await admin.context.close();
  }
});
