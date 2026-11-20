import {
  AdminAddUserToGroupCommand,
  AdminCreateUserCommand,
  AdminGetUserCommand,
  AdminListGroupsForUserCommand,
  AdminRemoveUserFromGroupCommand,
  AdminSetUserPasswordCommand,
  AdminUpdateUserAttributesCommand,
  ListUsersCommand,
} from '@aws-sdk/client-cognito-identity-provider';

const MANAGED_GROUPS = ['ADMIN', 'VIEWER'];

export function needsViewerGroup(groups = []) {
  const names = groups.map((entry) =>
    typeof entry === 'string' ? entry : entry?.GroupName,
  );
  return !names.some((name) => MANAGED_GROUPS.includes(name));
}

export async function listCognitoUsers(client, { userPoolId }) {
  const users = [];
  let paginationToken;

  do {
    const response = await client.send(
      new ListUsersCommand({
        UserPoolId: userPoolId,
        PaginationToken: paginationToken,
      }),
    );

    if (response.Users) {
      users.push(...response.Users);
    }

    paginationToken = response.PaginationToken;
  } while (paginationToken);

  return users;
}

export async function listUserGroups(client, { userPoolId, username }) {
  const groups = [];
  let nextToken;

  do {
    const response = await client.send(
      new AdminListGroupsForUserCommand({
        UserPoolId: userPoolId,
        Username: username,
        NextToken: nextToken,
      }),
    );

    if (response.Groups) {
      groups.push(
        ...response.Groups.map((entry) => entry.GroupName).filter(Boolean),
      );
    }

    nextToken = response.NextToken;
  } while (nextToken);

  return groups;
}

export async function addUserToViewerGroup(client, { userPoolId, username }) {
  await client.send(
    new AdminAddUserToGroupCommand({
      UserPoolId: userPoolId,
      Username: username,
      GroupName: 'VIEWER',
    }),
  );
}

export async function ensureCognitoUser(client, { userPoolId, email, password }) {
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
}

export async function setUserRole(client, { userPoolId, email, group }) {
  if (!MANAGED_GROUPS.includes(group)) {
    throw new Error(`Unsupported group "${group}". Use one of ${MANAGED_GROUPS.join(', ')}.`);
  }

  const { Groups = [] } = await client.send(
    new AdminListGroupsForUserCommand({ UserPoolId: userPoolId, Username: email }),
  );

  const current = new Set(Groups.map((entry) => entry.GroupName));
  for (const managedGroup of MANAGED_GROUPS) {
    if (managedGroup !== group && current.has(managedGroup)) {
      await client.send(
        new AdminRemoveUserFromGroupCommand({
          UserPoolId: userPoolId,
          Username: email,
          GroupName: managedGroup,
        }),
      );
    }
  }

  if (!current.has(group)) {
    await client.send(
      new AdminAddUserToGroupCommand({
        UserPoolId: userPoolId,
        Username: email,
        GroupName: group,
      }),
    );
  }
}
