import { expect, test, type Browser, type Page } from '@playwright/test';
import { graphql } from './support/graphql';

const adminAuthFile = 'playwright/.auth/admin.json';
const viewerAuthFile = 'playwright/.auth/viewer.json';

const LIST_TYPES = `
  query ListMeetingTypes($filter: ModelMeetingTypeFilterInput) {
    listMeetingTypes(filter: $filter) {
      items {
        id
        name
        nameKey
      }
    }
  }
`;

const CREATE_MEETING = `
  mutation CreateMeeting($input: CreateMeetingInput!) {
    createMeeting(input: $input) {
      id
    }
  }
`;

const LIST_MEETINGS = `
  query ListMeetings($filter: ModelMeetingFilterInput) {
    listMeetings(filter: $filter) {
      items {
        id
        meetingTypeId
      }
    }
  }
`;

const DELETE_MEETING = `
  mutation DeleteMeeting($input: DeleteMeetingInput!) {
    deleteMeeting(input: $input) {
      id
    }
  }
`;

async function openAs(browser: Browser, storageState: string) {
  const context = await browser.newContext({
    storageState,
    baseURL: 'http://localhost:5173',
  });
  const page = await context.newPage();
  await page.goto('/meeting-types');
  await expect(
    page.getByRole('heading', { name: 'Meeting Types', level: 1 }),
  ).toBeVisible({ timeout: 30_000 });

  return { context, page };
}

async function createMeetingType(
  page: Page,
  name: string,
  description?: string,
) {
  await page.getByTestId('create-meeting-type').click();
  const dialog = page.getByRole('dialog', { name: 'New meeting type' });
  await dialog.getByLabel('Name', { exact: true }).fill(name);
  if (description) {
    await dialog.getByLabel('Description (optional)').fill(description);
  }
  await dialog.getByRole('button', { name: 'Save meeting type' }).click();

  await expect(dialog).toHaveCount(0);
  await expect(page.getByTestId(`meeting-type-row-${name}`)).toBeVisible();
}

async function deleteMeetingType(page: Page, name: string) {
  await page.goto('/meeting-types');
  const row = page.getByTestId(`meeting-type-row-${name}`);
  await row.waitFor({ state: 'visible', timeout: 10_000 }).catch(() => undefined);
  if (!(await row.count())) {
    return;
  }

  await page.getByRole('button', { name: `Delete ${name}` }).click();
  await page
    .getByRole('alertdialog')
    .getByRole('button', { name: 'Delete' })
    .click();
  await expect(row).toHaveCount(0);
}

async function waitForMeeting(page: Page, typeId: string) {
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const listed = await graphql<{
      listMeetings: { items: { id: string }[] };
    }>(page, LIST_MEETINGS, {
      filter: { meetingTypeId: { eq: typeId } },
    });

    if ((listed.data?.listMeetings.items ?? []).length > 0) {
      return;
    }

    await new Promise((resolve) => setTimeout(resolve, 250));
  }

  throw new Error('The meeting did not become visible in time.');
}

test('admin can create, edit, retire, reactivate, and delete a type', async ({
  page,
}) => {
  const name = `E2E Type ${Date.now()}`;
  const renamed = `${name} Renamed`;

  await page.goto('/meeting-types');
  await expect(
    page.getByRole('heading', { name: 'Meeting Types', level: 1 }),
  ).toBeVisible({ timeout: 30_000 });

  await createMeetingType(page, name, 'Created by the E2E suite');
  await expect(page.getByTestId(`meeting-type-row-${name}`)).toContainText(
    'Created by the E2E suite',
  );

  await page.getByRole('button', { name: `Edit ${name}` }).click();
  const editDialog = page.getByRole('dialog', { name: 'Edit meeting type' });
  await editDialog.getByLabel('Name', { exact: true }).fill(renamed);
  await editDialog.getByRole('button', { name: 'Save meeting type' }).click();

  const renamedRow = page.getByTestId(`meeting-type-row-${renamed}`);
  await expect(renamedRow).toBeVisible();

  await page.getByRole('button', { name: `Retire ${renamed}` }).click();
  await expect(renamedRow).toContainText('Retired');

  await page
    .getByRole('button', { name: `Reactivate ${renamed}` })
    .click();
  await expect(renamedRow).toContainText('Active');

  await page.getByRole('button', { name: `Delete ${renamed}` }).click();
  await page
    .getByRole('alertdialog')
    .getByRole('button', { name: 'Delete' })
    .click();
  await expect(renamedRow).toHaveCount(0);
});

test('a type used by a meeting cannot be deleted and offers retirement', async ({
  page,
}) => {
  const name = `E2E Guarded Type ${Date.now()}`;
  const nameKey = name.toLowerCase();

  await page.goto('/meeting-types');
  await createMeetingType(page, name);

  const listed = await graphql<{
    listMeetingTypes: { items: { id: string; nameKey: string }[] };
  }>(page, LIST_TYPES, { filter: { nameKey: { eq: nameKey } } });

  const typeId = listed.data?.listMeetingTypes.items[0]?.id;
  if (!typeId) {
    throw new Error('The meeting type was not found after creation.');
  }

  const created = await graphql<{ createMeeting: { id: string } }>(
    page,
    CREATE_MEETING,
    { input: { meetingTypeId: typeId, date: '2026-01-15' } },
  );
  expect(created.errors).toBeUndefined();
  const meetingId = created.data?.createMeeting.id;
  expect(meetingId).toBeTruthy();
  await waitForMeeting(page, typeId);

  await page.getByRole('button', { name: `Delete ${name}` }).click();
  const alert = page.getByRole('alertdialog');
  await alert.getByRole('button', { name: 'Delete' }).click();
  await expect(alert).toContainText(
    'This meeting type is used by at least one meeting. Retire it instead.',
  );
  await expect(
    alert.getByRole('button', { name: 'Retire instead' }),
  ).toBeVisible();
  await alert.getByRole('button', { name: 'Cancel' }).click();

  if (meetingId) {
    const removed = await graphql(page, DELETE_MEETING, {
      input: { id: meetingId },
    });
    expect(removed.errors).toBeUndefined();
  }

  await deleteMeetingType(page, name);
});

test('viewer can browse meeting types without management controls', async ({
  browser,
}) => {
  const name = `E2E Viewer Type ${Date.now()}`;
  const admin = await openAs(browser, adminAuthFile);

  try {
    await createMeetingType(admin.page, name);

    const viewer = await openAs(browser, viewerAuthFile);
    try {
      const row = viewer.page.getByTestId(`meeting-type-row-${name}`);
      await expect(row).toBeVisible();

      await expect(
        viewer.page.getByTestId('create-meeting-type'),
      ).toHaveCount(0);
      await expect(
        viewer.page.getByRole('button', { name: `Edit ${name}` }),
      ).toHaveCount(0);
      await expect(
        viewer.page.getByRole('button', { name: `Retire ${name}` }),
      ).toHaveCount(0);
      await expect(
        viewer.page.getByRole('button', { name: `Delete ${name}` }),
      ).toHaveCount(0);
    } finally {
      await viewer.context.close();
    }

    await deleteMeetingType(admin.page, name);
  } finally {
    await admin.context.close();
  }
});

test('user can sort meeting types by name ascending and descending', async ({
  page,
}) => {
  const run = Date.now();
  const typeA = `Alpha Type ${run}`;
  const typeZ = `Omega Type ${run}`;

  await page.goto('/meeting-types');
  await expect(
    page.getByRole('heading', { name: 'Meeting Types', level: 1 }),
  ).toBeVisible({ timeout: 30_000 });

  await createMeetingType(page, typeA);
  await createMeetingType(page, typeZ);

  try {
    const nameHeader = page.getByRole('columnheader', { name: 'Name' });
    const sortButton = page.getByRole('button', { name: 'Name' });
    await expect(nameHeader).toHaveAttribute('aria-sort', 'ascending');

    const rowA = page.getByTestId(`meeting-type-row-${typeA}`);
    const rowZ = page.getByTestId(`meeting-type-row-${typeZ}`);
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
    await deleteMeetingType(page, typeA);
    await deleteMeetingType(page, typeZ);
  }
});
