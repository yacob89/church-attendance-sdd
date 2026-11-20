import { describe, expect, it } from 'vitest';
import type { TagRecord } from '../../tags/domain/tag';
import {
  filterSaints,
  type SaintRecord,
} from '../domain/saint';
import { createSaintRepository } from './saintRepository';
import type {
  SaintBase,
  SaintStore,
  TagLink,
} from './saintStore';

const elderTag: TagRecord = {
  id: 'tag-elder',
  name: 'Elder',
  nameKey: 'elder',
  color: '#2563eb',
};

const youthTag: TagRecord = {
  id: 'tag-youth',
  name: 'Youth',
  nameKey: 'youth',
  color: null,
};

function createFakeStore(options: {
  saints?: SaintBase[];
  tags?: TagRecord[];
  links?: TagLink[];
  attendance?: Record<string, number>;
} = {}) {
  const saints = (options.saints ?? []).map((saint) => ({ ...saint }));
  const tags = options.tags ?? [];
  const links = (options.links ?? []).map((link) => ({ ...link }));
  const attendance = options.attendance ?? {};
  const calls: string[] = [];
  let nextSaint = saints.length + 1;
  let nextLink = links.length + 1;

  const store: SaintStore = {
    async listSaints() {
      return saints.map((saint) => ({ ...saint }));
    },
    async findSaint(id) {
      const saint = saints.find((entry) => entry.id === id);
      return saint ? { ...saint } : undefined;
    },
    async listTags() {
      return tags;
    },
    async listLinks() {
      return links.map((link) => ({ ...link }));
    },
    async listLinksForSaint(saintId) {
      return links
        .filter((link) => link.saintId === saintId)
        .map((link) => ({ ...link }));
    },
    async create(data) {
      const saint = { id: `saint-${nextSaint++}`, ...data };
      saints.push(saint);
      calls.push(`createSaint:${saint.id}`);
      return { ...saint };
    },
    async update(id, data) {
      const index = saints.findIndex((saint) => saint.id === id);
      const saint = { id, ...data };
      if (index >= 0) {
        saints[index] = saint;
      }
      calls.push(`updateSaint:${id}`);
      return { ...saint };
    },
    async setActive(id, isActive) {
      const saint = saints.find((entry) => entry.id === id);
      if (saint) {
        saint.isActive = isActive;
      }
      calls.push(`setActive:${id}:${isActive}`);
    },
    async deleteSaint(id) {
      const index = saints.findIndex((saint) => saint.id === id);
      if (index >= 0) {
        saints.splice(index, 1);
      }
      calls.push(`deleteSaint:${id}`);
    },
    async findLinkByPairKey(pairKey) {
      const link = links.find((entry) => entry.pairKey === pairKey);
      return link ? { ...link } : undefined;
    },
    async createLink(data) {
      const link = { id: `link-${nextLink++}`, ...data };
      links.push(link);
      calls.push(`createLink:${link.id}`);
      return { ...link };
    },
    async deleteLink(id) {
      const index = links.findIndex((link) => link.id === id);
      if (index >= 0) {
        links.splice(index, 1);
      }
      calls.push(`deleteLink:${id}`);
    },
    async countAttendanceForSaint(saintId) {
      calls.push(`countAttendance:${saintId}`);
      return attendance[saintId] ?? 0;
    },
  };

  return { store, saints, links, calls };
}

function saint(overrides: Partial<SaintRecord> = {}): SaintRecord {
  return {
    id: 'saint-1',
    firstName: 'Ada',
    lastName: 'Lovelace',
    username: null,
    email: null,
    phone: null,
    isActive: true,
    tags: [],
    ...overrides,
  };
}

describe('filterSaints', () => {
  const saints = [
    saint({
      id: 'saint-1',
      firstName: 'Ada',
      lastName: 'Lovelace',
      username: 'ada',
      email: 'ada@example.com',
      tags: [elderTag],
    }),
    saint({
      id: 'saint-2',
      firstName: 'Grace',
      lastName: 'Hopper',
      username: 'grace',
      email: 'grace@example.com',
      tags: [elderTag, youthTag],
    }),
  ];

  it('matches the query against names, username, and email', () => {
    expect(filterSaints(saints, { query: 'lovelace' }).map((s) => s.id)).toEqual([
      'saint-1',
    ]);
    expect(filterSaints(saints, { query: 'grace@' }).map((s) => s.id)).toEqual([
      'saint-2',
    ]);
  });

  it('requires every selected tag', () => {
    expect(
      filterSaints(saints, { tagIds: [elderTag.id] }).map((s) => s.id),
    ).toEqual(['saint-1', 'saint-2']);
    expect(
      filterSaints(saints, { tagIds: [elderTag.id, youthTag.id] }).map(
        (s) => s.id,
      ),
    ).toEqual(['saint-2']);
  });

  it('returns everything for empty filters', () => {
    expect(filterSaints(saints)).toHaveLength(2);
  });
});

describe('createSaintRepository', () => {
  it('rejects missing names and malformed email addresses', async () => {
    const { store } = createFakeStore();
    const repository = createSaintRepository(store);

    await expect(
      repository.create({ firstName: '', lastName: 'Lovelace' }),
    ).rejects.toThrowError('First name is required.');
    await expect(
      repository.create({
        firstName: 'Ada',
        lastName: 'Lovelace',
        email: 'not-an-email',
      }),
    ).rejects.toThrowError('Enter a valid email address.');
  });

  it('creates a saint and assigns the selected tags', async () => {
    const { store, links } = createFakeStore({ tags: [elderTag] });
    const repository = createSaintRepository(store);

    const created = await repository.create({
      firstName: ' Ada ',
      lastName: ' Lovelace ',
      tagIds: [elderTag.id],
    });

    expect(created.firstName).toBe('Ada');
    expect(created.tags.map((tag) => tag.id)).toEqual([elderTag.id]);
    expect(links).toContainEqual(
      expect.objectContaining({
        saintId: created.id,
        tagId: elderTag.id,
        pairKey: `${created.id}#${elderTag.id}`,
      }),
    );
  });

  it('replaces tags on update', async () => {
    const { store, links } = createFakeStore({
      saints: [
        {
          id: 'saint-1',
          firstName: 'Ada',
          lastName: 'Lovelace',
          username: null,
          email: null,
          phone: null,
          isActive: true,
        },
      ],
      tags: [elderTag, youthTag],
      links: [
        {
          id: 'link-1',
          saintId: 'saint-1',
          tagId: elderTag.id,
          pairKey: 'saint-1#tag-elder',
        },
      ],
    });
    const repository = createSaintRepository(store);

    const updated = await repository.update('saint-1', {
      firstName: 'Ada',
      lastName: 'Lovelace',
      tagIds: [youthTag.id],
    });

    expect(updated.tags.map((tag) => tag.id)).toEqual([youthTag.id]);
    expect(links).toContainEqual(
      expect.objectContaining({ saintId: 'saint-1', tagId: youthTag.id }),
    );
    expect(links.some((link) => link.tagId === elderTag.id)).toBe(false);
  });

  it('archives and restores through the store flag', async () => {
    const { store, calls } = createFakeStore({
      saints: [
        {
          id: 'saint-1',
          firstName: 'Ada',
          lastName: 'Lovelace',
          username: null,
          email: null,
          phone: null,
          isActive: true,
        },
      ],
    });
    const repository = createSaintRepository(store);

    await repository.archive('saint-1');
    await repository.restore('saint-1');

    expect(calls).toEqual([
      'setActive:saint-1:false',
      'setActive:saint-1:true',
    ]);
  });

  it('deletes links before deleting a saint without attendance', async () => {
    const { store, saints, calls } = createFakeStore({
      saints: [
        {
          id: 'saint-1',
          firstName: 'Ada',
          lastName: 'Lovelace',
          username: null,
          email: null,
          phone: null,
          isActive: true,
        },
      ],
      links: [
        {
          id: 'link-1',
          saintId: 'saint-1',
          tagId: elderTag.id,
          pairKey: 'saint-1#tag-elder',
        },
      ],
    });
    const repository = createSaintRepository(store);

    await repository.remove('saint-1');

    expect(calls[0]).toBe('countAttendance:saint-1');
    expect(calls.slice(-2)).toEqual([
      'deleteLink:link-1',
      'deleteSaint:saint-1',
    ]);
    expect(saints).toHaveLength(0);
  });

  it('blocks deletion when attendance history exists', async () => {
    const { store, saints, calls } = createFakeStore({
      saints: [
        {
          id: 'saint-1',
          firstName: 'Ada',
          lastName: 'Lovelace',
          username: null,
          email: null,
          phone: null,
          isActive: true,
        },
      ],
      attendance: { 'saint-1': 2 },
    });
    const repository = createSaintRepository(store);

    await expect(repository.remove('saint-1')).rejects.toThrowError(
      'Ada Lovelace has attendance history. Archive this saint instead.',
    );
    expect(calls).toEqual(['countAttendance:saint-1']);
    expect(saints).toHaveLength(1);
  });
});
