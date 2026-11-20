import { RepositoryError } from '@/shared/data/errors';
import {
  meetingInputSchema,
  normalizeMeetingNotes,
  type MeetingInput,
  type MeetingRecord,
} from '../domain/meeting';
import type {
  MeetingBase,
  MeetingStore,
  MeetingTypeLookup,
} from './meetingStore';

export interface MeetingRepository {
  list(): Promise<MeetingRecord[]>;
  get(id: string): Promise<MeetingRecord | undefined>;
  create(input: MeetingInput): Promise<MeetingRecord>;
  update(id: string, input: MeetingInput): Promise<MeetingRecord>;
  remove(id: string): Promise<void>;
}

function validate(input: MeetingInput): MeetingInput {
  const result = meetingInputSchema.safeParse(input);

  if (!result.success) {
    throw new RepositoryError(
      result.error.issues[0]?.message ?? 'The meeting is invalid.',
    );
  }

  return result.data;
}

function toRecord(
  base: MeetingBase,
  meetingType: MeetingTypeLookup | undefined,
  presentCount: number,
): MeetingRecord {
  return {
    ...base,
    meetingTypeName: meetingType?.name ?? null,
    meetingTypeActive: meetingType?.isActive ?? false,
    recorded: presentCount > 0,
    presentCount,
  };
}

function uniqueSaintCount(rows: { saintId: string }[]): number {
  return new Set(rows.map((row) => row.saintId)).size;
}

export function createMeetingRepository(store: MeetingStore): MeetingRepository {
  async function listAll(): Promise<MeetingRecord[]> {
    const [meetings, types, attendance] = await Promise.all([
      store.list(),
      store.listMeetingTypes(),
      store.listAllAttendance(),
    ]);

    const typesById = new Map(types.map((type) => [type.id, type]));
    const saintsByMeeting = new Map<string, Set<string>>();

    for (const row of attendance) {
      const current = saintsByMeeting.get(row.meetingId) ?? new Set<string>();
      current.add(row.saintId);
      saintsByMeeting.set(row.meetingId, current);
    }

    return meetings
      .map((meeting) =>
        toRecord(
          meeting,
          typesById.get(meeting.meetingTypeId),
          saintsByMeeting.get(meeting.id)?.size ?? 0,
        ),
      )
      .sort((left, right) => right.date.localeCompare(left.date));
  }

  async function getOne(id: string): Promise<MeetingRecord | undefined> {
    const meeting = await store.find(id);

    if (!meeting) {
      return undefined;
    }

    const [meetingType, attendance] = await Promise.all([
      store.findMeetingType(meeting.meetingTypeId),
      store.listAttendance(id),
    ]);

    return toRecord(meeting, meetingType, uniqueSaintCount(attendance));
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
      });

      return toRecord(created, meetingType, 0);
    },

    async update(id, input) {
      const parsed = validate(input);
      const current = await store.find(id);

      if (!current) {
        throw new RepositoryError('The meeting no longer exists.');
      }

      const meetingType = await assertActiveType(parsed.meetingTypeId);

      const updated = await store.update(id, {
        meetingTypeId: parsed.meetingTypeId,
        date: parsed.date,
        notes: normalizeMeetingNotes(parsed.notes),
      });

      return toRecord(
        updated,
        meetingType,
        uniqueSaintCount(await store.listAttendance(id)),
      );
    },

    async remove(id) {
      const attendance = await store.listAttendance(id);

      for (const row of [...attendance]) {
        await store.deleteAttendance(row.id);
      }

      await store.delete(id);
    },
  };
}
