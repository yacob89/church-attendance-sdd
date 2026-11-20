import { getDataClient } from '@/shared/data/client';
import { unwrap } from '@/shared/data/errors';
import type { TagRecord } from '../../tags/domain/tag';

export type SaintBase = {
  id: string;
  firstName: string;
  lastName: string;
  username: string | null;
  email: string | null;
  phone: string | null;
  isActive: boolean;
};

export type TagLink = {
  id: string;
  saintId: string;
  tagId: string;
  pairKey: string;
};

type SaintRow = {
  id: string;
  firstName: string;
  lastName: string;
  username?: string | null;
  email?: string | null;
  phone?: string | null;
  isActive?: boolean | null;
};

type TagRow = {
  id: string;
  name: string;
  nameKey: string;
  color?: string | null;
};

function toBase(row: SaintRow): SaintBase {
  return {
    id: row.id,
    firstName: row.firstName,
    lastName: row.lastName,
    username: row.username ?? null,
    email: row.email ?? null,
    phone: row.phone ?? null,
    isActive: row.isActive ?? true,
  };
}

function toTag(row: TagRow): TagRecord {
  return {
    id: row.id,
    name: row.name,
    nameKey: row.nameKey,
    color: row.color ?? null,
  };
}

/**
 * Persistence port for saints, tag links, and the attendance history check.
 * All business rules stay in the repository so an in-memory fake can drive
 * the unit tests.
 */
export interface SaintStore {
  listSaints(): Promise<SaintBase[]>;
  findSaint(id: string): Promise<SaintBase | undefined>;
  listTags(): Promise<TagRecord[]>;
  listLinks(): Promise<TagLink[]>;
  listLinksForSaint(saintId: string): Promise<TagLink[]>;
  create(
    data: Omit<SaintBase, 'id' | 'isActive'> & { isActive: boolean },
  ): Promise<SaintBase>;
  update(
    id: string,
    data: Omit<SaintBase, 'id' | 'isActive'> & { isActive: boolean },
  ): Promise<SaintBase>;
  setActive(id: string, isActive: boolean): Promise<void>;
  deleteSaint(id: string): Promise<void>;
  findLinkByPairKey(pairKey: string): Promise<TagLink | undefined>;
  createLink(data: {
    saintId: string;
    tagId: string;
    pairKey: string;
  }): Promise<TagLink>;
  deleteLink(id: string): Promise<void>;
  countAttendanceForSaint(saintId: string): Promise<number>;
}

export function createAmplifySaintStore(): SaintStore {
  const client = getDataClient();

  return {
    async listSaints() {
      const rows = unwrap(await client.models.Saint.list());
      return rows.map(toBase);
    },

    async findSaint(id) {
      const row = unwrap(await client.models.Saint.get({ id }));
      return row ? toBase(row) : undefined;
    },

    async listTags() {
      const rows = unwrap(await client.models.Tag.list());
      return rows.map(toTag);
    },

    async listLinks() {
      const rows = unwrap(await client.models.SaintTag.list());
      return rows.map((row) => ({
        id: row.id,
        saintId: row.saintId,
        tagId: row.tagId,
        pairKey: row.pairKey,
      }));
    },

    async listLinksForSaint(saintId) {
      const rows = unwrap(
        await client.models.SaintTag.list({
          filter: { saintId: { eq: saintId } },
        }),
      );

      return rows.map((row) => ({
        id: row.id,
        saintId: row.saintId,
        tagId: row.tagId,
        pairKey: row.pairKey,
      }));
    },

    async create(data) {
      return toBase(unwrap(await client.models.Saint.create(data)));
    },

    async update(id, data) {
      return toBase(unwrap(await client.models.Saint.update({ id, ...data })));
    },

    async setActive(id, isActive) {
      unwrap(await client.models.Saint.update({ id, isActive }));
    },

    async deleteSaint(id) {
      unwrap(await client.models.Saint.delete({ id }));
    },

    async findLinkByPairKey(pairKey) {
      const rows = unwrap(
        await client.models.SaintTag.list({
          filter: { pairKey: { eq: pairKey } },
        }),
      );
      const row = rows[0];

      return row
        ? {
            id: row.id,
            saintId: row.saintId,
            tagId: row.tagId,
            pairKey: row.pairKey,
          }
        : undefined;
    },

    async createLink(data) {
      const row = unwrap(await client.models.SaintTag.create(data));
      return {
        id: row.id,
        saintId: row.saintId,
        tagId: row.tagId,
        pairKey: row.pairKey,
      };
    },

    async deleteLink(id) {
      unwrap(await client.models.SaintTag.delete({ id }));
    },

    async countAttendanceForSaint(saintId) {
      const rows = unwrap(
        await client.models.Attendance.list({
          filter: { saintId: { eq: saintId } },
        }),
      );

      return rows.length;
    },
  };
}
