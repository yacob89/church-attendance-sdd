import { getDataClient } from '@/shared/data/client';
import { unwrap } from '@/shared/data/errors';
import type { TagRecord } from '../domain/tag';

type TagRow = {
  id: string;
  name: string;
  nameKey: string;
  color?: string | null;
};

function toRecord(row: TagRow): TagRecord {
  return {
    id: row.id,
    name: row.name,
    nameKey: row.nameKey,
    color: row.color ?? null,
  };
}

/**
 * Narrow persistence port for tags. Business rules live in the repository,
 * so tests can substitute an in-memory store without touching Amplify.
 */
export interface TagStore {
  list(): Promise<TagRecord[]>;
  findByNameKey(nameKey: string): Promise<TagRecord | undefined>;
  create(data: {
    name: string;
    nameKey: string;
    color: string | null;
  }): Promise<TagRecord>;
  update(
    id: string,
    data: { name: string; nameKey: string; color: string | null },
  ): Promise<TagRecord>;
  delete(id: string): Promise<void>;
  listLinksForTag(tagId: string): Promise<{ id: string }[]>;
  deleteLink(id: string): Promise<void>;
}

export function createAmplifyTagStore(): TagStore {
  const client = getDataClient();

  return {
    async list() {
      const rows = unwrap(await client.models.Tag.list());

      return rows
        .map(toRecord)
        .sort((left, right) => left.name.localeCompare(right.name));
    },

    async findByNameKey(nameKey) {
      const rows = unwrap(
        await client.models.Tag.list({ filter: { nameKey: { eq: nameKey } } }),
      );

      return rows[0] ? toRecord(rows[0]) : undefined;
    },

    async create(data) {
      return toRecord(unwrap(await client.models.Tag.create(data)));
    },

    async update(id, data) {
      return toRecord(unwrap(await client.models.Tag.update({ id, ...data })));
    },

    async delete(id) {
      unwrap(await client.models.Tag.delete({ id }));
    },

    async listLinksForTag(tagId) {
      const links = unwrap(
        await client.models.SaintTag.list({ filter: { tagId: { eq: tagId } } }),
      );

      return links.map((link) => ({ id: link.id }));
    },

    async deleteLink(id) {
      unwrap(await client.models.SaintTag.delete({ id }));
    },
  };
}
