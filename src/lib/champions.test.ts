import { describe, expect, it } from 'vitest';
import { CHAMPIONS, CLASS_TAGS, championName } from './champions';
import raw from '../data/champions.json';

describe('champion dataset', () => {
  it('matches its declared count and has unique ids', () => {
    expect(raw.count).toBe(raw.champions.length);
    expect(CHAMPIONS).toHaveLength(raw.count);
    expect(new Set(CHAMPIONS.map((c) => c.id)).size).toBe(CHAMPIONS.length);
  });

  it('has the expected fields for every champion', () => {
    for (const champion of CHAMPIONS) {
      expect(typeof champion.id).toBe('string');
      expect(typeof champion.name).toBe('string');
      expect(Array.isArray(champion.tags)).toBe(true);
    }
    expect(CLASS_TAGS.length).toBeGreaterThan(0);
  });

  it('resolves names and falls back to the id', () => {
    expect(championName('Ahri')).toBe('Ahri');
    expect(championName('NotAChampion')).toBe('NotAChampion');
  });
});
