import { expect, test, type Browser, type Locator, type Page } from '@playwright/test';
import { format, parseISO } from 'date-fns';
import { graphql } from './support/graphql';

const adminAuthFile = 'playwright/.auth/admin.json';
const viewerAuthFile = 'playwright/.auth/viewer.json';

const CREATE_TYPE = `
  mutation CreateMeetingType($input: CreateMeetingTypeInput!) {
    createMeetingType(input: $input) { id name }
  }
`;

const CREATE_MEETING = `
  mutation CreateMeeting($input: CreateMeetingInput!) {
    createMeeting(input: $input) { id }
  }
`;

const UPDATE_MEETING = `
  mutation UpdateMeeting($input: UpdateMeetingInput!) {
    updateMeeting(input: $input) { id }
  }
`;

const CREATE_SAINT = `
  mutation CreateSaint($input: CreateSaintInput!) {
    createSaint(input: $input) { id firstName lastName isActive }
  }
`;

const UPDATE_SAINT = `
  mutation UpdateSaint($input: UpdateSaintInput!) {
    updateSaint(input: $input) { id isActive }
  }
`;

const CREATE_ATTENDANCE = `
  mutation CreateAttendance($input: CreateAttendanceInput!) {
    createAttendance(input: $input) { id }
  }
`;

const LIST_ATTENDANCE = `
  query ListAttendances($filter: ModelAttendanceFilterInput) {
    listAttendances(filter: $filter) { items { id saintId } }
  }
`;

const DELETE_ATTENDANCE = `
  mutation DeleteAttendance($input: DeleteAttendanceInput!) {
    deleteAttendance(input: $input) { id }
  }
`;

const DELETE_MEETING = `
  mutation DeleteMeeting($input: DeleteMeetingInput!) {
    deleteMeeting(input: $input) { id }
  }
`;

const DELETE_SAINT = `
  mutation DeleteSaint($input: DeleteSaintInput!) {
    deleteSaint(input: $input) { id }
  }
`;

const DELETE_TYPE = `
  mutation DeleteMeetingType($input: DeleteMeetingTypeInput!) {
    deleteMeetingType(input: $input) { id }
  }
`;

const dateLabel = (date: string) => format(parseISO(date), 'PP');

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
  const result = await graphql<{
    createMeetingType: { id: string };
  }>(page, CREATE_TYPE, {
    input: { name, nameKey: name.toLowerCase() },
  });

  expect(result.errors).toBeUndefined();
  const id = result.data?.createMeetingType.id;
  if (!id) throw new Error('Could not create the meeting type fixture.');
  return id;
}

async function createSaint(
  page: Page,
  data: { firstName: string; lastName: string; isActive?: boolean },
) {
  const result = await graphql<{
    createSaint: { id: string; firstName: string; lastName: string };
  }>(page, CREATE_SAINT, { input: data });

  expect(result.errors).toBeUndefined();
  const id = result.data?.createSaint.id;
  if (!id) throw new Error('Could not create the saint fixture.');
  return id;
}

async function createMeeting(page: Page, typeId: string, date: string) {
  const result = await graphql<{ createMeeting: { id: string } }>(
    page,
    CREATE_MEETING,
    { input: { meetingTypeId: typeId, date } },
  );

  expect(result.errors).toBeUndefined();
  const id = result.data?.createMeeting.id;
  if (!id) throw new Error('Could not create the meeting fixture.');
  return id;
}

async function seedAttendance(
  page: Page,
  meetingId: string,
  saintIds: string[],
) {
  for (const saintId of saintIds) {
    const result = await graphql(page, CREATE_ATTENDANCE, {
      input: {
        meetingId,
        saintId,
        pairKey: `${meetingId}#${saintId}`,
      },
    });
    expect(result.errors).toBeUndefined();
  }

  const result = await graphql(page, UPDATE_MEETING, {
    input: {
      id: meetingId,
      attendanceRecordedAt: new Date().toISOString(),
    },
  });
  expect(result.errors).toBeUndefined();
}

async function waitForAttendanceRows(
  page: Page,
  meetingId: string,
  count: number,
) {
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const listed = await graphql<{
      listAttendances: { items: { id: string }[] };
    }>(page, LIST_ATTENDANCE, {
      filter: { meetingId: { eq: meetingId } },
    });

    if ((listed.data?.listAttendances.items ?? []).length >= count) {
      return;
    }

    await page.waitForTimeout(250);
  }

  throw new Error('Attendance rows did not become visible in time.');
}

async function waitForSaintAttendance(
  page: Page,
  saintId: string,
  count: number,
) {
  for (let attempt = 0; attempt < 40; attempt += 1) {
    const listed = await graphql<{
      listAttendances: { items: { id: string }[] };
    }>(page, LIST_ATTENDANCE, {
      filter: { saintId: { eq: saintId } },
    });

    if ((listed.data?.listAttendances.items ?? []).length >= count) {
      return;
    }

    await page.waitForTimeout(250);
  }

  throw new Error('Saint attendance did not become visible in time.');
}

async function cleanup(
  page: Page,
  fixtures: {
    meetingId?: string;
    typeId?: string;
    saintIds?: string[];
  },
) {
  if (fixtures.meetingId) {
    const listed = await graphql<{
      listAttendances: { items: { id: string }[] };
    }>(page, LIST_ATTENDANCE, {
      filter: { meetingId: { eq: fixtures.meetingId } },
    });

    for (const row of listed.data?.listAttendances.items ?? []) {
      await graphql(page, DELETE_ATTENDANCE, { input: { id: row.id } });
    }

    await graphql(page, DELETE_MEETING, {
      input: { id: fixtures.meetingId },
    });
  }

  for (const saintId of fixtures.saintIds ?? []) {
    await graphql(page, DELETE_SAINT, { input: { id: saintId } });
  }

  if (fixtures.typeId) {
    await graphql(page, DELETE_TYPE, { input: { id: fixtures.typeId } });
  }
}

async function openAttendanceDialog(
  page: Page,
  title: 'Record attendance' | 'Edit attendance',
) {
  await page.getByTestId('record-attendance').click();
  const dialog = page.getByRole('dialog', { name: title });
  await expect(dialog).toBeVisible();
  return dialog;
}

async function saveAttendance(dialog: Locator) {
  await dialog.getByRole('button', { name: 'Save attendance' }).click();
  await expect(dialog).toHaveCount(0);
}

test('admin records, edits, zeroes, and preserves attendance history', async ({
  page,
}) => {
  test.setTimeout(180_000);

  const run = Date.now();
  const typeName = `E2E Attendance Type ${run}`;
  const date = '2026-10-11';
  const ada = `Ada Lovelace ${run}`;
  const grace = `Grace Hopper ${run}`;
  const ruth = `Ruth Bell ${run}`;

  let typeId: string | undefined;
  let meetingId: string | undefined;
  const saintIds: string[] = [];

  await page.goto('/');
  await expect(
    page.getByRole('heading', { name: 'Dashboard', level: 1 }),
  ).toBeVisible({ timeout: 30_000 });
  await page.waitForFunction(() => Boolean(window.__e2e));

  try {
    typeId = await createType(page, typeName);

    const adaId = await createSaint(page, {
      firstName: 'Ada',
      lastName: `Lovelace ${run}`,
    });
    const graceId = await createSaint(page, {
      firstName: 'Grace',
      lastName: `Hopper ${run}`,
    });
    const ruthId = await createSaint(page, {
      firstName: 'Ruth',
      lastName: `Bell ${run}`,
    });
    saintIds.push(adaId, graceId, ruthId);

    meetingId = await createMeeting(page, typeId, date);

    await page.goto(`/meetings/${meetingId}`);
    await expect(
      page.getByRole('heading', {
        name: `Meeting on ${dateLabel(date)}`,
        level: 1,
      }),
    ).toBeVisible({ timeout: 30_000 });
    await expect(page.getByTestId('attendance-status')).toHaveText(
      'Not recorded',
    );

    let dialog = await openAttendanceDialog(page, 'Record attendance');
    await dialog.getByRole('button', { name: `Mark present ${ada}` }).click();
    await dialog.getByRole('button', { name: `Mark present ${grace}` }).click();
    await saveAttendance(dialog);

    await expect(page.getByTestId('attendance-status')).toHaveText(
      'Recorded · 2 present',
    );
    await expect(page.getByTestId(`present-saint-${ada}`)).toBeVisible();
    await expect(page.getByTestId(`present-saint-${grace}`)).toBeVisible();

    dialog = await openAttendanceDialog(page, 'Edit attendance');
    await dialog.getByRole('button', { name: `Mark absent ${grace}` }).click();
    await dialog.getByRole('button', { name: `Mark present ${ruth}` }).click();
    await saveAttendance(dialog);

    await expect(page.getByTestId('attendance-status')).toHaveText(
      'Recorded · 2 present',
    );
    await expect(page.getByTestId(`present-saint-${ada}`)).toBeVisible();
    await expect(page.getByTestId(`present-saint-${ruth}`)).toBeVisible();
    await expect(page.getByTestId(`present-saint-${grace}`)).toHaveCount(0);

    dialog = await openAttendanceDialog(page, 'Edit attendance');
    await dialog.getByRole('button', { name: `Mark absent ${ada}` }).click();
    await dialog.getByRole('button', { name: `Mark absent ${ruth}` }).click();
    await saveAttendance(dialog);

    await expect(page.getByTestId('attendance-status')).toHaveText(
      'Recorded · 0 present',
    );
    await expect(
      page.getByText('No one was recorded present.'),
    ).toBeVisible();

    dialog = await openAttendanceDialog(page, 'Edit attendance');
    await dialog.getByRole('button', { name: `Mark present ${ada}` }).click();
    await dialog.getByRole('button', { name: `Mark present ${grace}` }).click();
    await saveAttendance(dialog);
    await expect(page.getByTestId('attendance-status')).toHaveText(
      'Recorded · 2 present',
    );

    const archived = await graphql(page, UPDATE_SAINT, {
      input: { id: graceId, isActive: false },
    });
    expect(archived.errors).toBeUndefined();

    await page.reload();
    await expect(
      page.getByRole('heading', {
        name: `Meeting on ${dateLabel(date)}`,
        level: 1,
      }),
    ).toBeVisible({ timeout: 30_000 });

    const archivedPresent = page.getByTestId(`present-saint-${grace}`);
    await expect(archivedPresent).toBeVisible();
    await expect(archivedPresent).toContainText('Archived');

    dialog = await openAttendanceDialog(page, 'Edit attendance');
    await expect(
      dialog.getByRole('button', { name: `Mark present ${grace}` }),
    ).toHaveCount(0);
    await expect(
      dialog.getByRole('button', { name: `Mark absent ${grace}` }),
    ).toHaveCount(0);
    await dialog.getByRole('button', { name: 'Cancel' }).click();

    await page.goto('/meetings');
    const listRow = page.getByTestId(`meeting-row-${date}-${typeName}`);
    await expect(listRow).toContainText('Recorded · 2 present');

    await waitForSaintAttendance(page, graceId, 1);

    await page.goto('/saints');
    await page.getByRole('button', { name: `Delete ${grace}` }).click();
    const guard = page.getByRole('alertdialog');
    await guard.getByRole('button', { name: 'Delete' }).click();
    await expect(guard).toContainText(
      `${grace} has attendance history. Archive this saint instead.`,
      { timeout: 45_000 },
    );
    await expect(
      guard.getByRole('button', { name: 'Archive instead' }),
    ).toBeVisible({ timeout: 45_000 });
    await guard.getByRole('button', { name: 'Cancel' }).click();
    await expect(page.getByTestId(`saint-row-${grace}`)).toBeVisible();
  } finally {
    await cleanup(page, { meetingId, typeId, saintIds });
  }
});

test('viewer sees attendance history without recording controls', async ({
  browser,
}) => {
  test.setTimeout(120_000);

  const run = Date.now();
  const typeName = `E2E Viewer Attendance Type ${run}`;
  const date = '2026-10-18';
  const ada = `Ada Viewer ${run}`;
  const grace = `Grace Viewer ${run}`;

  const admin = await openAs(browser, adminAuthFile);
  let typeId: string | undefined;
  let meetingId: string | undefined;
  const saintIds: string[] = [];

  try {
    typeId = await createType(admin.page, typeName);
    const adaId = await createSaint(admin.page, {
      firstName: 'Ada',
      lastName: `Viewer ${run}`,
    });
    const graceId = await createSaint(admin.page, {
      firstName: 'Grace',
      lastName: `Viewer ${run}`,
    });
    saintIds.push(adaId, graceId);
    meetingId = await createMeeting(admin.page, typeId, date);
    await seedAttendance(admin.page, meetingId, [adaId, graceId]);
    await waitForAttendanceRows(admin.page, meetingId, 2);

    const viewerContext = await browser.newContext({
      storageState: viewerAuthFile,
      baseURL: 'http://localhost:5173',
    });
    const viewer = await viewerContext.newPage();

    try {
      await viewer.goto(`/meetings/${meetingId}`);
      await expect(
        viewer.getByRole('heading', {
          name: `Meeting on ${dateLabel(date)}`,
          level: 1,
        }),
      ).toBeVisible({ timeout: 30_000 });

      await expect(viewer.getByTestId('attendance-status')).toHaveText(
        'Recorded · 2 present',
      );
      await expect(viewer.getByTestId(`present-saint-${ada}`)).toBeVisible();
      await expect(viewer.getByTestId(`present-saint-${grace}`)).toBeVisible();
      await expect(viewer.getByTestId('record-attendance')).toHaveCount(0);
      await expect(
        viewer.getByRole('button', { name: 'Edit' }),
      ).toHaveCount(0);

      await viewer.goto('/meetings');
      await expect(
        viewer.getByTestId(`meeting-row-${date}-${typeName}`),
      ).toContainText('Recorded · 2 present');
    } finally {
      await viewerContext.close();
    }
  } finally {
    await cleanup(admin.page, { meetingId, typeId, saintIds });
    await admin.context.close();
  }
});
