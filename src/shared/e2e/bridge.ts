import { fetchAuthSession } from 'aws-amplify/auth';
import outputs from '../../../amplify_outputs.json';

export type E2EBridge = {
  accessToken: () => Promise<string | undefined>;
  graphqlEndpoint: string;
};

declare global {
  interface Window {
    __e2e?: E2EBridge;
  }
}

export function installE2EBridge() {
  if (typeof window === 'undefined' || !import.meta.env.DEV) {
    return;
  }

  window.__e2e = {
    graphqlEndpoint: outputs.data?.url ?? '',
    async accessToken() {
      const session = await fetchAuthSession();
      return session.tokens?.accessToken.toString();
    },
  };
}
