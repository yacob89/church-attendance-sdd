import type { Page } from '@playwright/test';

type Bridge = {
  accessToken: () => Promise<string | undefined>;
  graphqlEndpoint: string;
};

declare global {
  interface Window {
    __e2e?: Bridge;
  }
}

export type GraphQLResponse<T> = {
  data?: T | null;
  errors?: { message: string; errorType?: string }[];
};

/**
 * Sends a raw GraphQL request using the signed-in page's token. Used by E2E
 * tests to arrange records that belong to features owned by another spec.
 */
export async function graphql<T>(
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
