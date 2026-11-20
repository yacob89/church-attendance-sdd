// @vitest-environment node
import type { PostConfirmationTriggerEvent } from 'aws-lambda';
import {
  AdminAddUserToGroupCommand,
  AdminListGroupsForUserCommand,
} from '@aws-sdk/client-cognito-identity-provider';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  createPostConfirmationHandler,
  type CognitoGroupClient,
} from './handler';

function makeEvent(
  triggerSource: PostConfirmationTriggerEvent['triggerSource'],
): PostConfirmationTriggerEvent {
  return {
    version: '1',
    region: 'us-east-1',
    userPoolId: 'us-east-1_example',
    userName: 'user-123',
    callerContext: {
      awsSdkVersion: '3',
      clientId: 'client-123',
    },
    triggerSource,
    request: {
      userAttributes: {
        email: 'member@example.com',
      },
    },
    response: {},
  } as PostConfirmationTriggerEvent;
}

describe('post-confirmation handler', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('adds VIEWER when triggerSource is PostConfirmation_ConfirmSignUp and user has no managed group', async () => {
    const send = vi
      .fn()
      .mockResolvedValueOnce({ Groups: [] })
      .mockResolvedValueOnce({});
    const handler = createPostConfirmationHandler({
      send,
    } as unknown as CognitoGroupClient);
    const event = makeEvent('PostConfirmation_ConfirmSignUp');

    const result = await handler(event);

    expect(result).toBe(event);
    expect(send).toHaveBeenCalledTimes(2);
    expect(send.mock.calls[0][0]).toBeInstanceOf(AdminListGroupsForUserCommand);
    expect(send.mock.calls[0][0].input).toEqual({
      UserPoolId: 'us-east-1_example',
      Username: 'user-123',
    });
    expect(send.mock.calls[1][0]).toBeInstanceOf(AdminAddUserToGroupCommand);
    expect(send.mock.calls[1][0].input).toEqual({
      UserPoolId: 'us-east-1_example',
      Username: 'user-123',
      GroupName: 'VIEWER',
    });
  });

  it('makes no SDK calls when triggerSource is PostConfirmation_ConfirmForgotPassword', async () => {
    const send = vi.fn();
    const handler = createPostConfirmationHandler({
      send,
    } as unknown as CognitoGroupClient);
    const event = makeEvent('PostConfirmation_ConfirmForgotPassword');

    const result = await handler(event);

    expect(result).toBe(event);
    expect(send).not.toHaveBeenCalled();
  });

  it('skips adding VIEWER when user already holds ADMIN', async () => {
    const send = vi.fn().mockResolvedValueOnce({
      Groups: [{ GroupName: 'ADMIN' }],
    });
    const handler = createPostConfirmationHandler({
      send,
    } as unknown as CognitoGroupClient);
    const event = makeEvent('PostConfirmation_ConfirmSignUp');

    const result = await handler(event);

    expect(result).toBe(event);
    expect(send).toHaveBeenCalledTimes(1);
    expect(send.mock.calls[0][0]).toBeInstanceOf(AdminListGroupsForUserCommand);
  });

  it('skips adding VIEWER when user already holds OPERATOR', async () => {
    const send = vi.fn().mockResolvedValueOnce({
      Groups: [{ GroupName: 'OPERATOR' }],
    });
    const handler = createPostConfirmationHandler({
      send,
    } as unknown as CognitoGroupClient);
    const event = makeEvent('PostConfirmation_ConfirmSignUp');

    const result = await handler(event);

    expect(result).toBe(event);
    expect(send).toHaveBeenCalledTimes(1);
    expect(send.mock.calls[0][0]).toBeInstanceOf(AdminListGroupsForUserCommand);
  });

  it('skips adding VIEWER when user already holds VIEWER', async () => {
    const send = vi.fn().mockResolvedValueOnce({
      Groups: [{ GroupName: 'VIEWER' }],
    });
    const handler = createPostConfirmationHandler({
      send,
    } as unknown as CognitoGroupClient);
    const event = makeEvent('PostConfirmation_ConfirmSignUp');

    const result = await handler(event);

    expect(result).toBe(event);
    expect(send).toHaveBeenCalledTimes(1);
    expect(send.mock.calls[0][0]).toBeInstanceOf(AdminListGroupsForUserCommand);
  });

  it('logs structured error details without email and still returns the event when Cognito fails', async () => {
    const sdkError = new Error('Cognito throttling');
    const send = vi.fn().mockRejectedValueOnce(sdkError);
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const handler = createPostConfirmationHandler({
      send,
    } as unknown as CognitoGroupClient);
    const event = makeEvent('PostConfirmation_ConfirmSignUp');

    const result = await handler(event);

    expect(result).toBe(event);
    expect(errorSpy).toHaveBeenCalledTimes(1);
    expect(errorSpy).toHaveBeenCalledWith(
      expect.any(String),
      {
        userPoolId: 'us-east-1_example',
        userName: 'user-123',
        triggerSource: 'PostConfirmation_ConfirmSignUp',
        error: sdkError,
      },
    );
  });
});
