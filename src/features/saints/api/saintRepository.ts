import { RepositoryError } from '@/shared/data/errors';
import type { TagRecord } from '../../tags/domain/tag';
import {
  saintFullName,
  saintInputSchema,
  type SaintInput,
  type SaintRecord,
} from '../domain/saint';
import type { SaintBase, SaintStore } from './saintStore';

export type SaintWriteInput = SaintInput & { tagIds?: string[] };

const ATTENDANCE_GUARD_ATTEMPTS = 3;

export interface SaintRepository {
  list(): Promise<SaintRecord[]>;
  get(id: string): Promise<SaintRecord | undefined>;
  create(input: SaintWriteInput): Promise<SaintRecord>;
  update(id: string, input: SaintWriteInput): Promise<SaintRecord>;
  archive(id: string): Promise<void>;
  restore(id: string): Promise<void>;
  remove(id: string): Promise<void>;
}

function validate(input: SaintInput): SaintInput {
  const result = saintInputSchema.safeParse(input);

  if (!result.success) {
    throw new RepositoryError(
      result.error.issues[0]?.message ?? 'The saint is invalid.',
    );
  }

  return result.data;
}

function toWriteData(input: SaintInput, isActive: boolean) {
  return {
    firstName: input.firstName,
    lastName: input.lastName,
    gender: input.gender,
    username: input.username?.trim() || null,
    email: input.email?.trim() || null,
    phone: input.phone?.trim() || null,
    isActive,
  };
}

function withTags(base: SaintBase, tags: TagRecord[]): SaintRecord {
  return { ...base, tags };
}

export function createSaintRepository(store: SaintStore): SaintRepository {
  async function collectTags(): Promise<TagRecord[]> {
    return store.listTags();
  }

  async function listAll(): Promise<SaintRecord[]> {
    const [saints, tags, links] = await Promise.all([
      store.listSaints(),
      collectTags(),
      store.listLinks(),
    ]);

    const tagsById = new Map(tags.map((tag) => [tag.id, tag]));
    const tagsBySaint = new Map<string, TagRecord[]>();

    for (const link of links) {
      const tag = tagsById.get(link.tagId);
      if (!tag) {
        continue;
      }

      const current = tagsBySaint.get(link.saintId) ?? [];
      current.push(tag);
      tagsBySaint.set(link.saintId, current);
    }

    return saints
      .map((saint) =>
        withTags(
          saint,
          [...(tagsBySaint.get(saint.id) ?? [])].sort((left, right) =>
            left.name.localeCompare(right.name),
          ),
        ),
      )
      .sort((left, right) => {
        const byLast = left.lastName.localeCompare(right.lastName);
        return byLast !== 0
          ? byLast
          : left.firstName.localeCompare(right.firstName);
      });
  }

  async function setTags(saintId: string, tagIds: string[]) {
    const desired = new Set(tagIds);
    const existing = await store.listLinksForSaint(saintId);
    const existingTagIds = new Set(existing.map((link) => link.tagId));

    for (const link of [...existing]) {
      if (!desired.has(link.tagId)) {
        await store.deleteLink(link.id);
      }
    }

    for (const tagId of desired) {
      if (existingTagIds.has(tagId)) {
        continue;
      }

      const pairKey = `${saintId}#${tagId}`;
      const alreadyLinked = await store.findLinkByPairKey(pairKey);
      if (!alreadyLinked) {
        await store.createLink({ saintId, tagId, pairKey });
      }
    }
  }

  async function countAttendanceWithRetry(saintId: string) {
    for (let attempt = 0; attempt < ATTENDANCE_GUARD_ATTEMPTS; attempt += 1) {
      const count = await store.countAttendanceForSaint(saintId);

      if (count > 0) {
        return count;
      }
    }

    return 0;
  }

  async function getSaint(id: string): Promise<SaintRecord | undefined> {
    const [saint, tags, links] = await Promise.all([
      store.findSaint(id),
      collectTags(),
      store.listLinksForSaint(id),
    ]);

    if (!saint) {
      return undefined;
    }

    const tagsById = new Map(tags.map((tag) => [tag.id, tag]));
    const assigned = links
      .map((link) => tagsById.get(link.tagId))
      .filter((tag): tag is TagRecord => Boolean(tag))
      .sort((left, right) => left.name.localeCompare(right.name));

    return withTags(saint, assigned);
  }

  return {
    list: listAll,

    get: getSaint,

    async create(input) {
      const parsed = validate(input);
      const created = await store.create({
        ...toWriteData(parsed, true),
      });

      await setTags(created.id, input.tagIds ?? []);

      return (await getSaint(created.id)) ?? withTags(created, []);
    },

    async update(id, input) {
      const parsed = validate(input);
      const current = await store.findSaint(id);

      if (!current) {
        throw new RepositoryError('The saint no longer exists.');
      }

      await store.update(id, toWriteData(parsed, current.isActive));
      await setTags(id, input.tagIds ?? []);

      return (await getSaint(id)) ?? withTags(current, []);
    },

    async archive(id) {
      await store.setActive(id, false);
    },

    async restore(id) {
      await store.setActive(id, true);
    },

    async remove(id) {
      const current = await store.findSaint(id);

      if (!current) {
        return;
      }

      const attendanceCount = await countAttendanceWithRetry(id);

      if (attendanceCount > 0) {
        throw new RepositoryError(
          `${saintFullName(current)} has attendance history. Archive this saint instead.`,
          { code: 'HAS_ATTENDANCE' },
        );
      }

      const links = await store.listLinksForSaint(id);
      for (const link of [...links]) {
        await store.deleteLink(link.id);
      }

      await store.deleteSaint(id);
    },
  };
}
