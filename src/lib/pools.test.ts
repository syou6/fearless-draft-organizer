import { describe, expect, it } from 'vitest';
import { CHAMPIONS } from './champions';
import { clearPoolTag, emptyPools, getPoolTag, poolCounts, poolList, sanitizePools, setPoolTag } from './pools';
import type { PoolTag } from './pools';

const [first, second, third] = CHAMPIONS.map((champion) => champion.id);

describe('pools', () => {
  it('emptyPools returns independent empty pools for both teams', () => {
    const a = emptyPools();
    const b = emptyPools();
    expect(a).toEqual({ A: {}, B: {} });
    expect(a.A).not.toBe(b.A);
    expect(poolCounts(a, 'A')).toEqual({ comfort: 0, mustBan: 0, avoid: 0 });
  });

  it('sets and gets a tag without mutating the input', () => {
    const base = emptyPools();
    const next = setPoolTag(base, 'A', first, 'comfort');
    expect(getPoolTag(next, 'A', first)).toBe('comfort');
    expect(getPoolTag(next, 'B', first)).toBeNull();
    expect(getPoolTag(base, 'A', first)).toBeNull();
  });

  it('replaces an existing tag for the same champion', () => {
    let pools = setPoolTag(emptyPools(), 'A', first, 'comfort');
    pools = setPoolTag(pools, 'A', first, 'avoid');
    expect(getPoolTag(pools, 'A', first)).toBe('avoid');
    expect(poolCounts(pools, 'A')).toEqual({ comfort: 0, mustBan: 0, avoid: 1 });
  });

  it('clears a tag, and clearing an untagged champion is a no-op', () => {
    const tagged = setPoolTag(emptyPools(), 'B', first, 'mustBan');
    const cleared = clearPoolTag(tagged, 'B', first);
    expect(getPoolTag(cleared, 'B', first)).toBeNull();
    expect(getPoolTag(tagged, 'B', first)).toBe('mustBan');
    expect(clearPoolTag(cleared, 'B', first)).toEqual(cleared);
  });

  it('throws for an unknown champion id', () => {
    expect(() => setPoolTag(emptyPools(), 'A', 'NotAChampion', 'comfort')).toThrow(/Unknown champion/);
    expect(() => clearPoolTag(emptyPools(), 'A', 'NotAChampion')).toThrow(/Unknown champion/);
  });

  it('throws for an invalid tag', () => {
    expect(() => setPoolTag(emptyPools(), 'A', first, 'bogus' as PoolTag)).toThrow(/Invalid pool tag/);
  });

  it('lists champions of a tag sorted by champion name', () => {
    let pools = emptyPools();
    for (const id of [third, first, second]) pools = setPoolTag(pools, 'A', id, 'comfort');
    pools = setPoolTag(pools, 'A', CHAMPIONS[10].id, 'avoid');
    expect(poolList(pools, 'A', 'comfort')).toEqual([first, second, third]);
    expect(poolList(pools, 'A', 'avoid')).toEqual([CHAMPIONS[10].id]);
    expect(poolList(pools, 'A', 'mustBan')).toEqual([]);
    expect(poolList(pools, 'B', 'comfort')).toEqual([]);
  });

  it('counts tags per team', () => {
    let pools = emptyPools();
    pools = setPoolTag(pools, 'A', first, 'comfort');
    pools = setPoolTag(pools, 'A', second, 'comfort');
    pools = setPoolTag(pools, 'A', third, 'mustBan');
    pools = setPoolTag(pools, 'B', first, 'avoid');
    expect(poolCounts(pools, 'A')).toEqual({ comfort: 2, mustBan: 1, avoid: 0 });
    expect(poolCounts(pools, 'B')).toEqual({ comfort: 0, mustBan: 0, avoid: 1 });
  });

  it('sanitizePools tolerates missing and malformed data and drops bad entries', () => {
    expect(sanitizePools(undefined)).toEqual(emptyPools());
    expect(sanitizePools('nope')).toEqual(emptyPools());
    const cleaned = sanitizePools({
      A: { [first]: 'comfort', Nobody: 'comfort', [second]: 'wrong' },
      B: 5,
    });
    expect(cleaned).toEqual({ A: { [first]: 'comfort' }, B: {} });
  });
});
