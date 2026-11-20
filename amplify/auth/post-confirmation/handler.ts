import type { PostConfirmationTriggerEvent, PostConfirmationTriggerHandler } from 'aws-lambda';
import {
  AdminAddUserToGroupCommand,
  AdminListGroupsForUserCommand,
  CognitoIdentityProviderClient,
} from '@aws-sdk/client-cognito-identity-provider';

const MANAGED_GROUPS = new Set(['ADMIN', 'OPERATOR', 'VIEWER']);
const DEFAULT_GROUP = 'VIEWER';

export type CognitoGroupClient = Pick<CognitoIdentityProviderClient, 'send'>;

export function createPostConfirmationHandler(
  client: CognitoGroupClient,
): (event: PostConfirmationTriggerEvent) => Promise<PostConfirmationTriggerEvent> {
  return async (event) => {
    if (event.triggerSource !== 'PostConfirmation_ConfirmSignUp') {
      return event;
    }

    const { userPoolId, userName, triggerSource } = event;

    try {
      const { Groups = [] } = await client.send(
        new AdminListGroupsForUserCommand({
          UserPoolId: userPoolId,
          Username: userName,
        }),
      );

      const hasManagedGroup = Groups.some(
        (group) => group.GroupName !== undefined && MANAGED_GROUPS.has(group.GroupName),
      );

      if (!hasManagedGroup) {
        await client.send(
          new AdminAddUserToGroupCommand({
            UserPoolId: userPoolId,
            Username: userName,
            GroupName: DEFAULT_GROUP,
          }),
        );
      }
    } catch (error) {
      console.error('Failed to assign default VIEWER group during post-confirmation', {
        userPoolId,
        userName,
        triggerSource,
        error,
      });
    }

    return event;
  };
}

const defaultClient = new CognitoIdentityProviderClient();

export const handler: PostConfirmationTriggerHandler =
  createPostConfirmationHandler(defaultClient);
