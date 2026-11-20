import { getDataClient } from '@/shared/data/client';
import { unwrap } from '@/shared/data/errors';

export type HeadcountRow = {
  meetingId: string;
  brothers: number;
  sisters: number;
  confirmedByName: string;
  confirmedAt: string;
};

export interface HeadcountStore {
  get(meetingId: string): Promise<HeadcountRow | undefined>;
  create(data: HeadcountRow): Promise<HeadcountRow>;
  update(data: HeadcountRow): Promise<HeadcountRow>;
}

function toRow(row: HeadcountRow): HeadcountRow {
  return {
    meetingId: row.meetingId,
    brothers: row.brothers,
    sisters: row.sisters,
    confirmedByName: row.confirmedByName,
    confirmedAt: row.confirmedAt,
  };
}

export function createAmplifyHeadcountStore(
  client: ReturnType<typeof getDataClient> = getDataClient(),
): HeadcountStore {
  return {
    async get(meetingId) {
      const result = await client.models.MeetingHeadcount.get({ meetingId });
      if (result.errors?.length) {
        unwrap(result);
      }

      return result.data ? toRow(result.data) : undefined;
    },

    async create(data) {
      return toRow(unwrap(await client.models.MeetingHeadcount.create(data)));
    },

    async update(data) {
      return toRow(unwrap(await client.models.MeetingHeadcount.update(data)));
    },
  };
}
