import { getDataClient } from '@/shared/data/client';
import { unwrap } from '@/shared/data/errors';

export type MeetingBase = {
  id: string;
  meetingTypeId: string;
  date: string;
  notes: string | null;
  attendanceRecordedAt: string | null;
};

export type MeetingTypeLookup = {
  id: string;
  name: string;
  isActive: boolean;
};

type MeetingRow = {
  id: string;
  meetingTypeId: string;
  date: string;
  notes?: string | null;
  attendanceRecordedAt?: string | null;
};

type MeetingTypeRow = {
  id: string;
  name: string;
  isActive?: boolean | null;
};

function toBase(row: MeetingRow): MeetingBase {
  return {
    id: row.id,
    meetingTypeId: row.meetingTypeId,
    date: row.date,
    notes: row.notes ?? null,
    attendanceRecordedAt: row.attendanceRecordedAt ?? null,
  };
}

function toLookup(row: MeetingTypeRow): MeetingTypeLookup {
  return {
    id: row.id,
    name: row.name,
    isActive: row.isActive ?? true,
  };
}

export interface MeetingStore {
  list(): Promise<MeetingBase[]>;
  find(id: string): Promise<MeetingBase | undefined>;
  create(data: {
    meetingTypeId: string;
    date: string;
    notes: string | null;
  }): Promise<MeetingBase>;
  update(
    id: string,
    data: { meetingTypeId: string; date: string; notes: string | null },
  ): Promise<MeetingBase>;
  delete(id: string): Promise<void>;
  listMeetingTypes(): Promise<MeetingTypeLookup[]>;
  findMeetingType(id: string): Promise<MeetingTypeLookup | undefined>;
  listAttendance(meetingId: string): Promise<{ id: string }[]>;
  listAllAttendance(): Promise<{ meetingId: string }[]>;
  deleteAttendance(id: string): Promise<void>;
}

export function createAmplifyMeetingStore(): MeetingStore {
  const client = getDataClient();

  return {
    async list() {
      const rows = unwrap(await client.models.Meeting.list());
      return rows.map(toBase);
    },

    async find(id) {
      const row = unwrap(await client.models.Meeting.get({ id }));
      return row ? toBase(row) : undefined;
    },

    async create(data) {
      return toBase(unwrap(await client.models.Meeting.create(data)));
    },

    async update(id, data) {
      return toBase(unwrap(await client.models.Meeting.update({ id, ...data })));
    },

    async delete(id) {
      unwrap(await client.models.Meeting.delete({ id }));
    },

    async listMeetingTypes() {
      const rows = unwrap(await client.models.MeetingType.list());
      return rows.map(toLookup);
    },

    async findMeetingType(id) {
      const row = unwrap(await client.models.MeetingType.get({ id }));
      return row ? toLookup(row) : undefined;
    },

    async listAttendance(meetingId) {
      const rows = unwrap(
        await client.models.Attendance.list({
          filter: { meetingId: { eq: meetingId } },
        }),
      );

      return rows.map((row) => ({ id: row.id }));
    },

    async listAllAttendance() {
      const rows = unwrap(await client.models.Attendance.list());
      return rows.map((row) => ({ meetingId: row.meetingId }));
    },

    async deleteAttendance(id) {
      unwrap(await client.models.Attendance.delete({ id }));
    },
  };
}
