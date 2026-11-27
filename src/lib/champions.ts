import championData from '../data/champions.json';

export interface Champion {
  id: string;
  name: string;
  title: string;
  tags: string[];
}

interface ChampionDataset {
  source: string;
  version: string;
  url: string;
  generated: string;
  licenseNote: string;
  count: number;
  champions: Champion[];
}

const dataset = championData as ChampionDataset;

export const DATA_VERSION: string = dataset.version;

/** All champions, sorted by display name. */
export const CHAMPIONS: readonly Champion[] = [...dataset.champions].sort((a, b) =>
  a.name.localeCompare(b.name),
);

/** Sorted, de-duplicated class tags (Fighter, Mage, ...). */
export const CLASS_TAGS: readonly string[] = Array.from(
  new Set(CHAMPIONS.flatMap((champion) => champion.tags)),
).sort();

const NAMES = new Map<string, string>(CHAMPIONS.map((champion) => [champion.id, champion.name]));

/** Display name for a champion id (falls back to the id itself). */
export function championName(championId: string): string {
  return NAMES.get(championId) ?? championId;
}
