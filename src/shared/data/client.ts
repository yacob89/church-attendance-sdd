import { generateClient } from 'aws-amplify/data';
import type { Schema } from '../../../amplify/data/resource';

let client: ReturnType<typeof generateClient<Schema>> | undefined;

export function getDataClient() {
  client ??= generateClient<Schema>();
  return client;
}
