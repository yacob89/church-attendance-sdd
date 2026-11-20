import { CognitoIdentityProviderClient } from '@aws-sdk/client-cognito-identity-provider';
import { loadAuthOutputs } from './lib/amplify-outputs.mjs';
import { setUserRole } from './lib/cognito-users.mjs';

const email = process.argv[2] ?? process.env.OPERATOR_EMAIL;

if (!email) {
  console.error('Usage: node scripts/assign-operator.mjs <email>');
  process.exit(1);
}

const { userPoolId, region } = await loadAuthOutputs();
const client = new CognitoIdentityProviderClient({ region });

await setUserRole(client, { userPoolId, email, group: 'OPERATOR' });

console.log(`OPERATOR granted to ${email}.`);
console.log('The user must sign out and sign in again for the new role to take effect.');
