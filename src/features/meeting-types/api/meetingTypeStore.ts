import { getDataClient } from '@/shared/data/client';
import { unwrap } from '@/shared/data/errors';
import type { MeetingTypeRecord } from '../domain/meetingType';

type MeetingTypeRow = {
  id: string;
  name: string;
  nameKey: string;
  description?: string | null;
  isActive?: boolean | null;
};

function toRecord(row: MeetingTypeRow): MeetingTypeRecord {
  return {
    id: row.id,
    name: row.name,
    nameKey: row.nameKey,
    description: row.description ?? null,
    isActive: row.isActive ?? true,
  };
}

export type MeetingTypeWriteData = {
  name: string;
  nameKey: string;
  description: string | null;
};

export interface MeetingTypeStore {
  list(): Promise<MeetingTypeRecord[]>;
  findByNameKey(nameKey: string): Promise<MeetingTypeRecord | undefined>;
  create(data: MeetingTypeWriteData): Promise<MeetingTypeRecord>;
  update(id: string, data: MeetingTypeWriteData): Promise<MeetingTypeRecord>;
  setActive(id: string, isActive: boolean): Promise<void>;
  delete(id: string): Promise<void>;
  countMeetingsForType(typeId: string): Promise<number>;
}

export function createAmplifyMeetingTypeStore(): MeetingTypeStore {
  const client = getDataClient();

  return {
    async list() {
      const rows = unwrap(await client.models.MeetingType.list());

      return rows
        .map(toRecord)
        .sort((left, right) => left.name.localeCompare(right.name));
    },

    async findByNameKey(nameKey) {
      const rows = unwrap(
        await client.models.MeetingType.list({
          filter: { nameKey: { eq: nameKey } },
        }),
      );

      return rows[0] ? toRecord(rows[0]) : undefined;
    },

    async create(data) {
      return toRecord(unwrap(await client.models.MeetingType.create(data)));
    },

    async update(id, data) {
      return toRecord(
        unwrap(await client.models.MeetingType.update({ id, ...data })),
      );
    },

    async setActive(id, isActive) {
      unwrap(await client.models.MeetingType.update({ id, isActive }));
    },

    async delete(id) {
      unwrap(await client.models.MeetingType.delete({ id }));
    },

    async countMeetingsForType(typeId) {
      const rows = unwrap(
        await client.models.Meeting.list({
          filter: { meetingTypeId: { eq: typeId } },
        }),
      );

      return rows.length;
    },
  };
}
