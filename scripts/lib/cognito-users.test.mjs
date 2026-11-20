// @vitest-environment node
import {
  AdminAddUserToGroupCommand,
  AdminListGroupsForUserCommand,
  AdminRemoveUserFromGroupCommand,
  ListUsersCommand,
} from '@aws-sdk/client-cognito-identity-provider';
import { describe, expect, it, vi } from 'vitest';
import {
  listCognitoUsers,
  needsViewerGroup,
  setUserRole,
} from './cognito-users.mjs';

describe('needsViewerGroup', () => {
  it('returns true for groupless users', () => {
    expect(needsViewerGroup([])).toBe(true);
    expect(needsViewerGroup()).toBe(true);
  });

  it('returns false for users already in VIEWER', () => {
    expect(needsViewerGroup(['VIEWER'])).toBe(false);
    expect(needsViewerGroup([{ GroupName: 'VIEWER' }])).toBe(false);
  });

  it('returns false for users already in OPERATOR', () => {
    expect(needsViewerGroup(['OPERATOR'])).toBe(false);
    expect(needsViewerGroup([{ GroupName: 'OPERATOR' }])).toBe(false);
    expect(needsViewerGroup(['OPERATOR', 'VIEWER'])).toBe(false);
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

describe('setUserRole', () => {
  it('promotes a VIEWER to OPERATOR and removes VIEWER', async () => {
    const send = vi
      .fn()
      .mockResolvedValueOnce({ Groups: [{ GroupName: 'VIEWER' }] })
      .mockResolvedValue({});

    await setUserRole(
      { send },
      { userPoolId: 'us-east-1_example', email: 'op@example.com', group: 'OPERATOR' },
    );

    expect(send).toHaveBeenCalledTimes(3);
    expect(send.mock.calls[0][0]).toBeInstanceOf(AdminListGroupsForUserCommand);
    expect(send.mock.calls[1][0]).toBeInstanceOf(AdminRemoveUserFromGroupCommand);
    expect(send.mock.calls[1][0].input.GroupName).toBe('VIEWER');
    expect(send.mock.calls[2][0]).toBeInstanceOf(AdminAddUserToGroupCommand);
    expect(send.mock.calls[2][0].input.GroupName).toBe('OPERATOR');
  });

  it('promotes an OPERATOR to ADMIN and removes OPERATOR', async () => {
    const send = vi
      .fn()
      .mockResolvedValueOnce({ Groups: [{ GroupName: 'OPERATOR' }] })
      .mockResolvedValue({});

    await setUserRole(
      { send },
      { userPoolId: 'us-east-1_example', email: 'admin@example.com', group: 'ADMIN' },
    );

    expect(send).toHaveBeenCalledTimes(3);
    expect(send.mock.calls[1][0]).toBeInstanceOf(AdminRemoveUserFromGroupCommand);
    expect(send.mock.calls[1][0].input.GroupName).toBe('OPERATOR');
    expect(send.mock.calls[2][0]).toBeInstanceOf(AdminAddUserToGroupCommand);
    expect(send.mock.calls[2][0].input.GroupName).toBe('ADMIN');
  });

  it('never removes ADMIN when granting OPERATOR', async () => {
    const send = vi
      .fn()
      .mockResolvedValueOnce({ Groups: [{ GroupName: 'ADMIN' }] })
      .mockResolvedValue({});

    await setUserRole(
      { send },
      { userPoolId: 'us-east-1_example', email: 'admin@example.com', group: 'OPERATOR' },
    );

    expect(send).toHaveBeenCalledTimes(2);
    expect(send.mock.calls[0][0]).toBeInstanceOf(AdminListGroupsForUserCommand);
    expect(send.mock.calls[1][0]).toBeInstanceOf(AdminAddUserToGroupCommand);
    expect(send.mock.calls[1][0].input.GroupName).toBe('OPERATOR');
  });

  it('removes higher roles only when exact mode is explicitly requested', async () => {
    const send = vi
      .fn()
      .mockResolvedValueOnce({ Groups: [{ GroupName: 'ADMIN' }] })
      .mockResolvedValue({});

    await setUserRole(
      { send },
      {
        userPoolId: 'us-east-1_example',
        email: 'e2e@example.com',
        group: 'OPERATOR',
        exact: true,
      },
    );

    expect(send).toHaveBeenCalledTimes(3);
    expect(send.mock.calls[1][0]).toBeInstanceOf(AdminRemoveUserFromGroupCommand);
    expect(send.mock.calls[1][0].input.GroupName).toBe('ADMIN');
    expect(send.mock.calls[2][0]).toBeInstanceOf(AdminAddUserToGroupCommand);
    expect(send.mock.calls[2][0].input.GroupName).toBe('OPERATOR');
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
