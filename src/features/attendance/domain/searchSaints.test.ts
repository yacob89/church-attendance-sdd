import { describe, expect, it } from 'vitest';
import {
  normalizeSearchText,
  searchSaints,
  type SearchableSaint,
} from './searchSaints';

const roster: SearchableSaint[] = [
  { id: '1', firstName: 'José', lastName: 'Núñez', username: 'jnunez' },
  { id: '2', firstName: 'Katherine', lastName: 'Johnson', username: 'kjohnson' },
  { id: '3', firstName: 'Catherine', lastName: 'Johansen', username: 'cjohansen' },
  { id: '4', firstName: 'Ada', lastName: 'Lovelace', username: 'ada_l' },
  { id: '5', firstName: 'Renée', lastName: 'Chloé', username: 'r.chloe' },
  { id: '6', firstName: 'John', lastName: 'Smith', username: 'jsmith' },
];

describe('normalizeSearchText', () => {
  it('folds accents, case, and extra whitespace', () => {
    expect(normalizeSearchText('  José   Núñez  ')).toBe('jose nunez');
    expect(normalizeSearchText('RENÉE')).toBe('renee');
  });
});

describe('searchSaints', () => {
  it('returns all saints unchanged when the query is blank', () => {
    expect(searchSaints(roster, '').map((s) => s.id)).toEqual(
      roster.map((s) => s.id),
    );
    expect(searchSaints(roster, '   ').map((s) => s.id)).toEqual(
      roster.map((s) => s.id),
    );
  });

  it('matches names despite small misspellings', () => {
    const results = searchSaints(roster, 'Lovlace');
    expect(results[0]?.id).toBe('4');

    const misspelledFirst = searchSaints(roster, 'Katerine');
    expect(misspelledFirst.map((s) => s.id)).toContain('2');
  });

  it('matches reversed name order (last name before first name)', () => {
    const results = searchSaints(roster, 'Lovelace Ada');
    expect(results[0]?.id).toBe('4');

    const reversedAccented = searchSaints(roster, 'Nunez Jose');
    expect(reversedAccented[0]?.id).toBe('1');
  });

  it('matches across accent and case differences', () => {
    expect(searchSaints(roster, 'jose nunez')[0]?.id).toBe('1');
    expect(searchSaints(roster, 'JOSÉ')[0]?.id).toBe('1');
    expect(searchSaints(roster, 'renee chloe')[0]?.id).toBe('5');
  });

  it('matches partial input and username', () => {
    expect(searchSaints(roster, 'ada_l')[0]?.id).toBe('4');
    expect(searchSaints(roster, 'jsmi')[0]?.id).toBe('6');
    expect(searchSaints(roster, 'love')[0]?.id).toBe('4');
  });

  it('ranks closer matches ahead of looser matches', () => {
    const results = searchSaints(roster, 'Katherine Johnson');
    expect(results[0]?.id).toBe('2');
    expect(results.map((s) => s.id)).toContain('3');
    expect(results.findIndex((s) => s.id === '2')).toBeLessThan(
      results.findIndex((s) => s.id === '3'),
    );
  });

  it('returns an empty list when nothing matches', () => {
    expect(searchSaints(roster, 'zzzzzqwerty')).toEqual([]);
  });
});
