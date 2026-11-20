import { describe, expect, it } from 'vitest';
import {
  compareTextInsensitive,
  toggleSortDirection,
} from './sort';

describe('sort utilities', () => {
  describe('toggleSortDirection', () => {
    it('toggles asc to desc', () => {
      expect(toggleSortDirection('asc')).toBe('desc');
    });

    it('toggles desc to asc', () => {
      expect(toggleSortDirection('desc')).toBe('asc');
    });
  });

  describe('compareTextInsensitive', () => {
    it('returns negative when first string comes before second alphabetically', () => {
      expect(compareTextInsensitive('alice', 'bob')).toBeLessThan(0);
    });

    it('returns positive when first string comes after second alphabetically', () => {
      expect(compareTextInsensitive('charlie', 'bob')).toBeGreaterThan(0);
    });

    it('treats uppercase and lowercase equivalents as equal', () => {
      expect(compareTextInsensitive('Alice', 'alice')).toBe(0);
      expect(compareTextInsensitive('BOB', 'bob')).toBe(0);
    });

    it('handles empty strings', () => {
      expect(compareTextInsensitive('', '')).toBe(0);
      expect(compareTextInsensitive('', 'a')).toBeLessThan(0);
      expect(compareTextInsensitive('a', '')).toBeGreaterThan(0);
    });
  });
});
