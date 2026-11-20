import { RepositoryError } from '@/shared/data/errors';
import {
  meetingInputSchema,
  normalizeMeetingNotes,
  sortMeetings,
  type MeetingHeadcountSummary,
  type MeetingInput,
  type MeetingRecord,
  type ParsedMeetingInput,
} from '../domain/meeting';
import type {
  MeetingBase,
  MeetingHeadcountLookup,
  MeetingStore,
  MeetingTypeLookup,
} from './meetingStore';

export const MODE_CHANGE_BLOCKED_MESSAGE =
  'Attendance mode cannot be changed while attendance is recorded. Clear the recorded attendance first.';

export interface MeetingRepository {
  list(): Promise<MeetingRecord[]>;
  get(id: string): Promise<MeetingRecord | undefined>;
  create(input: MeetingInput): Promise<MeetingRecord>;
  update(id: string, input: MeetingInput): Promise<MeetingRecord>;
  remove(id: string): Promise<void>;
}

function validate(input: MeetingInput): ParsedMeetingInput {
  const result = meetingInputSchema.safeParse(input);

  if (!result.success) {
    throw new RepositoryError(
      result.error.issues[0]?.message ?? 'The meeting is invalid.',
    );
  }

  return result.data;
}

function toHeadcountSummary(
  headcount: MeetingHeadcountLookup | undefined,
): MeetingHeadcountSummary | null {
  if (!headcount) {
    return null;
  }

  return {
    brothers: headcount.brothers,
    sisters: headcount.sisters,
    total: headcount.brothers + headcount.sisters,
    confirmedByName: headcount.confirmedByName,
    confirmedAt: headcount.confirmedAt,
  };
}

function toRecord(
  base: MeetingBase,
  meetingType: MeetingTypeLookup | undefined,
  namedPresentCount: number,
  headcount: MeetingHeadcountLookup | undefined,
): MeetingRecord {
  const headcountSummary = toHeadcountSummary(headcount);
  const isHeadcount = base.attendanceMode === 'HEADCOUNT';

  return {
    ...base,
    meetingTypeName: meetingType?.name ?? null,
    meetingTypeActive: meetingType?.isActive ?? false,
    recorded: isHeadcount ? headcountSummary !== null : namedPresentCount > 0,
    presentCount: isHeadcount
      ? (headcountSummary?.total ?? 0)
      : namedPresentCount,
    headcount: isHeadcount ? headcountSummary : null,
  };
}

function uniqueSaintCount(rows: { saintId: string }[]): number {
  return new Set(rows.map((row) => row.saintId)).size;
}

export function createMeetingRepository(store: MeetingStore): MeetingRepository {
  async function listAll(): Promise<MeetingRecord[]> {
    const [meetings, types, attendance, headcounts] = await Promise.all([
      store.list(),
      store.listMeetingTypes(),
      store.listAllAttendance(),
      store.listAllHeadcounts(),
    ]);

    const typesById = new Map(types.map((type) => [type.id, type]));
    const headcountsByMeeting = new Map(
      headcounts.map((row) => [row.meetingId, row]),
    );
    const saintsByMeeting = new Map<string, Set<string>>();

    for (const row of attendance) {
      const current = saintsByMeeting.get(row.meetingId) ?? new Set<string>();
      current.add(row.saintId);
      saintsByMeeting.set(row.meetingId, current);
    }

    const records = meetings.map((meeting) =>
      toRecord(
        meeting,
        typesById.get(meeting.meetingTypeId),
        saintsByMeeting.get(meeting.id)?.size ?? 0,
        headcountsByMeeting.get(meeting.id),
      ),
    );

    return sortMeetings(records, 'desc');
  }

  async function getOne(id: string): Promise<MeetingRecord | undefined> {
    const meeting = await store.find(id);

    if (!meeting) {
      return undefined;
    }

    const [meetingType, attendance, headcount] = await Promise.all([
      store.findMeetingType(meeting.meetingTypeId),
      store.listAttendance(id),
      store.findHeadcount(id),
    ]);

    return toRecord(
      meeting,
      meetingType,
      uniqueSaintCount(attendance),
      headcount,
    );
  }

  async function assertActiveType(typeId: string) {
    const meetingType = await store.findMeetingType(typeId);

    if (!meetingType) {
      throw new RepositoryError('The selected meeting type no longer exists.');
    }

    if (!meetingType.isActive) {
      throw new RepositoryError(
        'The selected meeting type is retired. Choose an active type.',
      );
    }

    return meetingType;
  }

  return {
    list: listAll,
    get: getOne,

    async create(input) {
      const parsed = validate(input);
      const meetingType = await assertActiveType(parsed.meetingTypeId);

      const created = await store.create({
        meetingTypeId: parsed.meetingTypeId,
        date: parsed.date,
        notes: normalizeMeetingNotes(parsed.notes),
        attendanceMode: parsed.attendanceMode,
      });

      return toRecord(created, meetingType, 0, undefined);
    },

    async update(id, input) {
      const parsed = validate(input);
      const current = await store.find(id);

      if (!current) {
        throw new RepositoryError('The meeting no longer exists.');
      }

      const meetingType = await assertActiveType(parsed.meetingTypeId);
      const [attendance, headcount] = await Promise.all([
        store.listAttendance(id),
        store.findHeadcount(id),
      ]);

      if (
        parsed.attendanceMode !== current.attendanceMode &&
        (attendance.length > 0 || headcount !== undefined)
      ) {
        throw new RepositoryError(MODE_CHANGE_BLOCKED_MESSAGE);
      }

      const updated = await store.update(id, {
        meetingTypeId: parsed.meetingTypeId,
        date: parsed.date,
        notes: normalizeMeetingNotes(parsed.notes),
        attendanceMode: parsed.attendanceMode,
      });

      return toRecord(
        updated,
        meetingType,
        uniqueSaintCount(attendance),
        headcount,
      );
    },

    async remove(id) {
      const [attendance, headcount] = await Promise.all([
        store.listAttendance(id),
        store.findHeadcount(id),
      ]);

      for (const row of [...attendance]) {
        await store.deleteAttendance(row.id);
      }

      if (headcount) {
        await store.deleteHeadcount(id);
      }

      await store.delete(id);
    },
  };
}
