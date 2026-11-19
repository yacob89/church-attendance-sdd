import { getDataClient } from './dataClient';

export async function listMyProfiles() {
  const { data, errors } = await getDataClient().models.UserProfile.list();

  if (errors?.length) {
    throw new Error(errors.map((error) => error.message).join('; '));
  }

  return data;
}

export async function createProfile(input: {
  displayName: string;
  bio?: string | null;
}) {
  const { data, errors } = await getDataClient().models.UserProfile.create(input);

  if (errors?.length) {
    throw new Error(errors.map((error) => error.message).join('; '));
  }

  return data;
}
