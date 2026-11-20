import { expect, test, type Browser, type Page } from '@playwright/test';
import { graphql } from './support/graphql';

const adminAuthFile = 'playwright/.auth/admin.json';
const viewerAuthFile = 'playwright/.auth/viewer.json';

const CREATE_SAINT = `
  mutation CreateSaint($input: CreateSaintInput!) {
    createSaint(input: $input) { id firstName lastName }
  }
`;

const DELETE_SAINT = `
  mutation DeleteSaint($input: DeleteSaintInput!) {
    deleteSaint(input: $input) { id }
  }
`;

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
    gender: 'Brother' | 'Sister';
    username?: string;
    email?: string;
    tagName?: string;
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
  await dialog.getByRole('radio', { name: data.gender }).check();
  if (data.username) {
    await dialog.getByLabel('Username (optional)').fill(data.username);
  }
  if (data.email) {
    await dialog.getByLabel('Email (optional)').fill(data.email);
  }
  if (data.tagName) {
    await dialog
      .getByRole('button', { name: data.tagName, exact: true })
      .click();
  }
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

  await page.goto('/saints');
  await expect(
    page.getByRole('heading', { name: 'Saints', level: 1 }),
  ).toBeVisible({ timeout: 30_000 });

  await page.getByTestId('create-saint').click();
  const dialog = page.getByRole('dialog', { name: 'New saint' });
  await dialog.getByLabel('First name').fill(firstName);
  await dialog.getByLabel('Last name').fill(lastName);
  await dialog.getByRole('button', { name: 'Save saint' }).click();
  await expect(dialog.getByText('Choose Brother or Sister.')).toBeVisible();
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(dialog).toHaveCount(0);

  await createSaint(page, {
    firstName,
    lastName,
    gender: 'Sister',
    username,
    email: `ada-${run}@example.com`,
    tagName,
  });

  const originalName = `${firstName} ${lastName}`;
  const renamedName = `${firstName} ${renamedLast}`;
  const row = page.getByTestId(`saint-row-${originalName}`);

  await expect(row).toContainText('Sister');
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
  await expect(page.getByText('Sister', { exact: true })).toBeVisible();
  await page.getByRole('link', { name: '← Saints' }).click();

  await page.getByRole('button', { name: `Edit ${originalName}` }).click();
  const editDialog = page.getByRole('dialog', { name: 'Edit saint' });
  await editDialog.getByLabel('Last name').fill(renamedLast);
  await editDialog.getByRole('radio', { name: 'Brother' }).check();
  await editDialog.getByRole('button', { name: 'Save saint' }).click();

  const renamedRow = page.getByTestId(`saint-row-${renamedName}`);
  await expect(renamedRow).toBeVisible();
  await expect(renamedRow).toContainText('Brother');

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

test('admin can filter saints by gender and backfill a legacy saint', async ({
  page,
}) => {
  test.setTimeout(120_000);

  const run = Date.now();
  const brotherFirst = 'Paul';
  const brotherLast = `Brother ${run}`;
  const brotherName = `${brotherFirst} ${brotherLast}`;

  const sisterFirst = 'Phoebe';
  const sisterLast = `Sister ${run}`;
  const sisterName = `${sisterFirst} ${sisterLast}`;

  const legacyFirst = 'Legacy';
  const legacyLast = `Member ${run}`;
  const legacyName = `${legacyFirst} ${legacyLast}`;

  let legacyId: string | undefined;

  try {
    await createSaint(page, {
      firstName: brotherFirst,
      lastName: brotherLast,
      gender: 'Brother',
    });

    await createSaint(page, {
      firstName: sisterFirst,
      lastName: sisterLast,
      gender: 'Sister',
    });

    await page.waitForFunction(() => Boolean(window.__e2e));
    const createdLegacy = await graphql<{ createSaint: { id: string } }>(
      page,
      CREATE_SAINT,
      { input: { firstName: legacyFirst, lastName: legacyLast } },
    );
    expect(createdLegacy.errors).toBeUndefined();
    legacyId = createdLegacy.data?.createSaint.id;
    expect(legacyId).toBeTruthy();

    await page.goto('/saints');
    await expect(
      page.getByRole('heading', { name: 'Saints', level: 1 }),
    ).toBeVisible({ timeout: 30_000 });

    const brotherRow = page.getByTestId(`saint-row-${brotherName}`);
    const sisterRow = page.getByTestId(`saint-row-${sisterName}`);
    const legacyRow = page.getByTestId(`saint-row-${legacyName}`);

    await expect(brotherRow).toContainText('Brother');
    await expect(sisterRow).toContainText('Sister');
    await expect(legacyRow).toContainText('Not specified');

    const genderFilters = page.getByRole('group', {
      name: 'Filter by gender',
    });

    await genderFilters.getByRole('button', { name: 'Brothers' }).click();
    await expect(brotherRow).toBeVisible();
    await expect(sisterRow).toHaveCount(0);
    await expect(legacyRow).toHaveCount(0);

    await genderFilters.getByRole('button', { name: 'Sisters' }).click();
    await expect(sisterRow).toBeVisible();
    await expect(brotherRow).toHaveCount(0);
    await expect(legacyRow).toHaveCount(0);

    await genderFilters.getByRole('button', { name: 'Not specified' }).click();
    await expect(legacyRow).toBeVisible();
    await expect(brotherRow).toHaveCount(0);
    await expect(sisterRow).toHaveCount(0);

    // Detail page also shows "Not specified" for a legacy saint.
    await page.getByRole('link', { name: legacyName }).click();
    await expect(
      page.getByRole('heading', { name: legacyName, level: 1 }),
    ).toBeVisible();
    await expect(page.getByText('Not specified', { exact: true })).toBeVisible();
    await page.getByRole('link', { name: '← Saints' }).click();
    await genderFilters.getByRole('button', { name: 'Not specified' }).click();
    await expect(legacyRow).toBeVisible();

    // Archiving and restoring a legacy saint works without requiring a gender.
    await page.getByRole('button', { name: `Archive ${legacyName}` }).click();
    await expect(legacyRow).toContainText('Archived');
    await page.getByRole('button', { name: `Restore ${legacyName}` }).click();
    await expect(legacyRow).toContainText('Active');

    // Editing a legacy saint explains and enforces choosing a gender.
    await page.getByRole('button', { name: `Edit ${legacyName}` }).click();
    const editDialog = page.getByRole('dialog', { name: 'Edit saint' });
    await expect(
      editDialog.getByText(
        'This saint has no gender recorded yet. Choose Brother or Sister to save changes.',
      ),
    ).toBeVisible();

    await editDialog.getByLabel('Username (optional)').fill(`legacy-${run}`);
    await editDialog.getByRole('button', { name: 'Save saint' }).click();
    await expect(
      editDialog.getByText('Choose Brother or Sister.'),
    ).toBeVisible();
    await expect(editDialog).toBeVisible();

    await editDialog.getByRole('radio', { name: 'Brother' }).check();
    await editDialog.getByRole('button', { name: 'Save saint' }).click();
    await expect(editDialog).toHaveCount(0);

    // No longer in "Not specified" after backfill.
    await expect(legacyRow).toHaveCount(0);

    await genderFilters.getByRole('button', { name: 'All' }).click();
    await expect(legacyRow).toContainText('Brother');
  } finally {
    await deleteSaint(page, brotherName);
    await deleteSaint(page, sisterName);
    if (legacyId) {
      await page.waitForFunction(() => Boolean(window.__e2e)).catch(() => undefined);
      await graphql(page, DELETE_SAINT, { input: { id: legacyId } }).catch(
        () => undefined,
      );
    }
  }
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
      gender: 'Sister',
      username: `grace-${run}`,
      email: `grace-${run}@example.com`,
      tagName,
    });

    const viewer = await openAs(browser, viewerAuthFile, '/saints');
    try {
      const row = viewer.page.getByTestId(`saint-row-${fullName}`);
      await expect(row).toBeVisible();
      await expect(row).toContainText('Sister');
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
      await expect(viewer.page.getByText('Sister', { exact: true })).toBeVisible();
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

test('user can sort saints by displayed name ascending and descending', async ({
  page,
}) => {
  const run = Date.now();
  const saintA = `Aaron Sort ${run}`;
  const saintZ = `Zoe Sort ${run}`;

  try {
    await createSaint(page, {
      firstName: 'Aaron',
      lastName: `Sort ${run}`,
      gender: 'Brother',
    });
    await createSaint(page, {
      firstName: 'Zoe',
      lastName: `Sort ${run}`,
      gender: 'Sister',
    });

    await page.goto('/saints');
    await expect(
      page.getByRole('heading', { name: 'Saints', level: 1 }),
    ).toBeVisible({ timeout: 30_000 });

    const nameHeader = page.getByRole('columnheader', { name: 'Name' });
    const sortButton = page.getByRole('button', { name: 'Name' });
    await expect(nameHeader).toHaveAttribute('aria-sort', 'ascending');

    const rowA = page.getByTestId(`saint-row-${saintA}`);
    const rowZ = page.getByTestId(`saint-row-${saintZ}`);
    await expect(rowA).toBeVisible();
    await expect(rowZ).toBeVisible();

    const getRowOrder = async () => {
      const idxA = await rowA.evaluate((node) =>
        Array.from(node.parentElement?.children ?? []).indexOf(node),
      );
      const idxZ = await rowZ.evaluate((node) =>
        Array.from(node.parentElement?.children ?? []).indexOf(node),
      );
      return { idxA, idxZ };
    };

    const initial = await getRowOrder();
    expect(initial.idxA).toBeLessThan(initial.idxZ);

    // Toggle to descending
    await sortButton.click();
    await expect(nameHeader).toHaveAttribute('aria-sort', 'descending');

    const descOrder = await getRowOrder();
    expect(descOrder.idxZ).toBeLessThan(descOrder.idxA);

    // Toggle back to ascending
    await sortButton.click();
    await expect(nameHeader).toHaveAttribute('aria-sort', 'ascending');

    const ascOrder = await getRowOrder();
    expect(ascOrder.idxA).toBeLessThan(ascOrder.idxZ);
  } finally {
    await deleteSaint(page, saintA);
    await deleteSaint(page, saintZ);
  }
});
