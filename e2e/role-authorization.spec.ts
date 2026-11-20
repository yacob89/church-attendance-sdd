import { expect, test, type Browser } from '@playwright/test';
import { graphql, type GraphQLResponse } from './support/graphql';

const adminAuthFile = 'playwright/.auth/admin.json';
const operatorAuthFile = 'playwright/.auth/operator.json';
const viewerAuthFile = 'playwright/.auth/viewer.json';

const CREATE_TAG = `
  mutation CreateTag($input: CreateTagInput!) {
    createTag(input: $input) {
      id
      name
      nameKey
    }
  }
`;

const UPDATE_TAG = `
  mutation UpdateTag($input: UpdateTagInput!) {
    updateTag(input: $input) {
      id
      name
    }
  }
`;

const LIST_TAGS = `
  query ListTags($filter: ModelTagFilterInput) {
    listTags(filter: $filter) {
      items {
        id
        name
        nameKey
      }
    }
  }
`;

const DELETE_TAG = `
  mutation DeleteTag($input: DeleteTagInput!) {
    deleteTag(input: $input) {
      id
    }
  }
`;

const CREATE_MEETING_TYPE = `
  mutation CreateMeetingType($input: CreateMeetingTypeInput!) {
    createMeetingType(input: $input) {
      id
      name
    }
  }
`;

const UPDATE_MEETING_TYPE = `
  mutation UpdateMeetingType($input: UpdateMeetingTypeInput!) {
    updateMeetingType(input: $input) {
      id
      name
    }
  }
`;

const DELETE_MEETING_TYPE = `
  mutation DeleteMeetingType($input: DeleteMeetingTypeInput!) {
    deleteMeetingType(input: $input) {
      id
    }
  }
`;

const CREATE_MEETING = `
  mutation CreateMeeting($input: CreateMeetingInput!) {
    createMeeting(input: $input) {
      id
      date
    }
  }
`;

const UPDATE_MEETING = `
  mutation UpdateMeeting($input: UpdateMeetingInput!) {
    updateMeeting(input: $input) {
      id
      notes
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

const CREATE_SAINT = `
  mutation CreateSaint($input: CreateSaintInput!) {
    createSaint(input: $input) {
      id
      firstName
      lastName
      gender
    }
  }
`;

const UPDATE_SAINT = `
  mutation UpdateSaint($input: UpdateSaintInput!) {
    updateSaint(input: $input) {
      id
      lastName
    }
  }
`;

const DELETE_SAINT = `
  mutation DeleteSaint($input: DeleteSaintInput!) {
    deleteSaint(input: $input) {
      id
    }
  }
`;

const CREATE_SAINT_TAG = `
  mutation CreateSaintTag($input: CreateSaintTagInput!) {
    createSaintTag(input: $input) {
      id
      saintId
      tagId
    }
  }
`;

const DELETE_SAINT_TAG = `
  mutation DeleteSaintTag($input: DeleteSaintTagInput!) {
    deleteSaintTag(input: $input) {
      id
    }
  }
`;

const CREATE_ATTENDANCE = `
  mutation CreateAttendance($input: CreateAttendanceInput!) {
    createAttendance(input: $input) {
      id
      meetingId
      saintId
    }
  }
`;

const DELETE_ATTENDANCE = `
  mutation DeleteAttendance($input: DeleteAttendanceInput!) {
    deleteAttendance(input: $input) {
      id
    }
  }
`;

function expectUnauthorized<T>(
  response: GraphQLResponse<T>,
  field: keyof T,
) {
  expect(response.errors?.length).toBeGreaterThan(0);
  expect(response.errors?.[0]?.message).toMatch(/not authorized|unauthorized/i);
  expect(response.data?.[field]).toBeFalsy();
}

async function openAs(browser: Browser, storageState: string, path = '/') {
  const context = await browser.newContext({
    storageState,
    baseURL: 'http://localhost:5173',
  });
  const page = await context.newPage();

  await page.goto(path);
  if (path === '/') {
    await expect(
      page.getByRole('heading', { name: /^dashboard$/i, level: 1 }),
    ).toBeVisible({ timeout: 30_000 });
  }

  return { context, page };
}

test('only admins can create tags through the data API', async ({ browser }) => {
  const run = `e2e-auth-${Date.now()}`;
  const adminTagName = `${run}-admin`;
  const viewerTagName = `${run}-viewer`;

  const admin = await openAs(browser, adminAuthFile);
  const viewer = await openAs(browser, viewerAuthFile);

  try {
    const adminCreate = await graphql<{ createTag: { id: string } }>(
      admin.page,
      CREATE_TAG,
      {
        input: {
          name: adminTagName,
          nameKey: adminTagName.toLowerCase(),
        },
      },
    );

    expect(adminCreate.errors).toBeUndefined();
    expect(adminCreate.data?.createTag.id).toBeTruthy();

    const viewerCreate = await graphql<{ createTag: { id: string } }>(
      viewer.page,
      CREATE_TAG,
      {
        input: {
          name: viewerTagName,
          nameKey: viewerTagName.toLowerCase(),
        },
      },
    );

    expectUnauthorized(viewerCreate, 'createTag');

    const listed = await graphql<{
      listTags: { items: { id: string; name: string }[] };
    }>(admin.page, LIST_TAGS, { filter: { name: { eq: viewerTagName } } });

    expect(listed.errors).toBeUndefined();
    expect(listed.data?.listTags.items ?? []).toHaveLength(0);

    const tagId = adminCreate.data?.createTag.id;
    if (tagId) {
      const deleted = await graphql(admin.page, DELETE_TAG, {
        input: { id: tagId },
      });
      expect(deleted.errors).toBeUndefined();
    }
  } finally {
    await viewer.context.close();
    await admin.context.close();
  }
});

test('operator can write attendance and visitors but is rejected on all other writes', async ({
  browser,
}) => {
  const run = `e2e-op-${Date.now()}`;
  const admin = await openAs(browser, adminAuthFile);
  const operator = await openAs(browser, operatorAuthFile);

  let tagId: string | undefined;
  let meetingTypeId: string | undefined;
  let meetingId: string | undefined;
  let existingSaintId: string | undefined;
  let visitorSaintId: string | undefined;
  let visitorSaintTagId: string | undefined;
  let attendanceId: string | undefined;

  try {
    // Seed fixtures as admin
    const tagRes = await graphql<{ createTag: { id: string } }>(
      admin.page,
      CREATE_TAG,
      { input: { name: `Tag ${run}`, nameKey: `tag ${run}`.toLowerCase() } },
    );
    expect(tagRes.errors).toBeUndefined();
    tagId = tagRes.data?.createTag.id;
    expect(tagId).toBeTruthy();

    const typeRes = await graphql<{ createMeetingType: { id: string } }>(
      admin.page,
      CREATE_MEETING_TYPE,
      { input: { name: `Type ${run}`, nameKey: `type ${run}`.toLowerCase() } },
    );
    expect(typeRes.errors).toBeUndefined();
    meetingTypeId = typeRes.data?.createMeetingType.id;
    expect(meetingTypeId).toBeTruthy();

    const meetingRes = await graphql<{ createMeeting: { id: string } }>(
      admin.page,
      CREATE_MEETING,
      { input: { meetingTypeId, date: '2026-10-12' } },
    );
    expect(meetingRes.errors).toBeUndefined();
    meetingId = meetingRes.data?.createMeeting.id;
    expect(meetingId).toBeTruthy();

    const saintRes = await graphql<{ createSaint: { id: string } }>(
      admin.page,
      CREATE_SAINT,
      {
        input: {
          firstName: 'Existing',
          lastName: `Saint ${run}`,
          gender: 'MALE',
          isActive: true,
        },
      },
    );
    expect(saintRes.errors).toBeUndefined();
    existingSaintId = saintRes.data?.createSaint.id;
    expect(existingSaintId).toBeTruthy();

    // Operator ALLOWED: create a saint (visitor)
    const opCreateSaint = await graphql<{ createSaint: { id: string } }>(
      operator.page,
      CREATE_SAINT,
      {
        input: {
          firstName: 'Visitor',
          lastName: `Guest ${run}`,
          gender: 'FEMALE',
          isActive: true,
        },
      },
    );
    expect(opCreateSaint.errors).toBeUndefined();
    visitorSaintId = opCreateSaint.data?.createSaint.id;
    expect(visitorSaintId).toBeTruthy();

    // Operator ALLOWED: assign a tag to the created saint
    const opCreateSaintTag = await graphql<{ createSaintTag: { id: string } }>(
      operator.page,
      CREATE_SAINT_TAG,
      {
        input: {
          saintId: visitorSaintId,
          tagId,
          pairKey: `${visitorSaintId}#${tagId}`,
        },
      },
    );
    expect(opCreateSaintTag.errors).toBeUndefined();
    visitorSaintTagId = opCreateSaintTag.data?.createSaintTag.id;
    expect(visitorSaintTagId).toBeTruthy();

    // Operator ALLOWED: create and delete an attendance record
    const opCreateAttendance = await graphql<{
      createAttendance: { id: string };
    }>(operator.page, CREATE_ATTENDANCE, {
      input: {
        id: `${meetingId}#${visitorSaintId}`,
        meetingId,
        saintId: visitorSaintId,
      },
    });
    expect(opCreateAttendance.errors).toBeUndefined();
    attendanceId = opCreateAttendance.data?.createAttendance.id;
    expect(attendanceId).toBeTruthy();

    const opDeleteAttendance = await graphql<{
      deleteAttendance: { id: string };
    }>(operator.page, DELETE_ATTENDANCE, {
      input: { id: attendanceId },
    });
    expect(opDeleteAttendance.errors).toBeUndefined();
    expect(opDeleteAttendance.data?.deleteAttendance.id).toBe(attendanceId);
    attendanceId = undefined;

    // Operator REJECTED: update or delete a saint
    expectUnauthorized(
      await graphql<{ updateSaint: { id: string } }>(
        operator.page,
        UPDATE_SAINT,
        { input: { id: existingSaintId, lastName: 'Hacked' } },
      ),
      'updateSaint',
    );
    expectUnauthorized(
      await graphql<{ deleteSaint: { id: string } }>(
        operator.page,
        DELETE_SAINT,
        { input: { id: existingSaintId } },
      ),
      'deleteSaint',
    );

    // Operator REJECTED: create, update, or delete a meeting
    expectUnauthorized(
      await graphql<{ createMeeting: { id: string } }>(
        operator.page,
        CREATE_MEETING,
        { input: { meetingTypeId, date: '2026-10-13' } },
      ),
      'createMeeting',
    );
    expectUnauthorized(
      await graphql<{ updateMeeting: { id: string } }>(
        operator.page,
        UPDATE_MEETING,
        { input: { id: meetingId, notes: 'Hacked' } },
      ),
      'updateMeeting',
    );
    expectUnauthorized(
      await graphql<{ deleteMeeting: { id: string } }>(
        operator.page,
        DELETE_MEETING,
        { input: { id: meetingId } },
      ),
      'deleteMeeting',
    );

    // Operator REJECTED: create, update, or delete a meeting type
    expectUnauthorized(
      await graphql<{ createMeetingType: { id: string } }>(
        operator.page,
        CREATE_MEETING_TYPE,
        {
          input: {
            name: `Forbidden Type ${run}`,
            nameKey: `forbidden type ${run}`.toLowerCase(),
          },
        },
      ),
      'createMeetingType',
    );
    expectUnauthorized(
      await graphql<{ updateMeetingType: { id: string } }>(
        operator.page,
        UPDATE_MEETING_TYPE,
        { input: { id: meetingTypeId, name: 'Hacked Type' } },
      ),
      'updateMeetingType',
    );
    expectUnauthorized(
      await graphql<{ deleteMeetingType: { id: string } }>(
        operator.page,
        DELETE_MEETING_TYPE,
        { input: { id: meetingTypeId } },
      ),
      'deleteMeetingType',
    );

    // Operator REJECTED: create, update, or delete a tag
    expectUnauthorized(
      await graphql<{ createTag: { id: string } }>(operator.page, CREATE_TAG, {
        input: {
          name: `Forbidden Tag ${run}`,
          nameKey: `forbidden tag ${run}`.toLowerCase(),
        },
      }),
      'createTag',
    );
    expectUnauthorized(
      await graphql<{ updateTag: { id: string } }>(operator.page, UPDATE_TAG, {
        input: { id: tagId, name: 'Hacked Tag' },
      }),
      'updateTag',
    );
    expectUnauthorized(
      await graphql<{ deleteTag: { id: string } }>(operator.page, DELETE_TAG, {
        input: { id: tagId },
      }),
      'deleteTag',
    );
  } finally {
    if (attendanceId) {
      await graphql(admin.page, DELETE_ATTENDANCE, {
        input: { id: attendanceId },
      }).catch(() => undefined);
    }
    if (visitorSaintTagId) {
      await graphql(admin.page, DELETE_SAINT_TAG, {
        input: { id: visitorSaintTagId },
      }).catch(() => undefined);
    }
    if (visitorSaintId) {
      await graphql(admin.page, DELETE_SAINT, {
        input: { id: visitorSaintId },
      }).catch(() => undefined);
    }
    if (existingSaintId) {
      await graphql(admin.page, DELETE_SAINT, {
        input: { id: existingSaintId },
      }).catch(() => undefined);
    }
    if (meetingId) {
      await graphql(admin.page, DELETE_MEETING, {
        input: { id: meetingId },
      }).catch(() => undefined);
    }
    if (meetingTypeId) {
      await graphql(admin.page, DELETE_MEETING_TYPE, {
        input: { id: meetingTypeId },
      }).catch(() => undefined);
    }
    if (tagId) {
      await graphql(admin.page, DELETE_TAG, {
        input: { id: tagId },
      }).catch(() => undefined);
    }
    await operator.context.close();
    await admin.context.close();
  }
});

test('admin-only UI controls stay hidden from operators and viewers across management pages', async ({
  browser,
}) => {
  const pages = [
    { path: '/saints', heading: 'Saints', createTestId: 'create-saint' },
    { path: '/meetings', heading: 'Meetings', createTestId: 'create-meeting' },
    {
      path: '/meeting-types',
      heading: 'Meeting Types',
      createTestId: 'create-meeting-type',
    },
    { path: '/tags', heading: 'Tags', createTestId: 'create-tag' },
  ];

  const admin = await openAs(browser, adminAuthFile);
  const operator = await openAs(browser, operatorAuthFile);
  const viewer = await openAs(browser, viewerAuthFile);

  try {
    for (const entry of pages) {
      await admin.page.goto(entry.path);
      await expect(
        admin.page.getByRole('heading', { name: entry.heading, level: 1 }),
      ).toBeVisible({ timeout: 30_000 });
      await expect(admin.page.getByTestId(entry.createTestId)).toBeVisible();

      for (const nonAdmin of [operator, viewer]) {
        await nonAdmin.page.goto(entry.path);
        await expect(
          nonAdmin.page.getByRole('heading', { name: entry.heading, level: 1 }),
        ).toBeVisible({ timeout: 30_000 });
        await expect(
          nonAdmin.page.getByTestId(entry.createTestId),
        ).toHaveCount(0);
      }
    }
  } finally {
    await viewer.context.close();
    await operator.context.close();
    await admin.context.close();
  }
});
