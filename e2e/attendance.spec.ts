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

const CREATE_MEETING = `
  mutation CreateMeeting($input: CreateMeetingInput!) {
    createMeeting(input: $input) { id }
  }
`;

const CREATE_SAINT = `
  mutation CreateSaint($input: CreateSaintInput!) {
    createSaint(input: $input) { id firstName lastName gender isActive }
  }
`;

const UPDATE_SAINT = `
  mutation UpdateSaint($input: UpdateSaintInput!) {
    updateSaint(input: $input) { id isActive }
  }
`;

const CREATE_ATTENDANCE = `
  mutation CreateAttendance($input: CreateAttendanceInput!) {
    createAttendance(input: $input) { id meetingId saintId }
  }
`;

const LIST_ATTENDANCE_BY_MEETING = `
  query ListAttendanceByMeetingId($meetingId: ID!, $nextToken: String) {
    listAttendanceByMeetingId(meetingId: $meetingId, nextToken: $nextToken) {
      items { id saintId }
      nextToken
    }
  }
`;

const LIST_ATTENDANCE_BY_SAINT = `
  query ListAttendanceBySaintId($saintId: ID!, $nextToken: String) {
    listAttendanceBySaintId(saintId: $saintId, nextToken: $nextToken) {
      items { id meetingId }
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

const dateLabel = (date: string) => format(parseISO(date), 'PP');

async function openAs(
  browser: Browser,
  storageState: string,
  options: { viewport?: { width: number; height: number } } = {},
) {
  const context = await browser.newContext({
    storageState,
    baseURL: 'http://localhost:5173',
    viewport: options.viewport,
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
  data: {
    firstName: string;
    lastName: string;
    gender?: 'MALE' | 'FEMALE';
    isActive?: boolean;
  },
) {
  const result = await graphql<{ createSaint: { id: string } }>(
    page,
    CREATE_SAINT,
    { input: data },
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

async function listAllAttendanceForMeeting(page: Page, meetingId: string) {
  const rows: { id: string; saintId: string }[] = [];
  let nextToken: string | null = null;

  do {
    const result: GraphQLResponse<{
      listAttendanceByMeetingId: {
        items: { id: string; saintId: string }[];
        nextToken: string | null;
      };
    }> = await graphql(page, LIST_ATTENDANCE_BY_MEETING, {
      meetingId,
      nextToken,
    });
    expect(result.errors).toBeUndefined();
    rows.push(...(result.data?.listAttendanceByMeetingId.items ?? []));
    nextToken = result.data?.listAttendanceByMeetingId.nextToken ?? null;
  } while (nextToken);

  return rows;
}

async function seedAttendanceBatch(
  page: Page,
  meetingId: string,
  saintIds: string[],
  concurrency = 15,
) {
  for (let index = 0; index < saintIds.length; index += concurrency) {
    const chunk = saintIds.slice(index, index + concurrency);
    await Promise.all(
      chunk.map(async (saintId) => {
        const result = await graphql(page, CREATE_ATTENDANCE, {
          input: {
            id: `${meetingId}#${saintId}`,
            meetingId,
            saintId,
          },
        });
        expect(result.errors).toBeUndefined();
      }),
    );
  }
}

async function waitForAttendanceCount(
  page: Page,
  meetingId: string,
  expected: number,
) {
  for (let attempt = 0; attempt < 40; attempt += 1) {
    const rows = await listAllAttendanceForMeeting(page, meetingId);
    if (rows.length >= expected) {
      return rows;
    }
    await page.waitForTimeout(250);
  }

  throw new Error(
    `Expected ${expected} attendance rows for meeting ${meetingId}, timed out.`,
  );
}

async function waitForSaintAttendance(
  page: Page,
  saintId: string,
  expected: number,
) {
  for (let attempt = 0; attempt < 40; attempt += 1) {
    const result = await graphql<{
      listAttendanceBySaintId: { items: { id: string }[] };
    }>(page, LIST_ATTENDANCE_BY_SAINT, { saintId });

    if ((result.data?.listAttendanceBySaintId.items ?? []).length >= expected) {
      return;
    }
    await page.waitForTimeout(250);
  }

  throw new Error('Saint attendance did not become visible in time.');
}

async function runInBatches<T>(
  items: T[],
  fn: (item: T) => Promise<unknown>,
  concurrency = 15,
) {
  for (let index = 0; index < items.length; index += concurrency) {
    await Promise.all(items.slice(index, index + concurrency).map(fn));
  }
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
    const rows = await listAllAttendanceForMeeting(page, fixtures.meetingId);
    await runInBatches(rows, (row) =>
      graphql(page, DELETE_ATTENDANCE, { input: { id: row.id } }).catch(
        () => undefined,
      ),
    );
    await graphql(page, DELETE_MEETING, {
      input: { id: fixtures.meetingId },
    }).catch(() => undefined);
  }

  await runInBatches(fixtures.saintIds ?? [], (saintId) =>
    graphql(page, DELETE_SAINT, { input: { id: saintId } }).catch(
      () => undefined,
    ),
  );

  if (fixtures.typeId) {
    await graphql(page, DELETE_TYPE, {
      input: { id: fixtures.typeId },
    }).catch(() => undefined);
  }
}

test('check-in page records, unmarks, tracks counter breakdown, excludes archived saints, and hides controls from viewers', async ({
  browser,
}) => {
  test.setTimeout(180_000);

  const run = Date.now();
  const typeName = `E2E CheckIn Type ${run}`;
  const date = '2026-10-11';
  const ada = `Ada Lovelace ${run}`;
  const paul = `Paul Tarsus ${run}`;
  const legacy = `Legacy Member ${run}`;
  const visitorFullName = `Ruth Visitor${run}`;

  const admin = await openAs(browser, adminAuthFile);
  let typeId: string | undefined;
  let meetingId: string | undefined;
  const saintIds: string[] = [];

  try {
    typeId = await createType(admin.page, typeName);
    const adaId = await createSaint(admin.page, {
      firstName: 'Ada',
      lastName: `Lovelace ${run}`,
      gender: 'FEMALE',
    });
    const paulId = await createSaint(admin.page, {
      firstName: 'Paul',
      lastName: `Tarsus ${run}`,
      gender: 'MALE',
    });
    const legacyId = await createSaint(admin.page, {
      firstName: 'Legacy',
      lastName: `Member ${run}`,
    });
    saintIds.push(adaId, paulId, legacyId);
    meetingId = await createMeeting(admin.page, typeId, date);

    // Meeting starts not recorded
    await admin.page.goto(`/meetings/${meetingId}`);
    await expect(
      admin.page.getByRole('heading', {
        name: `Meeting on ${dateLabel(date)}`,
        level: 1,
      }),
    ).toBeVisible({ timeout: 30_000 });
    await expect(admin.page.getByTestId('attendance-status')).toHaveText(
      'Not recorded',
    );

    // Navigate to dedicated check-in page
    await admin.page.getByTestId('open-check-in').click();
    await expect(admin.page).toHaveURL(`/meetings/${meetingId}/check-in`);
    await expect(admin.page.getByTestId('checkin-search')).toBeVisible({
      timeout: 30_000,
    });

    // Mark sister, brother, and not-specified saint using fuzzy search
    await admin.page.getByTestId('checkin-search').fill(`Lovlace ${run}`);
    const adaRow = admin.page.getByTestId(`checkin-row-${ada}`);
    await expect(adaRow).toBeVisible();
    await adaRow.click();
    await expect(admin.page.getByTestId('checkin-search')).toHaveValue('');

    await admin.page.getByTestId('checkin-search').fill(`Tarsus ${run} Paul`);
    await admin.page.getByTestId(`checkin-row-${paul}`).click();

    await admin.page.getByTestId('checkin-search').fill(`Legacy Member ${run}`);
    await admin.page.getByTestId(`checkin-row-${legacy}`).click();

    // Wait for saves to confirm and check counter breakdown
    await expect(admin.page.getByTestId('checkin-sync-status')).toHaveText(
      'Saved',
    );
    await expect(admin.page.getByTestId('checkin-counter-total')).toHaveText(
      '3',
    );
    await expect(admin.page.getByTestId('checkin-counter-brothers')).toHaveText(
      '1',
    );
    await expect(admin.page.getByTestId('checkin-counter-sisters')).toHaveText(
      '1',
    );
    await expect(
      admin.page.getByTestId('checkin-counter-not-specified'),
    ).toHaveText('1');

    // Quick-add visitor flow
    await admin.page.getByTestId('add-visitor-button').click();
    const visitorDialog = admin.page.getByRole('dialog', {
      name: 'Add visitor',
    });
    await expect(visitorDialog).toBeVisible();
    await visitorDialog.getByLabel('First name').fill('Ruth');
    await visitorDialog.getByLabel('Last name').fill(`Visitor${run}`);
    await visitorDialog.getByLabel('Sister').click();
    await visitorDialog
      .getByRole('button', { name: 'Add & mark present' })
      .click();
    await expect(visitorDialog).toHaveCount(0);

    await expect(admin.page.getByTestId('checkin-sync-status')).toHaveText(
      'Saved',
    );
    await expect(admin.page.getByTestId('checkin-counter-total')).toHaveText(
      '4',
    );
    await expect(admin.page.getByTestId('checkin-counter-sisters')).toHaveText(
      '2',
    );

    // Track created visitor ID directly from the rendered row for reliable cleanup
    const visitorRow = admin.page.getByTestId(
      `checkin-row-${visitorFullName}`,
    );
    await expect(visitorRow).toBeVisible();
    const visitorId = await visitorRow.getAttribute('data-saint-id');
    expect(visitorId).toBeTruthy();
    if (visitorId) {
      saintIds.push(visitorId);
    }

    // Unmark all saints -> meeting returns to Not recorded
    await admin.page.getByTestId('checkin-filter-present').click();
    await admin.page.getByTestId(`checkin-row-${ada}`).click();
    await admin.page.getByTestId(`checkin-row-${paul}`).click();
    await admin.page.getByTestId(`checkin-row-${legacy}`).click();
    await admin.page.getByTestId(`checkin-row-${visitorFullName}`).click();

    await expect(admin.page.getByTestId('checkin-sync-status')).toHaveText(
      'Saved',
    );
    await expect(admin.page.getByTestId('checkin-counter-total')).toHaveText(
      '0',
    );

    await admin.page.goto(`/meetings/${meetingId}`);
    await expect(admin.page.getByTestId('attendance-status')).toHaveText(
      'Not recorded',
    );

    // Mark Ada and Paul again, then archive Paul
    await admin.page.getByTestId('open-check-in').click();
    await expect(admin.page.getByTestId('checkin-search')).toBeVisible();
    await admin.page.getByTestId('checkin-search').fill(ada);
    await admin.page.getByTestId(`checkin-row-${ada}`).click();
    await admin.page.getByTestId('checkin-search').fill(paul);
    await admin.page.getByTestId(`checkin-row-${paul}`).click();
    await expect(admin.page.getByTestId('checkin-sync-status')).toHaveText(
      'Saved',
    );

    const archived = await graphql(admin.page, UPDATE_SAINT, {
      input: { id: paulId, isActive: false },
    });
    expect(archived.errors).toBeUndefined();

    // Meeting detail shows both (with Archived badge on Paul)
    await admin.page.goto(`/meetings/${meetingId}`);
    await expect(admin.page.getByTestId('attendance-status')).toHaveText(
      'Recorded · 2 present',
    );
    await expect(admin.page.getByTestId(`present-saint-${ada}`)).toBeVisible();
    const archivedPresent = admin.page.getByTestId(`present-saint-${paul}`);
    await expect(archivedPresent).toBeVisible();
    await expect(archivedPresent).toContainText('Archived');

    // Archived saint is absent from check-in list
    await admin.page.getByTestId('open-check-in').click();
    await expect(admin.page.getByTestId(`checkin-row-${ada}`)).toBeVisible();
    await expect(admin.page.getByTestId(`checkin-row-${paul}`)).toHaveCount(0);

    // Meetings list reflects Recorded · 2 present
    await admin.page.goto('/meetings');
    await expect(
      admin.page.getByTestId(`meeting-row-${date}-${typeName}`),
    ).toContainText('Recorded · 2 present');

    // Archived saint with attendance history cannot be deleted
    await waitForSaintAttendance(admin.page, paulId, 1);
    await admin.page.goto('/saints');
    await admin.page.getByRole('button', { name: `Delete ${paul}` }).click();
    const guard = admin.page.getByRole('alertdialog');
    await guard.getByRole('button', { name: 'Delete' }).click();
    await expect(guard).toContainText(
      `${paul} has attendance history. Archive this saint instead.`,
      { timeout: 30_000 },
    );
    await guard.getByRole('button', { name: 'Cancel' }).click();

    // Viewer sees read-only meeting attendance and no check-in controls
    const viewer = await openAs(browser, viewerAuthFile);
    try {
      await viewer.page.goto(`/meetings/${meetingId}`);
      await expect(viewer.page.getByTestId('attendance-status')).toHaveText(
        'Recorded · 2 present',
      );
      await expect(viewer.page.getByTestId(`present-saint-${ada}`)).toBeVisible();
      await expect(viewer.page.getByTestId('open-check-in')).toHaveCount(0);

      await viewer.page.goto(`/meetings/${meetingId}/check-in`);
      await expect(
        viewer.page.getByRole('heading', { name: 'Check-in not available' }),
      ).toBeVisible();
      await expect(viewer.page.getByTestId('checkin-search')).toHaveCount(0);
      await expect(viewer.page.getByTestId('checkin-saint-list')).toHaveCount(
        0,
      );
    } finally {
      await viewer.context.close();
    }
  } finally {
    await cleanup(admin.page, { meetingId, typeId, saintIds });
    await admin.context.close();
  }
});

test('offline marks survive reload and sync exactly once on reconnect', async ({
  browser,
}) => {
  test.setTimeout(180_000);

  const run = Date.now();
  const typeName = `E2E Offline Type ${run}`;
  const date = '2026-10-12';
  const ada = `Ada Offline ${run}`;
  const grace = `Grace Offline ${run}`;

  const admin = await openAs(browser, adminAuthFile);
  const operator = await openAs(browser, operatorAuthFile);
  let typeId: string | undefined;
  let meetingId: string | undefined;
  const saintIds: string[] = [];

  try {
    typeId = await createType(admin.page, typeName);
    const adaId = await createSaint(admin.page, {
      firstName: 'Ada',
      lastName: `Offline ${run}`,
      gender: 'FEMALE',
    });
    const graceId = await createSaint(admin.page, {
      firstName: 'Grace',
      lastName: `Offline ${run}`,
      gender: 'FEMALE',
    });
    saintIds.push(adaId, graceId);
    meetingId = await createMeeting(admin.page, typeId, date);

    await operator.page.goto(`/meetings/${meetingId}/check-in`);
    await expect(operator.page.getByTestId(`checkin-row-${ada}`)).toBeVisible({
      timeout: 30_000,
    });

    // Go offline using Playwright offline mode
    await operator.context.setOffline(true);

    await operator.page.getByTestId(`checkin-row-${ada}`).click();
    await operator.page.getByTestId(`checkin-row-${grace}`).click();

    await expect(operator.page.getByTestId('checkin-counter-total')).toHaveText(
      '2',
    );
    await expect(
      operator.page.getByTestId('checkin-sync-status'),
    ).toContainText('2 unsaved');
    await expect(
      operator.page.getByTestId('checkin-sync-escalation'),
    ).toBeVisible();

    // Confirm server still has 0 rows while operator is offline
    expect(await listAllAttendanceForMeeting(admin.page, meetingId)).toHaveLength(
      0,
    );

    // Block Attendance create mutations across reload so we can observe outbox restore
    let blockMutations = true;
    await operator.context.route('**/*.amazonaws.com/graphql', async (route) => {
      const body = route.request().postData() ?? '';
      if (blockMutations && body.includes('createAttendance')) {
        await route.abort('failed');
        return;
      }
      await route.continue();
    });

    // Re-enable local connectivity for Vite bundle reload while mutations stay blocked
    await operator.context.setOffline(false);
    await operator.page.reload();

    // Restored from localStorage outbox immediately after reload
    await expect(operator.page.getByTestId(`checkin-row-${ada}`)).toHaveAttribute(
      'aria-pressed',
      'true',
      { timeout: 30_000 },
    );
    await expect(
      operator.page.getByTestId(`checkin-row-${grace}`),
    ).toHaveAttribute('aria-pressed', 'true');
    await expect(operator.page.getByTestId('checkin-counter-total')).toHaveText(
      '2',
    );

    // Return fully online -> outbox delivers both marks
    blockMutations = false;
    await operator.page.evaluate(() => {
      window.dispatchEvent(new Event('online'));
    });

    await expect(operator.page.getByTestId('checkin-sync-status')).toHaveText(
      'Saved',
      { timeout: 30_000 },
    );
    await expect(
      operator.page.getByTestId(`checkin-row-${ada}`),
    ).toHaveAttribute('data-sync-status', 'confirmed');
    await expect(
      operator.page.getByTestId(`checkin-row-${grace}`),
    ).toHaveAttribute('data-sync-status', 'confirmed');

    // Verify exact server state: 2 rows total, each saint delivered exactly once
    const serverRows = await waitForAttendanceCount(admin.page, meetingId, 2);
    expect(serverRows).toHaveLength(2);
    expect(serverRows.map((row) => row.saintId).sort()).toEqual(
      [adaId, graceId].sort(),
    );
  } finally {
    await operator.context.setOffline(false).catch(() => undefined);
    await operator.context.close();
    await cleanup(admin.page, { meetingId, typeId, saintIds });
    await admin.context.close();
  }
});

test('two operators checking in simultaneously merge marks and see live updates', async ({
  browser,
}) => {
  test.setTimeout(180_000);

  const run = Date.now();
  const typeName = `E2E Concurrent Type ${run}`;
  const date = '2026-10-13';
  const ada = `Ada Sync ${run}`;
  const paul = `Paul Sync ${run}`;

  const admin = await openAs(browser, adminAuthFile);
  const operator = await openAs(browser, operatorAuthFile);
  let typeId: string | undefined;
  let meetingId: string | undefined;
  const saintIds: string[] = [];

  try {
    typeId = await createType(admin.page, typeName);
    const adaId = await createSaint(admin.page, {
      firstName: 'Ada',
      lastName: `Sync ${run}`,
      gender: 'FEMALE',
    });
    const paulId = await createSaint(admin.page, {
      firstName: 'Paul',
      lastName: `Sync ${run}`,
      gender: 'MALE',
    });
    saintIds.push(adaId, paulId);
    meetingId = await createMeeting(admin.page, typeId, date);

    // Both operators open the same meeting's check-in page
    await admin.page.goto(`/meetings/${meetingId}/check-in`);
    await operator.page.goto(`/meetings/${meetingId}/check-in`);
    await expect(admin.page.getByTestId(`checkin-row-${ada}`)).toBeVisible({
      timeout: 30_000,
    });
    await expect(operator.page.getByTestId(`checkin-row-${paul}`)).toBeVisible({
      timeout: 30_000,
    });

    // Context 1 marks Ada -> appears live on Context 2 without reload
    await admin.page.getByTestId(`checkin-row-${ada}`).click();
    await expect(admin.page.getByTestId('checkin-sync-status')).toHaveText(
      'Saved',
    );
    await expect(
      operator.page.getByTestId(`checkin-row-${ada}`),
    ).toHaveAttribute('aria-pressed', 'true', { timeout: 35_000 });

    // Context 2 marks Paul -> appears live on Context 1 without reload
    await operator.page.getByTestId(`checkin-row-${paul}`).click();
    await expect(operator.page.getByTestId('checkin-sync-status')).toHaveText(
      'Saved',
    );
    await expect(admin.page.getByTestId(`checkin-row-${paul}`)).toHaveAttribute(
      'aria-pressed',
      'true',
      { timeout: 35_000 },
    );

    // Both pages show merged counter of 2
    await expect(admin.page.getByTestId('checkin-counter-total')).toHaveText(
      '2',
    );
    await expect(operator.page.getByTestId('checkin-counter-total')).toHaveText(
      '2',
    );

    const serverRows = await waitForAttendanceCount(admin.page, meetingId, 2);
    expect(serverRows.map((row) => row.saintId).sort()).toEqual(
      [adaId, paulId].sort(),
    );
  } finally {
    await operator.context.close();
    await cleanup(admin.page, { meetingId, typeId, saintIds });
    await admin.context.close();
  }
});

test('large directory (>100 saints and >100 present) loads completely and works on phone and tablet viewports', async ({
  browser,
}) => {
  test.setTimeout(240_000);

  const run = Date.now();
  const typeName = `E2E Large Type ${run}`;
  const date = '2026-10-14';
  const totalSaints = 105;
  const expectedBrothers = 55;
  const expectedSisters = 50;

  const admin = await openAs(browser, adminAuthFile);
  let typeId: string | undefined;
  let meetingId: string | undefined;
  const saintIds: string[] = [];

  try {
    typeId = await createType(admin.page, typeName);
    meetingId = await createMeeting(admin.page, typeId, date);

    const indexes = Array.from({ length: totalSaints }, (_, index) => index + 1);
    await runInBatches(indexes, async (num) => {
      const padded = String(num).padStart(3, '0');
      const id = await createSaint(admin.page, {
        firstName: `Bulk${padded}`,
        lastName: `Member${run}`,
        gender: num <= expectedBrothers ? 'MALE' : 'FEMALE',
      });
      saintIds.push(id);
    });

    await seedAttendanceBatch(admin.page, meetingId, saintIds);
    await waitForAttendanceCount(admin.page, meetingId, totalSaints);

    // Phone viewport (375x667): verify full >100 load, counter, search, sticky header, and tap target size
    const phone = await openAs(browser, operatorAuthFile, {
      viewport: { width: 375, height: 667 },
    });

    try {
      await phone.page.goto(`/meetings/${meetingId}/check-in`);
      await expect(phone.page.getByTestId('checkin-counter-total')).toHaveText(
        String(totalSaints),
        { timeout: 45_000 },
      );
      await expect(
        phone.page.getByTestId('checkin-counter-brothers'),
      ).toHaveText(String(expectedBrothers));
      await expect(
        phone.page.getByTestId('checkin-counter-sisters'),
      ).toHaveText(String(expectedSisters));

      // Verify sticky header stays fixed while scrolling on phone viewport
      await phone.page.evaluate(() => window.scrollTo(0, 1200));
      const phoneHeaderBox = await phone.page
        .getByTestId('checkin-sticky-header')
        .boundingBox();
      expect(phoneHeaderBox).not.toBeNull();
      expect(phoneHeaderBox!.y).toBeGreaterThanOrEqual(-1);
      expect(phoneHeaderBox!.y).toBeLessThanOrEqual(4);

      // Simulate open phone keyboard (short viewport height) and verify header stays fixed
      await phone.page.setViewportSize({ width: 375, height: 380 });
      await phone.page.evaluate(() => window.scrollTo(0, 900));
      const keyboardHeaderBox = await phone.page
        .getByTestId('checkin-sticky-header')
        .boundingBox();
      expect(keyboardHeaderBox).not.toBeNull();
      expect(keyboardHeaderBox!.y).toBeGreaterThanOrEqual(-1);
      expect(keyboardHeaderBox!.y).toBeLessThanOrEqual(4);

      // Verify tablet viewport (768x1024) sticky header
      await phone.page.setViewportSize({ width: 768, height: 1024 });
      await phone.page.evaluate(() => window.scrollTo(0, 1000));
      const tabletHeaderBox = await phone.page
        .getByTestId('checkin-sticky-header')
        .boundingBox();
      expect(tabletHeaderBox).not.toBeNull();
      expect(tabletHeaderBox!.y).toBeGreaterThanOrEqual(-1);
      expect(tabletHeaderBox!.y).toBeLessThanOrEqual(4);

      // Reset to phone viewport and test search + toggle on row > 100
      await phone.page.setViewportSize({ width: 375, height: 667 });
      await phone.page.getByTestId('checkin-search').fill(`Bulk105 Member${run}`);
      const row105 = phone.page.getByTestId(
        `checkin-row-Bulk105 Member${run}`,
      );
      await expect(row105).toBeVisible();
      await expect(row105).toHaveAttribute('aria-pressed', 'true');

      // Tap target height >= 48px
      const rowBox = await row105.boundingBox();
      expect(rowBox).not.toBeNull();
      expect(rowBox!.height).toBeGreaterThanOrEqual(48);

      // Unmark and re-mark on phone viewport
      await row105.click();
      await expect(phone.page.getByTestId('checkin-sync-status')).toHaveText(
        'Saved',
      );
      await expect(phone.page.getByTestId('checkin-counter-total')).toHaveText(
        String(totalSaints - 1),
      );

      await phone.page.getByTestId('checkin-search').fill(`Bulk105 Member${run}`);
      await phone.page
        .getByTestId(`checkin-row-Bulk105 Member${run}`)
        .click();
      await expect(phone.page.getByTestId('checkin-sync-status')).toHaveText(
        'Saved',
      );
      await expect(phone.page.getByTestId('checkin-counter-total')).toHaveText(
        String(totalSaints),
      );
    } finally {
      await phone.context.close();
    }

    // Meeting detail page also shows all 105 present
    await admin.page.goto(`/meetings/${meetingId}`);
    await expect(admin.page.getByTestId('attendance-status')).toHaveText(
      `Recorded · ${totalSaints} present`,
      { timeout: 30_000 },
    );
  } finally {
    await cleanup(admin.page, { meetingId, typeId, saintIds });
    await admin.context.close();
  }
});
