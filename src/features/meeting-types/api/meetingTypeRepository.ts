import { RepositoryError } from '@/shared/data/errors';
import {
  meetingTypeInputSchema,
  meetingTypeNameKey,
  normalizeMeetingTypeDescription,
  type MeetingTypeInput,
  type MeetingTypeRecord,
} from '../domain/meetingType';
import type { MeetingTypeStore } from './meetingTypeStore';

export interface MeetingTypeRepository {
  list(): Promise<MeetingTypeRecord[]>;
  create(input: MeetingTypeInput): Promise<MeetingTypeRecord>;
  update(id: string, input: MeetingTypeInput): Promise<MeetingTypeRecord>;
  retire(id: string): Promise<void>;
  reactivate(id: string): Promise<void>;
  remove(id: string): Promise<void>;
}

export function createMeetingTypeRepository(
  store: MeetingTypeStore,
): MeetingTypeRepository {
  async function validate(input: MeetingTypeInput) {
    const result = meetingTypeInputSchema.safeParse(input);

    if (!result.success) {
      throw new RepositoryError(
        result.error.issues[0]?.message ?? 'The meeting type is invalid.',
      );
    }

    return result.data;
  }

  async function assertNameAvailable(nameKey: string, currentId?: string) {
    const existing = await store.findByNameKey(nameKey);

    if (existing && existing.id !== currentId) {
      throw new RepositoryError(
        `A meeting type named "${existing.name}" already exists.`,
        { code: 'DUPLICATE' },
      );
    }
  }

  return {
    list: () => store.list(),

    async create(input) {
      const parsed = await validate(input);
      const nameKey = meetingTypeNameKey(parsed.name);

      await assertNameAvailable(nameKey);

      return store.create({
        name: parsed.name,
        nameKey,
        description: normalizeMeetingTypeDescription(parsed.description),
      });
    },

    async update(id, input) {
      const parsed = await validate(input);
      const nameKey = meetingTypeNameKey(parsed.name);

      await assertNameAvailable(nameKey, id);

      return store.update(id, {
        name: parsed.name,
        nameKey,
        description: normalizeMeetingTypeDescription(parsed.description),
      });
    },

    retire: (id) => store.setActive(id, false),
    reactivate: (id) => store.setActive(id, true),

    async remove(id) {
      const meetingCount = await store.countMeetingsForType(id);

      if (meetingCount > 0) {
        throw new RepositoryError(
          'This meeting type is used by at least one meeting. Retire it instead.',
          { code: 'HAS_MEETINGS' },
        );
      }

      await store.delete(id);
    },
  };
}
