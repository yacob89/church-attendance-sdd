import { CognitoIdentityProviderClient } from '@aws-sdk/client-cognito-identity-provider';
import { loadAuthOutputs } from './lib/amplify-outputs.mjs';
import { ensureCognitoUser, setUserRole } from './lib/cognito-users.mjs';

const { userPoolId, region } = await loadAuthOutputs();

const users = [
  {
    email: process.env.E2E_ADMIN_EMAIL ?? 'e2e-admin@example.com',
    password: process.env.E2E_ADMIN_PASSWORD ?? 'E2e-Passw0rd!2026',
    group: 'ADMIN',
  },
  {
    email: process.env.E2E_OPERATOR_EMAIL ?? 'e2e-operator@example.com',
    password: process.env.E2E_OPERATOR_PASSWORD ?? 'E2e-Passw0rd!2026',
    group: 'OPERATOR',
  },
  {
    email: process.env.E2E_VIEWER_EMAIL ?? 'e2e-viewer@example.com',
    password: process.env.E2E_VIEWER_PASSWORD ?? 'E2e-Passw0rd!2026',
    group: 'VIEWER',
  },
];

const client = new CognitoIdentityProviderClient({ region });

for (const user of users) {
  await ensureCognitoUser(client, { userPoolId, ...user });
  await setUserRole(client, {
    userPoolId,
    email: user.email,
    group: user.group,
    exact: true,
  });
  console.log(`E2E ${user.group} user ready: ${user.email}`);
}
