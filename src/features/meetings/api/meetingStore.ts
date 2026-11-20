import { getDataClient } from '@/shared/data/client';
import { unwrap } from '@/shared/data/errors';
import { listAll } from '@/shared/data/listAll';
import {
  normalizeAttendanceMode,
  type AttendanceMode,
} from '../domain/meeting';

export type MeetingBase = {
  id: string;
  meetingTypeId: string;
  date: string;
  notes: string | null;
  attendanceMode: AttendanceMode;
};

export type MeetingTypeLookup = {
  id: string;
  name: string;
  isActive: boolean;
};

export type MeetingHeadcountLookup = {
  meetingId: string;
  brothers: number;
  sisters: number;
  confirmedByName: string;
  confirmedAt: string;
};

type MeetingRow = {
  id: string;
  meetingTypeId: string;
  date: string;
  notes?: string | null;
  attendanceMode?: AttendanceMode | null;
};

type MeetingTypeRow = {
  id: string;
  name: string;
  isActive?: boolean | null;
};

type MeetingHeadcountRow = {
  meetingId: string;
  brothers: number;
  sisters: number;
  confirmedByName: string;
  confirmedAt: string;
};

function toBase(row: MeetingRow): MeetingBase {
  return {
    id: row.id,
    meetingTypeId: row.meetingTypeId,
    date: row.date,
    notes: row.notes ?? null,
    attendanceMode: normalizeAttendanceMode(row.attendanceMode),
  };
}

function toLookup(row: MeetingTypeRow): MeetingTypeLookup {
  return {
    id: row.id,
    name: row.name,
    isActive: row.isActive ?? true,
  };
}

function toHeadcountLookup(row: MeetingHeadcountRow): MeetingHeadcountLookup {
  return {
    meetingId: row.meetingId,
    brothers: row.brothers,
    sisters: row.sisters,
    confirmedByName: row.confirmedByName,
    confirmedAt: row.confirmedAt,
  };
}

export interface MeetingStore {
  list(): Promise<MeetingBase[]>;
  find(id: string): Promise<MeetingBase | undefined>;
  create(data: {
    meetingTypeId: string;
    date: string;
    notes: string | null;
    attendanceMode: AttendanceMode;
  }): Promise<MeetingBase>;
  update(
    id: string,
    data: {
      meetingTypeId: string;
      date: string;
      notes: string | null;
      attendanceMode: AttendanceMode;
    },
  ): Promise<MeetingBase>;
  delete(id: string): Promise<void>;
  listMeetingTypes(): Promise<MeetingTypeLookup[]>;
  findMeetingType(id: string): Promise<MeetingTypeLookup | undefined>;
  listAttendance(meetingId: string): Promise<{ id: string; saintId: string }[]>;
  listAllAttendance(): Promise<{ meetingId: string; saintId: string }[]>;
  deleteAttendance(id: string): Promise<void>;
  findHeadcount(meetingId: string): Promise<MeetingHeadcountLookup | undefined>;
  listAllHeadcounts(): Promise<MeetingHeadcountLookup[]>;
  deleteHeadcount(meetingId: string): Promise<void>;
}

export function createAmplifyMeetingStore(
  client: ReturnType<typeof getDataClient> = getDataClient(),
): MeetingStore {
  return {
    async list() {
      const rows = await listAll((nextToken) =>
        client.models.Meeting.list({ nextToken }),
      );
      return rows.map(toBase);
    },

    async find(id) {
      const result = await client.models.Meeting.get({ id });
      if (result.errors?.length) {
        unwrap(result);
      }
      return result.data ? toBase(result.data) : undefined;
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
      const rows = await listAll((nextToken) =>
        client.models.MeetingType.list({ nextToken }),
      );
      return rows.map(toLookup);
    },

    async findMeetingType(id) {
      const result = await client.models.MeetingType.get({ id });
      if (result.errors?.length) {
        unwrap(result);
      }
      return result.data ? toLookup(result.data) : undefined;
    },

    async listAttendance(meetingId) {
      const rows = await listAll((nextToken) =>
        client.models.Attendance.listAttendanceByMeetingId(
          { meetingId },
          { nextToken },
        ),
      );

      return rows.map((row) => ({ id: row.id, saintId: row.saintId }));
    },

    async listAllAttendance() {
      const rows = await listAll((nextToken) =>
        client.models.Attendance.list({ nextToken }),
      );
      return rows.map((row) => ({
        meetingId: row.meetingId,
        saintId: row.saintId,
      }));
    },

    async deleteAttendance(id) {
      const result = await client.models.Attendance.delete({ id });
      if (result.errors?.length) {
        unwrap(result);
      }
    },

    async findHeadcount(meetingId) {
      const result = await client.models.MeetingHeadcount.get({ meetingId });
      if (result.errors?.length) {
        unwrap(result);
      }
      return result.data ? toHeadcountLookup(result.data) : undefined;
    },

    async listAllHeadcounts() {
      const rows = await listAll((nextToken) =>
        client.models.MeetingHeadcount.list({ nextToken }),
      );
      return rows.map(toHeadcountLookup);
    },

    async deleteHeadcount(meetingId) {
      const result = await client.models.MeetingHeadcount.delete({ meetingId });
      if (result.errors?.length) {
        unwrap(result);
      }
    },
  };
}
