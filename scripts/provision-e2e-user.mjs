import { readFile } from 'node:fs/promises';
import {
  AdminCreateUserCommand,
  AdminGetUserCommand,
  AdminSetUserPasswordCommand,
  AdminUpdateUserAttributesCommand,
  CognitoIdentityProviderClient,
} from '@aws-sdk/client-cognito-identity-provider';

const outputsUrl = new URL('../amplify_outputs.json', import.meta.url);

let outputs;
try {
  outputs = JSON.parse(await readFile(outputsUrl, { encoding: 'utf8' }));
} catch {
  throw new Error(
    'amplify_outputs.json not found. Run `npm run sandbox:once` (with AWS credentials) first.',
  );
}

const userPoolId = outputs.auth?.user_pool_id;
const region = outputs.auth?.aws_region ?? process.env.AWS_REGION;

if (!userPoolId || !region) {
  throw new Error(
    'amplify_outputs.json has no auth.user_pool_id or auth.aws_region. Run `npm run sandbox:once` first.',
  );
}

const email = process.env.E2E_USER_EMAIL ?? 'e2e-user@example.com';
const password = process.env.E2E_USER_PASSWORD ?? 'E2e-Passw0rd!2026';

const client = new CognitoIdentityProviderClient({ region });

try {
  await client.send(
    new AdminGetUserCommand({ UserPoolId: userPoolId, Username: email }),
  );
} catch (error) {
  if (error?.name !== 'UserNotFoundException') {
    throw error;
  }

  await client.send(
    new AdminCreateUserCommand({
      UserPoolId: userPoolId,
      Username: email,
      UserAttributes: [{ Name: 'email', Value: email }],
      MessageAction: 'SUPPRESS',
    }),
  );
}

await client.send(
  new AdminUpdateUserAttributesCommand({
    UserPoolId: userPoolId,
    Username: email,
    UserAttributes: [{ Name: 'email_verified', Value: 'true' }],
  }),
);

await client.send(
  new AdminSetUserPasswordCommand({
    UserPoolId: userPoolId,
    Username: email,
    Password: password,
    Permanent: true,
  }),
);

console.log(`E2E user ready: ${email}`);
