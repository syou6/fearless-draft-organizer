import { CHAMPIONS, championName } from './champions';
import type { TeamId } from './draft';

export type PoolTag = 'comfort' | 'mustBan' | 'avoid';

/** Per-team champion pool: team -> champion id -> tag. */
export type Pools = Record<TeamId, Record<string, PoolTag>>;

export const POOL_TAGS: readonly PoolTag[] = ['comfort', 'mustBan', 'avoid'];

export const POOL_TAG_LABELS: Record<PoolTag, string> = {
  comfort: 'Comfort',
  mustBan: 'Must-ban',
  avoid: 'Avoid',
};

const CHAMPION_IDS = new Set(CHAMPIONS.map((champion) => champion.id));

export function isPoolTag(value: unknown): value is PoolTag {
  return typeof value === 'string' && (POOL_TAGS as readonly string[]).includes(value);
}

export function isKnownChampion(championId: unknown): championId is string {
  return typeof championId === 'string' && CHAMPION_IDS.has(championId);
}

function assertChampion(championId: string): void {
  if (!isKnownChampion(championId)) throw new Error(`Unknown champion id: ${championId}`);
}

export function emptyPools(): Pools {
  return { A: {}, B: {} };
}

/** Returns new pools with the champion tagged (replacing any previous tag for that team). */
export function setPoolTag(pools: Pools, team: TeamId, championId: string, tag: PoolTag): Pools {
  assertChampion(championId);
  if (!isPoolTag(tag)) throw new Error(`Invalid pool tag: ${String(tag)}`);
  return { ...pools, [team]: { ...pools[team], [championId]: tag } };
}

/** Returns new pools with the champion's tag removed (no-op if untagged). */
export function clearPoolTag(pools: Pools, team: TeamId, championId: string): Pools {
  assertChampion(championId);
  const teamPool = { ...pools[team] };
  delete teamPool[championId];
  return { ...pools, [team]: teamPool };
}

export function getPoolTag(pools: Pools, team: TeamId, championId: string): PoolTag | null {
  return pools[team][championId] ?? null;
}

/** Champion ids with the given tag for a team, sorted by champion name. */
export function poolList(pools: Pools, team: TeamId, tag: PoolTag): string[] {
  return Object.entries(pools[team])
    .filter(([, value]) => value === tag)
    .map(([id]) => id)
    .sort((a, b) => championName(a).localeCompare(championName(b)));
}

export function poolCounts(pools: Pools, team: TeamId): Record<PoolTag, number> {
  const counts: Record<PoolTag, number> = { comfort: 0, mustBan: 0, avoid: 0 };
  for (const value of Object.values(pools[team])) counts[value] += 1;
  return counts;
}

/** Drops invalid entries; tolerates missing or malformed input (e.g. state saved before pools existed). */
export function sanitizePools(value: unknown): Pools {
  const pools = emptyPools();
  if (typeof value !== 'object' || value === null) return pools;
  for (const team of ['A', 'B'] as const) {
    const teamValue = (value as Record<string, unknown>)[team];
    if (typeof teamValue !== 'object' || teamValue === null) continue;
    for (const [championId, tag] of Object.entries(teamValue)) {
      if (isKnownChampion(championId) && isPoolTag(tag)) pools[team][championId] = tag;
    }
  }
  return pools;
}
