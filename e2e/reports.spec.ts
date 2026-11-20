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

const CREATE_HEADCOUNT = `
  mutation CreateMeetingHeadcount($input: CreateMeetingHeadcountInput!) {
    createMeetingHeadcount(input: $input) { meetingId }
  }
`;

const DELETE_HEADCOUNT = `
  mutation DeleteMeetingHeadcount($input: DeleteMeetingHeadcountInput!) {
    deleteMeetingHeadcount(input: $input) { meetingId }
  }
`;

const GET_HEADCOUNT = `
  query GetMeetingHeadcount($meetingId: ID!) {
    getMeetingHeadcount(meetingId: $meetingId) { meetingId brothers sisters }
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

const LIST_SAINTS = `
  query ListSaints($nextToken: String) {
    listSaints(nextToken: $nextToken) {
      items { id isActive }
      nextToken
    }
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
  headcountMeetingIds: string[];
  m1: string;
  m2: string;
  m4: string;
  m5: string;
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
  gender?: 'MALE' | 'FEMALE',
) {
  const input: Record<string, unknown> = { firstName, lastName };
  if (gender) {
    input.gender = gender;
  }
  const result = await graphql<{ createSaint: { id: string } }>(
    page,
    CREATE_SAINT,
    { input },
  );
  expect(result.errors).toBeUndefined();
  const id = result.data?.createSaint.id;
  if (!id) throw new Error('Could not create the saint fixture.');
  return id;
}

async function createMeeting(
  page: Page,
  typeId: string,
  date: string,
  attendanceMode: 'NAMED' | 'HEADCOUNT' = 'NAMED',
) {
  const result = await graphql<{ createMeeting: { id: string } }>(
    page,
    CREATE_MEETING,
    { input: { meetingTypeId: typeId, date, attendanceMode } },
  );
  expect(result.errors).toBeUndefined();
  const id = result.data?.createMeeting.id;
  if (!id) throw new Error('Could not create the meeting fixture.');
  return id;
}

async function addHeadcount(
  page: Page,
  meetingId: string,
  brothers: number,
  sisters: number,
) {
  const result = await graphql(page, CREATE_HEADCOUNT, {
    input: {
      meetingId,
      brothers,
      sisters,
      confirmedByName: 'e2e-admin@example.com',
      confirmedAt: new Date().toISOString(),
    },
  });
  expect(result.errors).toBeUndefined();
}

async function waitForHeadcount(page: Page, meetingId: string) {
  for (let attempt = 0; attempt < 40; attempt += 1) {
    const result = await graphql<{
      getMeetingHeadcount: { meetingId: string } | null;
    }>(page, GET_HEADCOUNT, { meetingId });

    if (result.data?.getMeetingHeadcount) {
      return;
    }

    await page.waitForTimeout(250);
  }

  throw new Error('Headcount did not become visible in time.');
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
        id: `${meetingId}#${saintId}`,
        meetingId,
        saintId,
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
  const adaId = await createSaint(page, 'Ada', `Lovelace ${run}`, 'FEMALE');
  const graceId = await createSaint(page, 'Paul', `Hopper ${run}`, 'MALE');
  const ruthId = await createSaint(page, 'Ruth', `Bell ${run}`);

  const m1 = await createMeeting(page, typeAId, '2026-01-10', 'NAMED');
  const m2 = await createMeeting(page, typeAId, '2026-02-14', 'NAMED');
  const m3 = await createMeeting(page, typeAId, '2026-03-01', 'NAMED');
  const m4 = await createMeeting(page, typeBId, '2026-01-20', 'NAMED');
  const m5 = await createMeeting(page, typeAId, '2026-01-25', 'HEADCOUNT');

  await addAttendance(page, m1, [adaId, graceId]);
  await markRecorded(page, m1);
  await addAttendance(page, m2, [adaId]);
  await markRecorded(page, m2);
  await addAttendance(page, m4, [ruthId]);
  await markRecorded(page, m4);
  await addHeadcount(page, m5, 12, 18);

  await waitForMeeting(page, m1);
  await waitForMeeting(page, m2);
  await waitForMeeting(page, m3);
  await waitForMeeting(page, m4);
  await waitForMeeting(page, m5);
  await waitForAttendance(page, m1, 2);
  await waitForAttendance(page, m2, 1);
  await waitForAttendance(page, m4, 1);
  await waitForHeadcount(page, m5);
  await page.waitForTimeout(500);

  return {
    typeAId,
    typeBId,
    saintIds: [adaId, graceId, ruthId],
    meetingIds: [m1, m2, m3, m4, m5],
    headcountMeetingIds: [m5],
    m1,
    m2,
    m4,
    m5,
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

  for (const meetingId of fixtures.headcountMeetingIds) {
    await graphql(page, DELETE_HEADCOUNT, {
      input: { meetingId },
    }).catch(() => undefined);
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

async function countActiveSaints(page: Page): Promise<number> {
  let count = 0;
  let nextToken: string | null = null;

  do {
    const result: {
      data?: {
        listSaints: {
          items: { id: string; isActive?: boolean | null }[];
          nextToken: string | null;
        };
      } | null;
      errors?: { message: string }[];
    } = await graphql(page, LIST_SAINTS, { nextToken });
    expect(result.errors).toBeUndefined();
    for (const saint of result.data?.listSaints.items ?? []) {
      if (saint.isActive !== false) {
        count += 1;
      }
    }
    nextToken = result.data?.listSaints.nextToken ?? null;
  } while (nextToken);

  return count;
}

function formatPct(numerator: number, denominator: number): string {
  return `${((numerator / denominator) * 100).toFixed(1)}%`;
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
  const paul = `Paul Hopper ${run}`;
  const ruth = `Ruth Bell ${run}`;

  await page.goto('/');
  await expect(
    page.getByRole('heading', { name: 'Dashboard', level: 1 }),
  ).toBeVisible({ timeout: 30_000 });
  await page.waitForFunction(() => Boolean(window.__e2e));

  const fixtures = await seedFixtures(page, run);
  const activeSaints = await countActiveSaints(page);

  try {
    await page.goto('/reports');
    await expect(
      page.getByRole('heading', { name: 'Reports', level: 1 }),
    ).toBeVisible({ timeout: 30_000 });

    // Scope to the seeded date window so pre-existing sandbox meetings do not skew assertions
    await page.locator('#report-from').fill('2026-01-01');
    await page.locator('#report-to').fill('2026-03-31');

    await expect(page.getByTestId('report-active-saints')).toHaveText(
      String(activeSaints),
    );
    await expect(page.getByTestId('report-recorded-count')).toHaveText('4');
    // Headcount meeting (30 total) is excluded from percentage average: (2+1+1)/(3*activeSaints)
    await expect(page.getByTestId('report-average')).toHaveText(
      formatPct(4, 3 * activeSaints),
    );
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
      page.getByTestId('reports-meeting-row-2026-01-25'),
    ).toContainText('Headcount');
    await expect(
      page.getByTestId('reports-meeting-row-2026-01-25'),
    ).toContainText('N/A');
    await expect(
      page.getByTestId('reports-meeting-row-2026-03-01'),
    ).toHaveCount(0);

    await expect(page.getByTestId(/^reports-trend-row-/)).toHaveCount(4);
    const trendRows = await page
      .getByTestId(/^reports-trend-row-/)
      .allTextContents();
    expect(trendRows[0]).toContain('Jan 10, 2026');
    expect(trendRows[0]).toContain('Named');
    expect(trendRows[1]).toContain('Jan 20, 2026');
    expect(trendRows[2]).toContain('Jan 25, 2026');
    expect(trendRows[2]).toContain('Headcount');
    expect(trendRows[2]).toContain('12');
    expect(trendRows[2]).toContain('18');
    expect(trendRows[2]).toContain('30');
    expect(trendRows[2]).toContain('N/A');
    expect(trendRows[3]).toContain('Feb 14, 2026');

    // Named meeting dialog shows brothers, sisters, not-specified, total, percentage, and saint list
    await page
      .getByRole('button', { name: 'View report for Jan 10, 2026' })
      .click();
    const dialog = page.getByRole('dialog', {
      name: 'Meeting on Jan 10, 2026',
    });
    await expect(dialog.getByTestId('meeting-report-brothers')).toHaveText('1');
    await expect(dialog.getByTestId('meeting-report-sisters')).toHaveText('1');
    await expect(dialog.getByTestId('meeting-report-not-specified')).toHaveText(
      '0',
    );
    await expect(dialog.getByTestId('meeting-report-total')).toHaveText('2');
    await expect(
      dialog.getByTestId(`meeting-report-present-${ada}`),
    ).toBeVisible();
    await expect(
      dialog.getByTestId(`meeting-report-present-${paul}`),
    ).toBeVisible();
    await expect(dialog).toContainText(formatPct(2, activeSaints));
    await dialog.getByRole('button', { name: 'Close' }).first().click();

    // Headcount meeting dialog shows brothers, sisters, total, N/A, and NO saint list
    await page
      .getByRole('button', { name: 'View report for Jan 25, 2026' })
      .click();
    const hcDialog = page.getByRole('dialog', {
      name: 'Meeting on Jan 25, 2026',
    });
    await expect(hcDialog.getByTestId('meeting-report-brothers')).toHaveText(
      '12',
    );
    await expect(hcDialog.getByTestId('meeting-report-sisters')).toHaveText(
      '18',
    );
    await expect(hcDialog.getByTestId('meeting-report-total')).toHaveText('30');
    await expect(hcDialog.getByTestId('meeting-report-percentage')).toHaveText(
      'N/A',
    );
    await expect(
      hcDialog.getByTestId('meeting-report-saint-list'),
    ).toHaveCount(0);
    await hcDialog.getByRole('button', { name: 'Close' }).first().click();

    await selectTypeFilter(page, prayerName);
    // 2 named + 1 headcount recorded; percentage average excludes headcount -> (2+1)/(2*activeSaints)
    await expect(page.getByTestId('report-recorded-count')).toHaveText('3');
    await expect(page.getByTestId('report-average')).toHaveText(
      formatPct(3, 2 * activeSaints),
    );
    await expect(
      page.getByTestId('reports-meeting-row-2026-01-20'),
    ).toHaveCount(0);

    await page.locator('#report-from').fill('2026-02-01');
    await page.locator('#report-to').fill('2026-02-28');
    await expect(page.getByTestId('report-recorded-count')).toHaveText('1');
    await expect(page.getByTestId('report-average')).toHaveText(
      formatPct(1, activeSaints),
    );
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
      await viewer.locator('#report-from').fill('2026-01-01');
      await viewer.locator('#report-to').fill('2026-03-31');
      await expect(viewer.getByTestId('report-recorded-count')).toHaveText(
        '4',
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
