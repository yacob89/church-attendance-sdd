// @vitest-environment node
import { ListUsersCommand } from '@aws-sdk/client-cognito-identity-provider';
import { describe, expect, it, vi } from 'vitest';
import { listCognitoUsers, needsViewerGroup } from './cognito-users.mjs';

describe('needsViewerGroup', () => {
  it('returns true for groupless users', () => {
    expect(needsViewerGroup([])).toBe(true);
    expect(needsViewerGroup()).toBe(true);
  });

  it('returns false for users already in VIEWER', () => {
    expect(needsViewerGroup(['VIEWER'])).toBe(false);
    expect(needsViewerGroup([{ GroupName: 'VIEWER' }])).toBe(false);
  });

  it('returns false for users already in ADMIN', () => {
    expect(needsViewerGroup(['ADMIN'])).toBe(false);
    expect(needsViewerGroup([{ GroupName: 'ADMIN' }])).toBe(false);
  });

  it('returns false for users in both ADMIN and VIEWER', () => {
    expect(needsViewerGroup(['ADMIN', 'VIEWER'])).toBe(false);
    expect(
      needsViewerGroup([{ GroupName: 'ADMIN' }, { GroupName: 'VIEWER' }]),
    ).toBe(false);
  });

  it('returns true for users with only unmanaged groups', () => {
    expect(needsViewerGroup(['OTHER'])).toBe(true);
  });
});

describe('listCognitoUsers', () => {
  it('paginates through all pages of ListUsersCommand', async () => {
    const send = vi
      .fn()
      .mockResolvedValueOnce({
        Users: [{ Username: 'user-1' }, { Username: 'user-2' }],
        PaginationToken: 'token-1',
      })
      .mockResolvedValueOnce({
        Users: [{ Username: 'user-3' }],
      });

    const users = await listCognitoUsers(
      { send },
      { userPoolId: 'us-east-1_example' },
    );

    expect(users).toEqual([
      { Username: 'user-1' },
      { Username: 'user-2' },
      { Username: 'user-3' },
    ]);
    expect(send).toHaveBeenCalledTimes(2);
    expect(send.mock.calls[0][0]).toBeInstanceOf(ListUsersCommand);
    expect(send.mock.calls[0][0].input).toEqual({
      UserPoolId: 'us-east-1_example',
      PaginationToken: undefined,
    });
    expect(send.mock.calls[1][0]).toBeInstanceOf(ListUsersCommand);
    expect(send.mock.calls[1][0].input).toEqual({
      UserPoolId: 'us-east-1_example',
      PaginationToken: 'token-1',
    });
  });
});
