import { CognitoIdentityProviderClient } from '@aws-sdk/client-cognito-identity-provider';
import { loadAuthOutputs } from './lib/amplify-outputs.mjs';
import {
  addUserToViewerGroup,
  listCognitoUsers,
  listUserGroups,
  needsViewerGroup,
} from './lib/cognito-users.mjs';

const dryRun = process.argv.includes('--dry-run');

const { userPoolId, region } = await loadAuthOutputs();
const client = new CognitoIdentityProviderClient({ region });

const users = await listCognitoUsers(client, { userPoolId });

let updated = 0;
let skipped = 0;

for (const user of users) {
  const username = user.Username;
  if (!username) {
    continue;
  }

  const email = user.Attributes?.find((attr) => attr.Name === 'email')?.Value;
  const label = email && email !== username ? `${email} (${username})` : username;

  const groups = await listUserGroups(client, { userPoolId, username });

  if (needsViewerGroup(groups)) {
    if (dryRun) {
      console.log(`[dry-run] would add VIEWER to ${label}`);
    } else {
      await addUserToViewerGroup(client, { userPoolId, username });
      console.log(`Added VIEWER to ${label}`);
    }
    updated += 1;
  } else {
    console.log(`Skipped ${label} (groups: ${groups.join(', ')})`);
    skipped += 1;
  }
}

if (dryRun) {
  console.log(
    `Dry run complete: ${updated} would be updated, ${skipped} skipped (total: ${users.length}).`,
  );
} else {
  console.log(
    `Backfill complete: ${updated} updated, ${skipped} skipped (total: ${users.length}).`,
  );
  if (updated > 0) {
    console.log(
      'Backfilled users must sign out and sign in again for the VIEWER group to appear in their token.',
    );
  }
}
