import { expect, test, type Browser, type Page } from '@playwright/test';

const adminAuthFile = 'playwright/.auth/admin.json';
const viewerAuthFile = 'playwright/.auth/viewer.json';

async function openTagsPage(browser: Browser, storageState: string) {
  const context = await browser.newContext({
    storageState,
    baseURL: 'http://localhost:5173',
  });
  const page = await context.newPage();

  await page.goto('/tags');
  await expect(
    page.getByRole('heading', { name: 'Tags', level: 1 }),
  ).toBeVisible({ timeout: 30_000 });

  return { context, page };
}

async function createTag(page: Page, name: string, color?: string) {
  await page.getByTestId('create-tag').click();

  const dialog = page.getByRole('dialog', { name: 'New tag' });
  await dialog.getByLabel('Name', { exact: true }).fill(name);
  if (color) {
    await dialog.getByLabel('Color (optional)').fill(color);
  }
  await dialog.getByRole('button', { name: 'Save tag' }).click();

  await expect(dialog).toHaveCount(0);
  await expect(page.getByTestId(`tag-row-${name}`)).toBeVisible();
}

test('admin can create, rename, recolor, and delete a tag', async ({ page }) => {
  const originalName = `E2E Tag ${Date.now()}`;
  const renamed = `${originalName} Renamed`;

  await page.goto('/tags');
  await expect(
    page.getByRole('heading', { name: 'Tags', level: 1 }),
  ).toBeVisible({ timeout: 30_000 });

  await createTag(page, originalName, '#2563eb');

  await page.getByRole('button', { name: `Edit ${originalName}` }).click();
  const editDialog = page.getByRole('dialog', { name: 'Edit tag' });
  await editDialog.getByLabel('Name', { exact: true }).fill(renamed);
  await editDialog.getByLabel('Color (optional)').fill('#16a34a');
  await editDialog.getByRole('button', { name: 'Save tag' }).click();

  const renamedRow = page.getByTestId(`tag-row-${renamed}`);
  await expect(renamedRow).toBeVisible();
  await expect(renamedRow).toContainText('#16a34a');

  await page.getByRole('button', { name: `Delete ${renamed}` }).click();
  const alert = page.getByRole('alertdialog');
  await expect(alert).toContainText(renamed);
  await alert.getByRole('button', { name: 'Delete' }).click();

  await expect(page.getByTestId(`tag-row-${renamed}`)).toHaveCount(0);
});

test('viewer sees the tag list without management controls', async ({ browser }) => {
  const fixtureName = `E2E Viewer Tag ${Date.now()}`;
  const admin = await openTagsPage(browser, adminAuthFile);
  const viewer = await openTagsPage(browser, viewerAuthFile);

  try {
    await createTag(admin.page, fixtureName);

    await viewer.page.reload();
    const row = viewer.page.getByTestId(`tag-row-${fixtureName}`);
    await expect(row).toBeVisible();

    await expect(viewer.page.getByTestId('create-tag')).toHaveCount(0);
    await expect(
      viewer.page.getByRole('button', { name: `Edit ${fixtureName}` }),
    ).toHaveCount(0);
    await expect(
      viewer.page.getByRole('button', { name: `Delete ${fixtureName}` }),
    ).toHaveCount(0);
  } finally {
    await viewer.context.close();

    const deleteButton = admin.page.getByRole('button', {
      name: `Delete ${fixtureName}`,
    });
    if (await deleteButton.count()) {
      await deleteButton.click();
      await admin.page
        .getByRole('alertdialog')
        .getByRole('button', { name: 'Delete' })
        .click();
      await expect(
        admin.page.getByTestId(`tag-row-${fixtureName}`),
      ).toHaveCount(0);
    }

    await admin.context.close();
  }
});
