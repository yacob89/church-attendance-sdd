import { readFile } from 'node:fs/promises';

const outputsUrl = new URL('../../amplify_outputs.json', import.meta.url);

export async function loadAuthOutputs() {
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

  return { userPoolId, region };
}
