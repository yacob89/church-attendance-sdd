import { expect, test, type Browser, type Page } from '@playwright/test';
import { graphql } from './support/graphql';

const adminAuthFile = 'playwright/.auth/admin.json';
const viewerAuthFile = 'playwright/.auth/viewer.json';

const CREATE_TYPE = `
  mutation CreateMeetingType($input: CreateMeetingTypeInput!) {
    createMeetingType(input: $input) { id name }
  }
`;

const CREATE_SAINT = `
  mutation CreateSaint($input: CreateSaintInput!) {
    createSaint(input: $input) { id firstName lastName }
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

const CREATE_ATTENDANCE = `
  mutation CreateAttendance($input: CreateAttendanceInput!) {
    createAttendance(input: $input) { id }
  }
`;

const GET_MEETING = `
  query GetMeeting($id: ID!) {
    getMeeting(id: $id) { id attendanceRecordedAt }
  }
`;

const LIST_ATTENDANCES = `
  query ListAttendances($filter: ModelAttendanceFilterInput) {
    listAttendances(filter: $filter) { items { id meetingId saintId } }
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

type Fixtures = {
  typeAId: string;
  typeBId: string;
  saintIds: string[];
  meetingIds: string[];
  m1: string;
  m2: string;
  m4: string;
};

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
  if (!id) throw new Error('Could not create the meeting type fixture.');
  return id;
}

async function createSaint(
  page: Page,
  firstName: string,
  lastName: string,
) {
  const result = await graphql<{ createSaint: { id: string } }>(
    page,
    CREATE_SAINT,
    { input: { firstName, lastName } },
  );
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

async function markRecorded(page: Page, meetingId: string) {
  const result = await graphql(page, UPDATE_MEETING, {
    input: {
      id: meetingId,
      attendanceRecordedAt: new Date().toISOString(),
    },
  });
  expect(result.errors).toBeUndefined();
}

async function addAttendance(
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
}

async function waitForMeeting(page: Page, meetingId: string) {
  for (let attempt = 0; attempt < 40; attempt += 1) {
    const result = await graphql<{ getMeeting: { id: string } | null }>(
      page,
      GET_MEETING,
      { id: meetingId },
    );

    if (result.data?.getMeeting) {
      return;
    }

    await page.waitForTimeout(250);
  }

  throw new Error('The meeting did not become visible in time.');
}

async function waitForAttendance(
  page: Page,
  meetingId: string,
  count: number,
) {
  for (let attempt = 0; attempt < 40; attempt += 1) {
    const result = await graphql<{
      listAttendances: { items: { id: string }[] };
    }>(page, LIST_ATTENDANCES, {
      filter: { meetingId: { eq: meetingId } },
    });

    if ((result.data?.listAttendances.items ?? []).length >= count) {
      return;
    }

    await page.waitForTimeout(250);
  }

  throw new Error('Attendance did not become visible in time.');
}

async function seedFixtures(page: Page, run: number): Promise<Fixtures> {
  const typeAId = await createType(page, `E2E Prayer ${run}`);
  const typeBId = await createType(page, `E2E Youth ${run}`);
  const adaId = await createSaint(page, 'Ada', `Lovelace ${run}`);
  const graceId = await createSaint(page, 'Grace', `Hopper ${run}`);
  const ruthId = await createSaint(page, 'Ruth', `Bell ${run}`);

  const m1 = await createMeeting(page, typeAId, '2026-01-10');
  const m2 = await createMeeting(page, typeAId, '2026-02-14');
  const m3 = await createMeeting(page, typeAId, '2026-03-01');
  const m4 = await createMeeting(page, typeBId, '2026-01-20');

  await addAttendance(page, m1, [adaId, graceId]);
  await markRecorded(page, m1);
  await addAttendance(page, m2, [adaId]);
  await markRecorded(page, m2);
  await addAttendance(page, m4, [ruthId]);
  await markRecorded(page, m4);

  await waitForMeeting(page, m1);
  await waitForMeeting(page, m2);
  await waitForMeeting(page, m3);
  await waitForMeeting(page, m4);
  await waitForAttendance(page, m1, 2);
  await waitForAttendance(page, m2, 1);
  await waitForAttendance(page, m4, 1);
  await page.waitForTimeout(500);

  return {
    typeAId,
    typeBId,
    saintIds: [adaId, graceId, ruthId],
    meetingIds: [m1, m2, m3, m4],
    m1,
    m2,
    m4,
  };
}

async function cleanup(page: Page, fixtures: Fixtures) {
  const all = await graphql<{
    listAttendances: {
      items: { id: string; meetingId: string }[];
    };
  }>(page, LIST_ATTENDANCES, {});

  for (const row of all.data?.listAttendances.items ?? []) {
    if (fixtures.meetingIds.includes(row.meetingId)) {
      await graphql(page, DELETE_ATTENDANCE, { input: { id: row.id } });
    }
  }

  for (const meetingId of fixtures.meetingIds) {
    await graphql(page, DELETE_MEETING, { input: { id: meetingId } });
  }
  for (const saintId of fixtures.saintIds) {
    await graphql(page, DELETE_SAINT, { input: { id: saintId } });
  }
  await graphql(page, DELETE_TYPE, { input: { id: fixtures.typeAId } });
  await graphql(page, DELETE_TYPE, { input: { id: fixtures.typeBId } });
}

async function selectTypeFilter(page: Page, name: string) {
  await page.locator('#report-type-filter').click();
  await page.getByRole('option', { name, exact: true }).click();
}

async function selectSaint(page: Page, name: string) {
  await page.locator('#saint-history-select').click();
  await page.getByRole('option', { name, exact: true }).click();
}

test('reports summarize recorded meetings, trends, and per-saint history', async ({
  page,
}) => {
  test.setTimeout(240_000);

  const run = Date.now();
  const prayerName = `E2E Prayer ${run}`;
  const ada = `Ada Lovelace ${run}`;
  const grace = `Grace Hopper ${run}`;
  const ruth = `Ruth Bell ${run}`;

  await page.goto('/');
  await expect(
    page.getByRole('heading', { name: 'Dashboard', level: 1 }),
  ).toBeVisible({ timeout: 30_000 });
  await page.waitForFunction(() => Boolean(window.__e2e));

  const fixtures = await seedFixtures(page, run);

  try {
    await page.goto('/reports');
    await expect(
      page.getByRole('heading', { name: 'Reports', level: 1 }),
    ).toBeVisible({ timeout: 30_000 });

    await expect(page.getByTestId('report-active-saints')).toHaveText('3');
    await expect(page.getByTestId('report-recorded-count')).toHaveText('3');
    await expect(page.getByTestId('report-average')).toHaveText('44.4%');
    await expect(page.getByTestId('reports-unrecorded-note')).toContainText(
      '1 meeting in range is not recorded',
    );

    await expect(
      page.getByTestId('reports-meeting-row-2026-01-10'),
    ).toBeVisible();
    await expect(
      page.getByTestId('reports-meeting-row-2026-02-14'),
    ).toBeVisible();
    await expect(
      page.getByTestId('reports-meeting-row-2026-01-20'),
    ).toBeVisible();
    await expect(
      page.getByTestId('reports-meeting-row-2026-03-01'),
    ).toHaveCount(0);

    await expect(page.getByTestId(/^reports-trend-row-/)).toHaveCount(3);
    const trendRows = await page
      .getByTestId(/^reports-trend-row-/)
      .allTextContents();
    expect(trendRows[0]).toContain('Jan 10, 2026');
    expect(trendRows[1]).toContain('Jan 20, 2026');
    expect(trendRows[2]).toContain('Feb 14, 2026');

    await page
      .getByRole('button', { name: 'View report for Jan 10, 2026' })
      .click();
    const dialog = page.getByRole('dialog', {
      name: 'Meeting on Jan 10, 2026',
    });
    await expect(
      dialog.getByTestId(`meeting-report-present-${ada}`),
    ).toBeVisible();
    await expect(
      dialog.getByTestId(`meeting-report-present-${grace}`),
    ).toBeVisible();
    await expect(dialog).toContainText('66.7%');
    await dialog.getByRole('button', { name: 'Close' }).first().click();

    await selectTypeFilter(page, prayerName);
    await expect(page.getByTestId('report-recorded-count')).toHaveText('2');
    await expect(page.getByTestId('report-average')).toHaveText('50.0%');
    await expect(
      page.getByTestId('reports-meeting-row-2026-01-20'),
    ).toHaveCount(0);

    await page.locator('#report-from').fill('2026-02-01');
    await page.locator('#report-to').fill('2026-02-28');
    await expect(page.getByTestId('report-recorded-count')).toHaveText('1');
    await expect(page.getByTestId('report-average')).toHaveText('33.3%');
    await expect(
      page.getByTestId('reports-meeting-row-2026-01-10'),
    ).toHaveCount(0);
    await expect(
      page.getByTestId('reports-meeting-row-2026-02-14'),
    ).toBeVisible();
    await expect(
      page.getByTestId('reports-unrecorded-note'),
    ).toHaveCount(0);

    await page.getByRole('button', { name: 'Clear filters' }).click();

    await selectSaint(page, ada);
    await expect(page.getByTestId('saint-history-count')).toContainText(
      'attended 2 meetings',
    );
    await expect(
      page.getByTestId('saint-history-row-2026-01-10'),
    ).toBeVisible();
    await expect(
      page.getByTestId('saint-history-row-2026-02-14'),
    ).toBeVisible();

    await selectSaint(page, ruth);
    await expect(page.getByTestId('saint-history-count')).toContainText(
      'attended 1 meeting',
    );
    await expect(
      page.getByTestId('saint-history-row-2026-01-20'),
    ).toBeVisible();
  } finally {
    await cleanup(page, fixtures);
  }
});

test('viewer can read reports', async ({ browser }) => {
  test.setTimeout(180_000);

  const run = Date.now();
  const ada = `Ada Lovelace ${run}`;

  const admin = await openAs(browser, adminAuthFile);
  const fixtures = await seedFixtures(admin.page, run);

  try {
    const viewerContext = await browser.newContext({
      storageState: viewerAuthFile,
      baseURL: 'http://localhost:5173',
    });
    const viewer = await viewerContext.newPage();

    try {
      await viewer.goto('/reports');
      await expect(
        viewer.getByRole('heading', { name: 'Reports', level: 1 }),
      ).toBeVisible({ timeout: 30_000 });
      await expect(viewer.getByTestId('report-recorded-count')).toHaveText(
        '3',
      );
      await expect(
        viewer.getByTestId('reports-meeting-row-2026-01-10'),
      ).toBeVisible();
      await expect(
        viewer.getByRole('button', { name: /^Edit/ }),
      ).toHaveCount(0);

      await viewer
        .getByRole('button', { name: 'View report for Jan 10, 2026' })
        .click();
      const dialog = viewer.getByRole('dialog', {
        name: 'Meeting on Jan 10, 2026',
      });
      await expect(
        dialog.getByTestId(`meeting-report-present-${ada}`),
      ).toBeVisible();
    } finally {
      await viewerContext.close();
    }
  } finally {
    await cleanup(admin.page, fixtures);
    await admin.context.close();
  }
});
