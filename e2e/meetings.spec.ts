import { expect, test, type Browser, type Page } from '@playwright/test';
import { format, parseISO } from 'date-fns';
import { graphql } from './support/graphql';

const adminAuthFile = 'playwright/.auth/admin.json';
const viewerAuthFile = 'playwright/.auth/viewer.json';

const CREATE_TYPE = `
  mutation CreateMeetingType($input: CreateMeetingTypeInput!) {
    createMeetingType(input: $input) {
      id
      name
    }
  }
`;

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

const LIST_MEETINGS = `
  query ListMeetings($filter: ModelMeetingFilterInput) {
    listMeetings(filter: $filter) {
      items {
        id
        meetingTypeId
        date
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

const DELETE_MEETING = `
  mutation DeleteMeeting($input: DeleteMeetingInput!) {
    deleteMeeting(input: $input) {
      id
    }
  }
`;

const DELETE_TYPE = `
  mutation DeleteMeetingType($input: DeleteMeetingTypeInput!) {
    deleteMeetingType(input: $input) {
      id
    }
  }
`;

const dateLabel = (date: string) => format(parseISO(date), 'PP');

async function openAs(browser: Browser, storageState: string, path: string) {
  const context = await browser.newContext({
    storageState,
    baseURL: 'http://localhost:5173',
  });
  const page = await context.newPage();
  await page.goto(path);

  return { context, page };
}

async function createMeetingTypeViaApi(page: Page, name: string) {
  const result = await graphql<{
    createMeetingType: { id: string; name: string };
  }>(page, CREATE_TYPE, {
    input: { name, nameKey: name.toLowerCase() },
  });

  expect(result.errors).toBeUndefined();
  const id = result.data?.createMeetingType.id;
  if (!id) {
    throw new Error('Could not create the meeting type fixture.');
  }

  return id;
}

async function cleanupMeetingType(
  page: Page,
  typeId: string,
  meetingId?: string,
) {
  const listed = await graphql<{
    listMeetings: { items: { id: string }[] };
  }>(page, LIST_MEETINGS, {
    filter: { meetingTypeId: { eq: typeId } },
  });

  for (const meeting of listed.data?.listMeetings.items ?? []) {
    await graphql(page, DELETE_MEETING, { input: { id: meeting.id } });
  }

  if (meetingId) {
    await graphql(page, DELETE_MEETING, { input: { id: meetingId } });
  }
  await graphql(page, DELETE_TYPE, { input: { id: typeId } });
}

async function waitForType(page: Page, nameKey: string) {
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const listed = await graphql<{
      listMeetingTypes: { items: { id: string }[] };
    }>(page, LIST_TYPES, { filter: { nameKey: { eq: nameKey } } });

    if ((listed.data?.listMeetingTypes.items ?? []).length > 0) {
      return;
    }

    await page.waitForTimeout(250);
  }

  throw new Error('The meeting type did not become visible in time.');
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

    await page.waitForTimeout(250);
  }

  throw new Error('The meeting did not become visible in time.');
}

async function chooseSelectOption(
  page: Page,
  triggerSelector: string,
  optionName: string,
) {
  await page.locator(triggerSelector).click();
  await page.getByRole('option', { name: optionName, exact: true }).click();
}

test('admin can create, filter, edit, and delete a meeting', async ({ page }) => {
  const run = Date.now();
  const typeName = `E2E Meeting Type ${run}`;
  const date = '2026-07-15';
  const editedDate = '2026-08-20';

  await page.goto('/');
  await expect(
    page.getByRole('heading', { name: 'Dashboard', level: 1 }),
  ).toBeVisible({ timeout: 30_000 });

  const typeId = await createMeetingTypeViaApi(page, typeName);

  try {
    await waitForType(page, typeName.toLowerCase());
    await page.goto('/meetings');
    await expect(
      page.getByRole('heading', { name: 'Meetings', level: 1 }),
    ).toBeVisible({ timeout: 30_000 });

    await page.getByTestId('create-meeting').click();
    const dialog = page.getByRole('dialog', { name: 'New meeting' });
    await chooseSelectOption(page, '#meeting-type', typeName);
    await dialog.locator('#meeting-date').fill(date);
    await dialog
      .getByLabel('Notes (optional)')
      .fill('Created by the E2E suite');
    await dialog.getByRole('button', { name: 'Save meeting' }).click();

    const row = page.getByTestId(`meeting-row-${date}-${typeName}`);
    await expect(row).toBeVisible();
    await expect(row).toContainText('Created by the E2E suite');
    await expect(row).toContainText('Not recorded');

    await chooseSelectOption(page, '#meeting-type-filter', typeName);
    await expect(row).toBeVisible();

    await page.locator('#meeting-from').fill(date);
    await page.locator('#meeting-to').fill(date);
    await expect(row).toBeVisible();

    await page.locator('#meeting-from').fill('2026-09-01');
    await expect(
      page.getByText('No meetings match the current filters.'),
    ).toBeVisible();
    await page.getByRole('button', { name: 'Clear filters' }).first().click();
    await expect(row).toBeVisible();

    await page
      .getByRole('button', { name: `Edit meeting ${dateLabel(date)}` })
      .click();
    const editDialog = page.getByRole('dialog', { name: 'Edit meeting' });
    await editDialog.locator('#meeting-date').fill(editedDate);
    await editDialog.getByRole('button', { name: 'Save meeting' }).click();

    const editedRow = page.getByTestId(
      `meeting-row-${editedDate}-${typeName}`,
    );
    await expect(editedRow).toBeVisible();

    await page
      .getByRole('button', {
        name: `Delete meeting ${dateLabel(editedDate)}`,
      })
      .click();
    await page
      .getByRole('alertdialog')
      .getByRole('button', { name: 'Delete' })
      .click();
    await expect(editedRow).toHaveCount(0);
  } finally {
    await cleanupMeetingType(page, typeId);
  }
});

test('viewer can browse meetings without management controls', async ({
  browser,
}) => {
  const run = Date.now();
  const typeName = `E2E Viewer Meeting Type ${run}`;
  const date = '2026-09-10';

  const admin = await openAs(browser, adminAuthFile, '/');
  await expect(
    admin.page.getByRole('heading', { name: 'Dashboard', level: 1 }),
  ).toBeVisible({ timeout: 30_000 });

  const typeId = await createMeetingTypeViaApi(admin.page, typeName);
  const created = await graphql<{ createMeeting: { id: string } }>(
    admin.page,
    CREATE_MEETING,
    { input: { meetingTypeId: typeId, date } },
  );
  const meetingId = created.data?.createMeeting.id;

  try {
    await waitForMeeting(admin.page, typeId);

    const viewer = await openAs(browser, viewerAuthFile, '/meetings');
    try {
      const row = viewer.page.getByTestId(`meeting-row-${date}-${typeName}`);
      await expect(row).toBeVisible();

      await expect(viewer.page.getByTestId('create-meeting')).toHaveCount(0);
      await expect(
        viewer.page.getByRole('button', {
          name: `Edit meeting ${dateLabel(date)}`,
        }),
      ).toHaveCount(0);
      await expect(
        viewer.page.getByRole('button', {
          name: `Delete meeting ${dateLabel(date)}`,
        }),
      ).toHaveCount(0);

      await viewer.page
        .getByRole('link', { name: dateLabel(date) })
        .click();
      await expect(
        viewer.page.getByRole('heading', {
          name: `Meeting on ${dateLabel(date)}`,
          level: 1,
        }),
      ).toBeVisible();
      await expect(
        viewer.page.getByRole('button', { name: 'Edit' }),
      ).toHaveCount(0);
    } finally {
      await viewer.context.close();
    }
  } finally {
    await cleanupMeetingType(admin.page, typeId, meetingId);
    await admin.context.close();
  }
});

test('user can sort meetings by date descending and ascending', async ({
  page,
}) => {
  const run = Date.now();
  const typeName = `E2E Sort Type ${run}`;
  const dateOlder = '2026-05-01';
  const dateNewer = '2026-05-15';

  await page.goto('/');
  await expect(
    page.getByRole('heading', { name: 'Dashboard', level: 1 }),
  ).toBeVisible({ timeout: 30_000 });

  const typeId = await createMeetingTypeViaApi(page, typeName);
  let meetingId1: string | undefined;
  let meetingId2: string | undefined;

  try {
    const created1 = await graphql<{ createMeeting: { id: string } }>(
      page,
      CREATE_MEETING,
      { input: { meetingTypeId: typeId, date: dateOlder } },
    );
    meetingId1 = created1.data?.createMeeting.id;

    const created2 = await graphql<{ createMeeting: { id: string } }>(
      page,
      CREATE_MEETING,
      { input: { meetingTypeId: typeId, date: dateNewer } },
    );
    meetingId2 = created2.data?.createMeeting.id;

    await waitForMeeting(page, typeId);

    await page.goto('/meetings');
    await expect(
      page.getByRole('heading', { name: 'Meetings', level: 1 }),
    ).toBeVisible({ timeout: 30_000 });

    await chooseSelectOption(page, '#meeting-type-filter', typeName);

    const dateHeader = page.getByRole('columnheader', { name: 'Date' });
    const sortButton = page.getByRole('button', { name: 'Date' });
    await expect(dateHeader).toHaveAttribute('aria-sort', 'descending');

    const rowOlder = page.getByTestId(`meeting-row-${dateOlder}-${typeName}`);
    const rowNewer = page.getByTestId(`meeting-row-${dateNewer}-${typeName}`);
    await expect(rowOlder).toBeVisible();
    await expect(rowNewer).toBeVisible();

    const getRowOrder = async () => {
      const idxOlder = await rowOlder.evaluate((node) =>
        Array.from(node.parentElement?.children ?? []).indexOf(node),
      );
      const idxNewer = await rowNewer.evaluate((node) =>
        Array.from(node.parentElement?.children ?? []).indexOf(node),
      );
      return { idxOlder, idxNewer };
    };

    // Default descending: newer date first
    const initial = await getRowOrder();
    expect(initial.idxNewer).toBeLessThan(initial.idxOlder);

    // Toggle to ascending: older date first
    await sortButton.click();
    await expect(dateHeader).toHaveAttribute('aria-sort', 'ascending');

    const ascOrder = await getRowOrder();
    expect(ascOrder.idxOlder).toBeLessThan(ascOrder.idxNewer);

    // Toggle back to descending
    await sortButton.click();
    await expect(dateHeader).toHaveAttribute('aria-sort', 'descending');

    const descOrder = await getRowOrder();
    expect(descOrder.idxNewer).toBeLessThan(descOrder.idxOlder);
  } finally {
    if (meetingId1) {
      await graphql(page, DELETE_MEETING, { input: { id: meetingId1 } }).catch(
        () => undefined,
      );
    }
    if (meetingId2) {
      await graphql(page, DELETE_MEETING, { input: { id: meetingId2 } }).catch(
        () => undefined,
      );
    }
    await cleanupMeetingType(page, typeId);
  }
});
