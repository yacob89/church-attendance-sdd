import { expect, test, type Browser, type Page } from '@playwright/test';

type Bridge = {
  accessToken: () => Promise<string | undefined>;
  graphqlEndpoint: string;
};

type GraphQLResponse<T> = {
  data?: T | null;
  errors?: { message: string; errorType?: string }[];
};

const adminAuthFile = 'playwright/.auth/admin.json';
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

async function graphql<T>(
  page: Page,
  query: string,
  variables: Record<string, unknown>,
): Promise<GraphQLResponse<T>> {
  return (await page.evaluate(
    async ({ query, variables }) => {
      const bridge = (window as unknown as { __e2e?: Bridge }).__e2e;
      if (!bridge) {
        throw new Error('The E2E bridge is unavailable. Run the dev server.');
      }

      const token = await bridge.accessToken();
      if (!token) {
        throw new Error('No access token available for the signed-in user.');
      }

      const response = await fetch(bridge.graphqlEndpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: token,
        },
        body: JSON.stringify({ query, variables }),
      });

      return response.json();
    },
    { query, variables },
  )) as GraphQLResponse<T>;
}

async function openAs(browser: Browser, storageState: string) {
  const context = await browser.newContext({
    storageState,
    baseURL: 'http://localhost:5173',
  });
  const page = await context.newPage();

  await page.goto('/');
  await expect(
    page.getByRole('heading', { name: /^dashboard$/i, level: 1 }),
  ).toBeVisible({ timeout: 30_000 });

  return { context, page };
}

test('only admins can create tags through the data API', async ({ browser }) => {
  const run = `e2e-auth-${Date.now()}`;
  const adminTagName = `${run}-admin`;
  const viewerTagName = `${run}-viewer`;

  const admin = await openAs(browser, adminAuthFile);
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

  const viewer = await openAs(browser, viewerAuthFile);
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

  expect(viewerCreate.errors?.length).toBeGreaterThan(0);
  expect(viewerCreate.errors?.[0]?.message).toMatch(/not authorized|unauthorized/i);
  expect(viewerCreate.data?.createTag).toBeFalsy();

  const listed = await graphql<{
    listTags: { items: { id: string; name: string }[] };
  }>(admin.page, LIST_TAGS, { filter: { name: { eq: viewerTagName } } });

  expect(listed.errors).toBeUndefined();
  expect(listed.data?.listTags.items ?? []).toHaveLength(0);

  const tagId = adminCreate.data?.createTag.id;
  if (tagId) {
    const deleted = await graphql(admin.page, DELETE_TAG, { input: { id: tagId } });
    expect(deleted.errors).toBeUndefined();
  }

  await admin.context.close();
  await viewer.context.close();
});
