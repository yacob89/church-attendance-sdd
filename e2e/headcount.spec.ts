import { expect, test, type Browser, type Page } from '@playwright/test';
import { format, parseISO } from 'date-fns';
import { graphql, type GraphQLResponse } from './support/graphql';

const adminAuthFile = 'playwright/.auth/admin.json';
const operatorAuthFile = 'playwright/.auth/operator.json';
const viewerAuthFile = 'playwright/.auth/viewer.json';

const CREATE_TYPE = `
  mutation CreateMeetingType($input: CreateMeetingTypeInput!) {
    createMeetingType(input: $input) { id name }
  }
`;

const LIST_TYPES = `
  query ListMeetingTypes($filter: ModelMeetingTypeFilterInput) {
    listMeetingTypes(filter: $filter) { items { id nameKey } }
  }
`;

const CREATE_MEETING = `
  mutation CreateMeeting($input: CreateMeetingInput!) {
    createMeeting(input: $input) { id attendanceMode }
  }
`;

const LIST_MEETINGS = `
  query ListMeetings($filter: ModelMeetingFilterInput) {
    listMeetings(filter: $filter) { items { id meetingTypeId date attendanceMode } }
  }
`;

const GET_HEADCOUNT = `
  query GetMeetingHeadcount($meetingId: ID!) {
    getMeetingHeadcount(meetingId: $meetingId) {
      meetingId
      brothers
      sisters
      confirmedByName
      confirmedAt
    }
  }
`;

const CREATE_HEADCOUNT = `
  mutation CreateMeetingHeadcount($input: CreateMeetingHeadcountInput!) {
    createMeetingHeadcount(input: $input) {
      meetingId
      brothers
      sisters
      confirmedByName
      confirmedAt
    }
  }
`;

const UPDATE_HEADCOUNT = `
  mutation UpdateMeetingHeadcount($input: UpdateMeetingHeadcountInput!) {
    updateMeetingHeadcount(input: $input) {
      meetingId
      brothers
      sisters
      confirmedByName
      confirmedAt
    }
  }
`;

const DELETE_HEADCOUNT = `
  mutation DeleteMeetingHeadcount($input: DeleteMeetingHeadcountInput!) {
    deleteMeetingHeadcount(input: $input) { meetingId }
  }
`;

const DELETE_MEETING = `
  mutation DeleteMeeting($input: DeleteMeetingInput!) {
    deleteMeeting(input: $input) { id }
  }
`;

const DELETE_TYPE = `
  mutation DeleteMeetingType($input: DeleteMeetingTypeInput!) {
    deleteMeetingType(input: $input) { id }
  }
`;

const dateLabel = (date: string) => format(parseISO(date), 'PP');

function expectUnauthorized<T>(
  response: GraphQLResponse<T>,
  field: keyof T,
) {
  expect(response.errors?.length).toBeGreaterThan(0);
  expect(response.errors?.[0]?.message).toMatch(/not authorized|unauthorized/i);
  expect(response.data?.[field]).toBeFalsy();
}

async function openAs(browser: Browser, storageState: string) {
  const context = await browser.newContext({
    storageState,
    baseURL: 'http://localhost:5173',
  });
  const page = await context.newPage();
  await page.goto('/');
  await expect(
    page.getByRole('heading', { name: 'Dashboard', level: 1 }),
  ).toBeVisible({ timeout: 30_000 });
  await page.waitForFunction(() => Boolean(window.__e2e));

  return { context, page };
}

async function createType(page: Page, name: string) {
  const result = await graphql<{ createMeetingType: { id: string } }>(
    page,
    CREATE_TYPE,
    { input: { name, nameKey: name.toLowerCase() } },
  );
  expect(result.errors).toBeUndefined();
  const id = result.data?.createMeetingType.id;
  if (!id) throw new Error('Could not create meeting type fixture.');

  for (let attempt = 0; attempt < 20; attempt += 1) {
    const listed = await graphql<{
      listMeetingTypes: { items: { id: string }[] };
    }>(page, LIST_TYPES, { filter: { nameKey: { eq: name.toLowerCase() } } });
    if ((listed.data?.listMeetingTypes.items ?? []).length > 0) {
      return id;
    }
    await page.waitForTimeout(250);
  }

  return id;
}

async function createHeadcountMeeting(
  page: Page,
  typeId: string,
  date: string,
) {
  const result = await graphql<{ createMeeting: { id: string } }>(
    page,
    CREATE_MEETING,
    { input: { meetingTypeId: typeId, date, attendanceMode: 'HEADCOUNT' } },
  );
  expect(result.errors).toBeUndefined();
  const id = result.data?.createMeeting.id;
  if (!id) throw new Error('Could not create headcount meeting fixture.');
  return id;
}

async function cleanupByType(page: Page, typeId: string) {
  const listed = await graphql<{
    listMeetings: { items: { id: string }[] };
  }>(page, LIST_MEETINGS, { filter: { meetingTypeId: { eq: typeId } } });

  for (const meeting of listed.data?.listMeetings.items ?? []) {
    await graphql(page, DELETE_HEADCOUNT, {
      input: { meetingId: meeting.id },
    }).catch(() => undefined);
    await graphql(page, DELETE_MEETING, {
      input: { id: meeting.id },
    }).catch(() => undefined);
  }

  await graphql(page, DELETE_TYPE, { input: { id: typeId } }).catch(
    () => undefined,
  );
}

test('create a headcount meeting, restore draft across reload, keep confirmed values, and confirm as an operator', async ({
  browser,
}) => {
  test.setTimeout(180_000);

  const run = Date.now();
  const typeName = `E2E Headcount ${run}`;
  const date = '2026-11-05';

  const admin = await openAs(browser, adminAuthFile);
  let typeId: string | undefined;

  try {
    typeId = await createType(admin.page, typeName);

    // Admin creates a Headcount meeting via UI
    await admin.page.goto('/meetings');
    await expect(
      admin.page.getByRole('heading', { name: 'Meetings', level: 1 }),
    ).toBeVisible({ timeout: 30_000 });

    await admin.page.getByTestId('create-meeting').click();
    const dialog = admin.page.getByRole('dialog', { name: 'New meeting' });
    await dialog.locator('#meeting-type').click();
    await admin.page.getByRole('option', { name: typeName, exact: true }).click();
    await dialog.locator('#meeting-date').fill(date);
    await dialog.getByLabel(/Headcount/i).click();
    await dialog.getByRole('button', { name: 'Save meeting' }).click();

    const row = admin.page.getByTestId(`meeting-row-${date}-${typeName}`);
    await expect(row).toBeVisible({ timeout: 30_000 });
    await expect(row).toContainText('Headcount');
    await expect(row).toContainText('Not recorded');

    // Open detail page and navigate to check-in
    await row.getByRole('link', { name: dateLabel(date) }).click();
    await expect(
      admin.page.getByRole('heading', {
        name: `Meeting on ${dateLabel(date)}`,
        level: 1,
      }),
    ).toBeVisible();
    await expect(admin.page.getByTestId('attendance-status')).toHaveText(
      'Not recorded',
    );
    await expect(
      admin.page.getByTestId('attendance-present-list'),
    ).toHaveCount(0);

    await admin.page.getByTestId('open-check-in').click();
    await expect(admin.page.getByTestId('headcount-checkin-view')).toBeVisible({
      timeout: 30_000,
    });
    const meetingUrl = admin.page.url();
    const meetingId = meetingUrl.match(/\/meetings\/([^/]+)\/check-in/)?.[1];
    expect(meetingId).toBeTruthy();

    // No saint list or search appears
    await expect(admin.page.getByTestId('checkin-search')).toHaveCount(0);
    await expect(admin.page.getByTestId('checkin-saint-list')).toHaveCount(0);
    await expect(
      admin.page.getByTestId('headcount-unconfirmed-state'),
    ).toBeVisible();

    // Enter draft numbers without confirming -> reload restores draft
    await admin.page.getByTestId('headcount-brothers-input').fill('25');
    await admin.page.getByTestId('headcount-sisters-input').fill('30');
    await expect(admin.page.getByTestId('headcount-entry-total')).toHaveText(
      '55',
    );
    await expect(admin.page.getByTestId('headcount-draft-status')).toContainText(
      'Not yet confirmed',
    );

    await admin.page.reload();
    await expect(
      admin.page.getByTestId('headcount-brothers-input'),
    ).toHaveValue('25', { timeout: 30_000 });
    await expect(admin.page.getByTestId('headcount-sisters-input')).toHaveValue(
      '30',
    );
    await expect(
      admin.page.getByTestId('headcount-unconfirmed-state'),
    ).toBeVisible();

    // Confirm numbers
    await admin.page.getByTestId('confirm-headcount').click();
    await expect(admin.page.getByTestId('confirmed-brothers')).toHaveText('25');
    await expect(admin.page.getByTestId('confirmed-sisters')).toHaveText('30');
    await expect(admin.page.getByTestId('confirmed-total')).toHaveText('55');
    await expect(admin.page.getByTestId('confirm-headcount')).toBeDisabled();

    // Edit draft after confirmation and reload -> draft restored AND confirmed values kept
    await admin.page.getByTestId('headcount-brothers-input').fill('29');
    await admin.page.reload();
    await expect(
      admin.page.getByTestId('headcount-brothers-input'),
    ).toHaveValue('29', { timeout: 30_000 });
    await expect(admin.page.getByTestId('headcount-sisters-input')).toHaveValue(
      '30',
    );
    await expect(admin.page.getByTestId('confirmed-brothers')).toHaveText('25');
    await expect(admin.page.getByTestId('confirmed-sisters')).toHaveText('30');
    await expect(admin.page.getByTestId('confirmed-total')).toHaveText('55');
    await expect(admin.page.getByTestId('headcount-draft-status')).toContainText(
      'Not yet confirmed',
    );

    // Operator opens the same check-in page and confirms new numbers
    const operator = await openAs(browser, operatorAuthFile);
    try {
      await operator.page.goto(`/meetings/${meetingId}/check-in`);
      await expect(operator.page.getByTestId('confirmed-total')).toHaveText(
        '55',
        { timeout: 30_000 },
      );

      await operator.page.getByTestId('headcount-brothers-input').fill('40');
      await operator.page.getByTestId('headcount-sisters-input').fill('45');
      await operator.page.getByTestId('confirm-headcount').click();

      await expect(operator.page.getByTestId('confirmed-brothers')).toHaveText(
        '40',
      );
      await expect(operator.page.getByTestId('confirmed-sisters')).toHaveText(
        '45',
      );
      await expect(operator.page.getByTestId('confirmed-total')).toHaveText(
        '85',
      );
      await expect(
        operator.page.getByTestId('headcount-attribution'),
      ).toContainText('e2e-operator');
    } finally {
      await operator.context.close();
    }

    // Meeting detail shows updated headcount for VIEWER with no saint list or edit controls
    const viewer = await openAs(browser, viewerAuthFile);
    try {
      await viewer.page.goto(`/meetings/${meetingId}`);
      await expect(viewer.page.getByTestId('attendance-status')).toHaveText(
        'Recorded · 85 total',
        { timeout: 30_000 },
      );
      await expect(
        viewer.page.getByTestId('detail-headcount-brothers'),
      ).toHaveText('40');
      await expect(
        viewer.page.getByTestId('detail-headcount-sisters'),
      ).toHaveText('45');
      await expect(
        viewer.page.getByTestId('detail-headcount-total'),
      ).toHaveText('85');
      await expect(
        viewer.page.getByTestId('attendance-present-list'),
      ).toHaveCount(0);
      await expect(viewer.page.getByTestId('open-check-in')).toHaveCount(0);
    } finally {
      await viewer.context.close();
    }
  } finally {
    if (typeId) {
      await cleanupByType(admin.page, typeId);
    }
    await admin.context.close();
  }
});

test('viewer GraphQL write is rejected, mode change is blocked after recording, deleting meeting removes headcount, and last confirmation wins live across contexts', async ({
  browser,
}) => {
  test.setTimeout(180_000);

  const run = Date.now();
  const typeName = `E2E Headcount Guards ${run}`;
  const date = '2026-11-08';

  const admin = await openAs(browser, adminAuthFile);
  const operator = await openAs(browser, operatorAuthFile);
  const viewer = await openAs(browser, viewerAuthFile);
  let typeId: string | undefined;

  try {
    typeId = await createType(admin.page, typeName);
    const meetingId = await createHeadcountMeeting(admin.page, typeId, date);

    // Open two contexts on the same headcount check-in page
    await admin.page.goto(`/meetings/${meetingId}/check-in`);
    await operator.page.goto(`/meetings/${meetingId}/check-in`);
    await expect(
      admin.page.getByTestId('headcount-brothers-input'),
    ).toBeVisible({ timeout: 30_000 });
    await expect(
      operator.page.getByTestId('headcount-brothers-input'),
    ).toBeVisible({ timeout: 30_000 });

    // Admin confirms first -> Operator sees live update without reload
    await admin.page.getByTestId('headcount-brothers-input').fill('10');
    await admin.page.getByTestId('headcount-sisters-input').fill('15');
    await admin.page.getByTestId('confirm-headcount').click();
    await expect(admin.page.getByTestId('confirmed-total')).toHaveText('25');

    await expect(operator.page.getByTestId('confirmed-total')).toHaveText(
      '25',
      { timeout: 35_000 },
    );

    // Operator confirms second -> last confirmation wins live on Admin's open page
    await operator.page.getByTestId('headcount-brothers-input').fill('20');
    await operator.page.getByTestId('headcount-sisters-input').fill('25');
    await operator.page.getByTestId('confirm-headcount').click();
    await expect(operator.page.getByTestId('confirmed-total')).toHaveText('45');

    await expect(admin.page.getByTestId('confirmed-brothers')).toHaveText(
      '20',
      { timeout: 35_000 },
    );
    await expect(admin.page.getByTestId('confirmed-sisters')).toHaveText('25');
    await expect(admin.page.getByTestId('confirmed-total')).toHaveText('45');
    await expect(admin.page.getByTestId('headcount-attribution')).toContainText(
      'e2e-operator',
    );

    // Viewer GraphQL headcount writes are rejected and leave confirmed values unchanged
    const viewerCreate = await graphql<{
      createMeetingHeadcount: { meetingId: string };
    }>(viewer.page, CREATE_HEADCOUNT, {
      input: {
        meetingId,
        brothers: 999,
        sisters: 999,
        confirmedByName: 'viewer@example.com',
        confirmedAt: new Date().toISOString(),
      },
    });
    expectUnauthorized(viewerCreate, 'createMeetingHeadcount');

    const viewerUpdate = await graphql<{
      updateMeetingHeadcount: { meetingId: string };
    }>(viewer.page, UPDATE_HEADCOUNT, {
      input: {
        meetingId,
        brothers: 999,
        sisters: 999,
        confirmedByName: 'viewer@example.com',
        confirmedAt: new Date().toISOString(),
      },
    });
    expectUnauthorized(viewerUpdate, 'updateMeetingHeadcount');

    const afterViewer = await graphql<{
      getMeetingHeadcount: { brothers: number; sisters: number } | null;
    }>(admin.page, GET_HEADCOUNT, { meetingId });
    expect(afterViewer.errors).toBeUndefined();
    expect(afterViewer.data?.getMeetingHeadcount).toMatchObject({
      brothers: 20,
      sisters: 25,
    });

    // Mode change is blocked once a headcount is confirmed
    await admin.page.goto(`/meetings/${meetingId}`);
    await expect(admin.page.getByTestId('attendance-status')).toHaveText(
      'Recorded · 45 total',
      { timeout: 30_000 },
    );
    await admin.page.getByRole('button', { name: 'Edit' }).click();
    const editDialog = admin.page.getByRole('dialog', { name: 'Edit meeting' });
    await editDialog.getByLabel(/Named/i).click();
    await editDialog.getByRole('button', { name: 'Save meeting' }).click();
    await expect(editDialog).toContainText(
      'Clear the recorded attendance first.',
    );
    await editDialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(editDialog).toHaveCount(0);

    // Deleting the headcount meeting also removes its MeetingHeadcount row
    await admin.page.getByRole('button', { name: 'Delete' }).click();
    await admin.page
      .getByRole('alertdialog')
      .getByRole('button', { name: 'Delete' })
      .click();
    await expect(admin.page).toHaveURL('/meetings', { timeout: 30_000 });

    const afterDelete = await graphql<{
      getMeetingHeadcount: { meetingId: string } | null;
    }>(admin.page, GET_HEADCOUNT, { meetingId });
    expect(afterDelete.errors).toBeUndefined();
    expect(afterDelete.data?.getMeetingHeadcount).toBeNull();
  } finally {
    await viewer.context.close();
    await operator.context.close();
    if (typeId) {
      await cleanupByType(admin.page, typeId);
    }
    await admin.context.close();
  }
});
