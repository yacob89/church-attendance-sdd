import { RepositoryError } from '@/shared/data/errors';
import {
  normalizeTagColor,
  tagInputSchema,
  tagNameKey,
  type TagInput,
  type TagRecord,
} from '../domain/tag';
import type { TagStore } from './tagStore';

export interface TagRepository {
  list(): Promise<TagRecord[]>;
  create(input: TagInput): Promise<TagRecord>;
  update(id: string, input: TagInput): Promise<TagRecord>;
  remove(id: string): Promise<void>;
}

export function createTagRepository(store: TagStore): TagRepository {
  async function validate(input: TagInput) {
    const result = tagInputSchema.safeParse(input);

    if (!result.success) {
      throw new RepositoryError(
        result.error.issues[0]?.message ?? 'The tag is invalid.',
      );
    }

    return result.data;
  }

  async function assertNameAvailable(nameKey: string, currentId?: string) {
    const existing = await store.findByNameKey(nameKey);

    if (existing && existing.id !== currentId) {
      throw new RepositoryError(
        `A tag named "${existing.name}" already exists.`,
        { code: 'DUPLICATE' },
      );
    }
  }

  return {
    list: () => store.list(),

    async create(input) {
      const parsed = await validate(input);
      const nameKey = tagNameKey(parsed.name);

      await assertNameAvailable(nameKey);

      return store.create({
        name: parsed.name,
        nameKey,
        color: normalizeTagColor(parsed.color),
      });
    },

    async update(id, input) {
      const parsed = await validate(input);
      const nameKey = tagNameKey(parsed.name);

      await assertNameAvailable(nameKey, id);

      return store.update(id, {
        name: parsed.name,
        nameKey,
        color: normalizeTagColor(parsed.color),
      });
    },

    async remove(id) {
      const links = await store.listLinksForTag(id);

      for (const link of [...links]) {
        await store.deleteLink(link.id);
      }

      await store.delete(id);
    },
  };
}
