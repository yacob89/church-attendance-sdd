import { describe, expect, it } from 'vitest';
import type { TagRecord } from '../../tags/domain/tag';
import {
  countByGender,
  filterSaints,
  saintGenderLabel,
  saintInputSchema,
  sortSaints,
  type SaintInput,
  type SaintRecord,
} from '../domain/saint';
import { createSaintRepository } from './saintRepository';
import {
  toSaintBase,
  type SaintBase,
  type SaintStore,
  type TagLink,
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
    gender: 'FEMALE',
    username: null,
    email: null,
    phone: null,
    isActive: true,
    tags: [],
    ...overrides,
  };
}

describe('saint gender domain helpers', () => {
  it('validates missing, valid, and invalid gender in saintInputSchema', () => {
    expect(
      saintInputSchema.safeParse({
        firstName: 'Ada',
        lastName: 'Lovelace',
        gender: 'FEMALE',
      }).success,
    ).toBe(true);

    expect(
      saintInputSchema.safeParse({
        firstName: 'Paul',
        lastName: 'Tarsus',
        gender: 'MALE',
      }).success,
    ).toBe(true);

    const missing = saintInputSchema.safeParse({
      firstName: 'Ada',
      lastName: 'Lovelace',
    });
    expect(missing.success).toBe(false);
    expect(missing.error?.issues[0]?.message).toBe('Choose Brother or Sister.');

    const invalid = saintInputSchema.safeParse({
      firstName: 'Ada',
      lastName: 'Lovelace',
      gender: 'OTHER',
    });
    expect(invalid.success).toBe(false);
    expect(invalid.error?.issues[0]?.message).toBe('Choose Brother or Sister.');

    const empty = saintInputSchema.safeParse({
      firstName: 'Ada',
      lastName: 'Lovelace',
      gender: '',
    });
    expect(empty.success).toBe(false);
  });

  it('formats gender labels with Brother, Sister, and Not specified', () => {
    expect(saintGenderLabel('MALE')).toBe('Brother');
    expect(saintGenderLabel('FEMALE')).toBe('Sister');
    expect(saintGenderLabel(null)).toBe('Not specified');
  });

  it('counts brothers, sisters, and not specified saints', () => {
    expect(countByGender([])).toEqual({
      brothers: 0,
      sisters: 0,
      notSpecified: 0,
    });

    expect(
      countByGender([
        saint({ id: '1', gender: 'MALE' }),
        saint({ id: '2', gender: 'FEMALE' }),
        saint({ id: '3', gender: 'FEMALE' }),
        saint({ id: '4', gender: null }),
      ]),
    ).toEqual({
      brothers: 1,
      sisters: 2,
      notSpecified: 1,
    });
  });

  it('maps store rows with or without gender to SaintBase', () => {
    expect(
      toSaintBase({
        id: 'saint-1',
        firstName: 'Paul',
        lastName: 'Tarsus',
        gender: 'MALE',
      }).gender,
    ).toBe('MALE');

    expect(
      toSaintBase({
        id: 'saint-2',
        firstName: 'Legacy',
        lastName: 'Member',
      }).gender,
    ).toBeNull();

    expect(
      toSaintBase({
        id: 'saint-3',
        firstName: 'Legacy',
        lastName: 'Null',
        gender: null,
      }).gender,
    ).toBeNull();
  });
});

describe('filterSaints', () => {
  const saints = [
    saint({
      id: 'saint-1',
      firstName: 'Ada',
      lastName: 'Lovelace',
      gender: 'FEMALE',
      username: 'ada',
      email: 'ada@example.com',
      tags: [elderTag],
    }),
    saint({
      id: 'saint-2',
      firstName: 'Alan',
      lastName: 'Turing',
      gender: 'MALE',
      username: 'alan',
      email: 'alan@example.com',
      tags: [elderTag, youthTag],
    }),
    saint({
      id: 'saint-3',
      firstName: 'Legacy',
      lastName: 'Member',
      gender: null,
      username: 'legacy',
      email: 'legacy@example.com',
      tags: [],
    }),
  ];

  it('matches the query against names, username, and email', () => {
    expect(filterSaints(saints, { query: 'lovelace' }).map((s) => s.id)).toEqual([
      'saint-1',
    ]);
    expect(filterSaints(saints, { query: 'alan@' }).map((s) => s.id)).toEqual([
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

  it('filters by brother, sister, not specified, and all', () => {
    expect(filterSaints(saints, { gender: 'MALE' }).map((s) => s.id)).toEqual([
      'saint-2',
    ]);
    expect(filterSaints(saints, { gender: 'FEMALE' }).map((s) => s.id)).toEqual([
      'saint-1',
    ]);
    expect(
      filterSaints(saints, { gender: 'UNSPECIFIED' }).map((s) => s.id),
    ).toEqual(['saint-3']);
    expect(filterSaints(saints, { gender: 'ALL' })).toHaveLength(3);
  });

  it('returns everything for empty filters', () => {
    expect(filterSaints(saints)).toHaveLength(3);
  });
});

describe('sortSaints', () => {
  const alice = saint({
    id: 'saint-2',
    firstName: 'Alice',
    lastName: 'Smith',
  });
  const bob = saint({
    id: 'saint-1',
    firstName: 'bob',
    lastName: 'Jones',
  });
  const charlie = saint({
    id: 'saint-3',
    firstName: 'Charlie',
    lastName: 'Brown',
  });
  const bobCaps = saint({
    id: 'saint-4',
    firstName: 'Bob',
    lastName: 'Jones',
  });

  it('sorts ascending by displayed full name case-insensitively by default', () => {
    const sorted = sortSaints([charlie, bob, alice]);
    expect(sorted.map((s) => s.id)).toEqual(['saint-2', 'saint-1', 'saint-3']);
  });

  it('sorts descending when direction is desc', () => {
    const sorted = sortSaints([alice, bob, charlie], 'desc');
    expect(sorted.map((s) => s.id)).toEqual(['saint-3', 'saint-1', 'saint-2']);
  });

  it('does not mutate the source array', () => {
    const list = [charlie, alice];
    const copy = [...list];
    sortSaints(list);
    expect(list).toEqual(copy);
  });

  it('breaks ties deterministically with exact case and id', () => {
    const sortedAsc = sortSaints([bobCaps, bob], 'asc');
    expect(sortedAsc.map((s) => s.id)).toEqual(['saint-1', 'saint-4']);

    const sameName1 = saint({ id: 'saint-10', firstName: 'John', lastName: 'Doe' });
    const sameName2 = saint({ id: 'saint-05', firstName: 'John', lastName: 'Doe' });
    const sortedById = sortSaints([sameName1, sameName2], 'desc');
    expect(sortedById.map((s) => s.id)).toEqual(['saint-05', 'saint-10']);
  });
});

describe('createSaintRepository', () => {
  it('rejects missing names, missing gender, and malformed email addresses', async () => {
    const { store } = createFakeStore();
    const repository = createSaintRepository(store);

    await expect(
      repository.create({ firstName: '', lastName: 'Lovelace', gender: 'FEMALE' }),
    ).rejects.toThrowError('First name is required.');
    await expect(
      repository.create({
        firstName: 'Ada',
        lastName: 'Lovelace',
      } as unknown as SaintInput),
    ).rejects.toThrowError('Choose Brother or Sister.');
    await expect(
      repository.create({
        firstName: 'Ada',
        lastName: 'Lovelace',
        gender: 'FEMALE',
        email: 'not-an-email',
      }),
    ).rejects.toThrowError('Enter a valid email address.');
  });

  it('creates a saint with gender and assigns the selected tags', async () => {
    const { store, links } = createFakeStore({ tags: [elderTag] });
    const repository = createSaintRepository(store);

    const created = await repository.create({
      firstName: ' Ada ',
      lastName: ' Lovelace ',
      gender: 'FEMALE',
      tagIds: [elderTag.id],
    });

    expect(created.firstName).toBe('Ada');
    expect(created.gender).toBe('FEMALE');
    expect(created.tags.map((tag) => tag.id)).toEqual([elderTag.id]);
    expect(links).toContainEqual(
      expect.objectContaining({
        saintId: created.id,
        tagId: elderTag.id,
        pairKey: `${created.id}#${elderTag.id}`,
      }),
    );
  });

  it('replaces tags and updates gender on update', async () => {
    const { store, links } = createFakeStore({
      saints: [
        {
          id: 'saint-1',
          firstName: 'Ada',
          lastName: 'Lovelace',
          gender: 'FEMALE',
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
      gender: 'MALE',
      tagIds: [youthTag.id],
    });

    expect(updated.gender).toBe('MALE');
    expect(updated.tags.map((tag) => tag.id)).toEqual([youthTag.id]);
    expect(links).toContainEqual(
      expect.objectContaining({ saintId: 'saint-1', tagId: youthTag.id }),
    );
    expect(links.some((link) => link.tagId === elderTag.id)).toBe(false);
  });

  it('requires a gender when editing a legacy saint without one', async () => {
    const { store, saints } = createFakeStore({
      saints: [
        {
          id: 'saint-legacy',
          firstName: 'Legacy',
          lastName: 'Member',
          gender: null,
          username: null,
          email: null,
          phone: null,
          isActive: true,
        },
      ],
    });
    const repository = createSaintRepository(store);

    await expect(
      repository.update('saint-legacy', {
        firstName: 'Legacy',
        lastName: 'Member',
        phone: '555-0100',
      } as unknown as SaintInput),
    ).rejects.toThrowError('Choose Brother or Sister.');

    expect(saints[0]?.gender).toBeNull();
    expect(saints[0]?.phone).toBeNull();

    const saved = await repository.update('saint-legacy', {
      firstName: 'Legacy',
      lastName: 'Member',
      gender: 'FEMALE',
      phone: '555-0100',
    });

    expect(saved.gender).toBe('FEMALE');
    expect(saved.phone).toBe('555-0100');
  });

  it('archives and restores a legacy saint without requiring a gender', async () => {
    const { store, calls, saints } = createFakeStore({
      saints: [
        {
          id: 'saint-1',
          firstName: 'Ada',
          lastName: 'Lovelace',
          gender: null,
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
    expect(saints[0]?.gender).toBeNull();
  });

  it('deletes links before deleting a saint without attendance', async () => {
    const { store, saints, calls } = createFakeStore({
      saints: [
        {
          id: 'saint-1',
          firstName: 'Ada',
          lastName: 'Lovelace',
          gender: 'FEMALE',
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
          gender: 'FEMALE',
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
