import { getCurrentUserDisplayName } from '@/shared/auth/currentUser';
import {
  validateHeadcountNumbers,
  type HeadcountRecord,
} from '../domain/headcount';
import { isAlreadyExistsError } from './attendanceRepository';
import type { HeadcountRow, HeadcountStore } from './headcountStore';

export type ConfirmHeadcountInput = {
  brothers: number;
  sisters: number;
  confirmedByName?: string;
  confirmedAt?: string;
};

export interface HeadcountRepository {
  get(meetingId: string): Promise<HeadcountRecord | undefined>;
  confirm(
    meetingId: string,
    input: ConfirmHeadcountInput,
  ): Promise<HeadcountRecord>;
}

export type HeadcountRepositoryOptions = {
  getConfirmingUserName?: () => Promise<string>;
  now?: () => Date;
};

function toRecord(row: HeadcountRow): HeadcountRecord {
  return {
    ...row,
    total: row.brothers + row.sisters,
  };
}

export function createHeadcountRepository(
  store: HeadcountStore,
  options: HeadcountRepositoryOptions = {},
): HeadcountRepository {
  const getConfirmingUserName =
    options.getConfirmingUserName ?? getCurrentUserDisplayName;
  const now = options.now ?? (() => new Date());

  return {
    async get(meetingId) {
      const row = await store.get(meetingId);
      return row ? toRecord(row) : undefined;
    },

    async confirm(meetingId, input) {
      const { brothers, sisters } = validateHeadcountNumbers(input);
      const explicitName = input.confirmedByName?.trim();
      const confirmedByName =
        explicitName && explicitName.length > 0
          ? explicitName
          : (await getConfirmingUserName()).trim() || 'Unknown user';
      const confirmedAt = input.confirmedAt ?? now().toISOString();

      const payload: HeadcountRow = {
        meetingId,
        brothers,
        sisters,
        confirmedByName,
        confirmedAt,
      };

      const existing = await store.get(meetingId);
      if (existing) {
        return toRecord(await store.update(payload));
      }

      try {
        return toRecord(await store.create(payload));
      } catch (error) {
        if (!isAlreadyExistsError(error)) {
          throw error;
        }
        return toRecord(await store.update(payload));
      }
    },
  };
}
