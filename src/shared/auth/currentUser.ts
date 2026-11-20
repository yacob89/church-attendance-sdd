import { fetchAuthSession, getCurrentUser } from 'aws-amplify/auth';

export async function getCurrentUserDisplayName(): Promise<string> {
  try {
    const [session, user] = await Promise.all([
      fetchAuthSession().catch(() => undefined),
      getCurrentUser().catch(() => undefined),
    ]);

    const idPayload = session?.tokens?.idToken?.payload;
    const nameClaim = idPayload?.name;
    if (typeof nameClaim === 'string' && nameClaim.trim()) {
      return nameClaim.trim();
    }

    const emailClaim = idPayload?.email;
    if (typeof emailClaim === 'string' && emailClaim.trim()) {
      return emailClaim.trim();
    }

    const loginId = user?.signInDetails?.loginId;
    if (typeof loginId === 'string' && loginId.trim()) {
      return loginId.trim();
    }

    if (user?.username?.trim()) {
      return user.username.trim();
    }
  } catch {
    // Fall back when auth session is unavailable (e.g. unit tests).
  }

  return 'Unknown user';
}
