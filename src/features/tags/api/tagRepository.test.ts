import { describe, expect, it } from 'vitest';
import { sortTags, type TagRecord } from '../domain/tag';
import { createTagRepository } from './tagRepository';
import type { TagStore } from './tagStore';

function createFakeStore(
  initial: TagRecord[] = [],
  initialLinks: Record<string, { id: string }[]> = {},
) {
  const tags = initial.map((tag) => ({ ...tag }));
  const links = new Map(
    Object.entries(initialLinks).map(([tagId, entries]) => [
      tagId,
      entries.map((entry) => ({ ...entry })),
    ]),
  );
  const calls: string[] = [];
  let nextId = initial.length + 1;

  const store: TagStore = {
    async list() {
      return [...tags];
    },
    async findByNameKey(nameKey) {
      return tags.find((tag) => tag.nameKey === nameKey);
    },
    async create(data) {
      const tag = { id: `tag-${nextId++}`, ...data };
      tags.push(tag);
      calls.push(`create:${tag.id}`);
      return tag;
    },
    async update(id, data) {
      const index = tags.findIndex((tag) => tag.id === id);
      const tag = { id, ...data };
      if (index >= 0) {
        tags[index] = tag;
      }
      calls.push(`update:${id}`);
      return tag;
    },
    async delete(id) {
      const index = tags.findIndex((tag) => tag.id === id);
      if (index >= 0) {
        tags.splice(index, 1);
      }
      calls.push(`deleteTag:${id}`);
    },
    async listLinksForTag(tagId) {
      return links.get(tagId) ?? [];
    },
    async deleteLink(id) {
      calls.push(`deleteLink:${id}`);
      for (const entries of links.values()) {
        const index = entries.findIndex((entry) => entry.id === id);
        if (index >= 0) {
          entries.splice(index, 1);
        }
      }
    },
  };

  return { store, tags, calls };
}

describe('createTagRepository', () => {
  it('creates a tag with a trimmed name, lowercase key, and normalized color', async () => {
    const { store } = createFakeStore();
    const repository = createTagRepository(store);

    const tag = await repository.create({
      name: '  Full Timer ',
      color: '#ABCDEF',
    });

    expect(tag).toMatchObject({
      name: 'Full Timer',
      nameKey: 'full timer',
      color: '#abcdef',
    });
  });

  it('rejects a duplicate name regardless of case', async () => {
    const { store } = createFakeStore([
      { id: 'tag-1', name: 'Elder', nameKey: 'elder', color: null },
    ]);
    const repository = createTagRepository(store);

    await expect(
      repository.create({ name: '  elder ' }),
    ).rejects.toThrowError('A tag named "Elder" already exists.');
  });

  it('updates the lookup key when a tag is renamed', async () => {
    const { store, tags } = createFakeStore([
      { id: 'tag-1', name: 'Elder', nameKey: 'elder', color: null },
    ]);
    const repository = createTagRepository(store);

    const renamed = await repository.update('tag-1', { name: 'Shepherd' });

    expect(renamed.nameKey).toBe('shepherd');
    expect(tags[0]?.nameKey).toBe('shepherd');
  });

  it('rejects a rename that collides with another tag', async () => {
    const { store } = createFakeStore([
      { id: 'tag-1', name: 'Elder', nameKey: 'elder', color: null },
      { id: 'tag-2', name: 'Full Timer', nameKey: 'full timer', color: null },
    ]);
    const repository = createTagRepository(store);

    await expect(
      repository.update('tag-1', { name: 'full timer' }),
    ).rejects.toThrowError('A tag named "Full Timer" already exists.');
  });

  it('deletes saint links before deleting the tag', async () => {
    const { store, tags, calls } = createFakeStore(
      [{ id: 'tag-1', name: 'Elder', nameKey: 'elder', color: null }],
      { 'tag-1': [{ id: 'link-1' }, { id: 'link-2' }] },
    );
    const repository = createTagRepository(store);

    await repository.remove('tag-1');

    expect(calls).toEqual([
      'deleteLink:link-1',
      'deleteLink:link-2',
      'deleteTag:tag-1',
    ]);
    expect(tags).toHaveLength(0);
  });

  it('rejects an empty name and a malformed color', async () => {
    const { store } = createFakeStore();
    const repository = createTagRepository(store);

    await expect(repository.create({ name: '   ' })).rejects.toThrowError(
      'Tag name is required.',
    );
    await expect(
      repository.create({ name: 'Elder', color: 'blue' }),
    ).rejects.toThrowError(/six-digit hex/);
  });
});

describe('sortTags', () => {
  const youth: TagRecord = {
    id: 'tag-youth',
    name: 'Youth',
    nameKey: 'youth',
    color: null,
  };
  const elder: TagRecord = {
    id: 'tag-elder',
    name: 'elder',
    nameKey: 'elder',
    color: null,
  };
  const deacon: TagRecord = {
    id: 'tag-deacon',
    name: 'Deacon',
    nameKey: 'deacon',
    color: null,
  };

  it('sorts tags ascending by name case-insensitively by default', () => {
    const sorted = sortTags([youth, elder, deacon]);
    expect(sorted.map((t) => t.id)).toEqual(['tag-deacon', 'tag-elder', 'tag-youth']);
  });

  it('sorts tags descending when direction is desc', () => {
    const sorted = sortTags([youth, elder, deacon], 'desc');
    expect(sorted.map((t) => t.id)).toEqual(['tag-youth', 'tag-elder', 'tag-deacon']);
  });

  it('does not mutate the source array', () => {
    const list = [youth, deacon];
    const copy = [...list];
    sortTags(list);
    expect(list).toEqual(copy);
  });

  it('breaks ties deterministically by id', () => {
    const tagA1: TagRecord = { id: 'tag-2', name: 'Campus', nameKey: 'campus', color: null };
    const tagA2: TagRecord = { id: 'tag-1', name: 'Campus', nameKey: 'campus', color: null };
    const sorted = sortTags([tagA1, tagA2], 'desc');
    expect(sorted.map((t) => t.id)).toEqual(['tag-1', 'tag-2']);
  });
});
