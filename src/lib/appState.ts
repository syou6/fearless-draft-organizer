import {
  advanceGame,
  applyAction,
  deserializeSeries,
  recordGameResult,
  resetCurrentGame,
  serializeSeries,
  undoLastAction,
} from './draft';
import type { Role, Side, SeriesState, TeamId } from './draft';
import { clearPoolTag, emptyPools, sanitizePools, setPoolTag } from './pools';
import type { PoolTag, Pools } from './pools';
import { parseShareParam, readShareParamFromLocation } from './share';

export const STORAGE_KEY = 'fearless-draft-organizer-v1';

export type NotePriority = 'high' | 'medium' | 'low' | 'none';

export const NOTE_PRIORITIES: readonly NotePriority[] = ['high', 'medium', 'low', 'none'];

export interface Note {
  text: string;
  priority: NotePriority;
}

/** Opponent notes: team -> champion id -> structured note. */
export type Notes = Record<TeamId, Record<string, Note>>;

export interface AppState {
  series: SeriesState | null;
  notes: Notes;
  pools: Pools;
  error: string | null;
}

export type AppAction =
  | { type: 'startSeries'; series: SeriesState }
  | { type: 'newSeries' }
  | { type: 'select'; championId: string; role?: Role }
  | { type: 'undo' }
  | { type: 'resetGame' }
  | { type: 'recordResult'; winnerSide: Side }
  | { type: 'nextGame' }
  | { type: 'setNote'; team: TeamId; championId: string; text: string; priority: NotePriority }
  | { type: 'setPoolTag'; team: TeamId; championId: string; tag: PoolTag }
  | { type: 'clearPoolTag'; team: TeamId; championId: string }
  | { type: 'dismissError' };

export function emptyNotes(): Notes {
  return { A: {}, B: {} };
}

export function initialState(): AppState {
  return { series: null, notes: emptyNotes(), pools: emptyPools(), error: null };
}

function withPools(state: AppState, change: (pools: Pools) => Pools): AppState {
  try {
    return { ...state, pools: change(state.pools), error: null };
  } catch (error) {
    return { ...state, error: error instanceof Error ? error.message : String(error) };
  }
}

function withSeries(state: AppState, change: (series: SeriesState) => SeriesState): AppState {
  if (!state.series) return state;
  try {
    return { ...state, series: change(state.series), error: null };
  } catch (error) {
    return { ...state, error: error instanceof Error ? error.message : String(error) };
  }
}

export function appReducer(state: AppState, action: AppAction): AppState {
  switch (action.type) {
    case 'startSeries':
      return { series: action.series, notes: emptyNotes(), pools: emptyPools(), error: null };
    case 'newSeries':
      return initialState();
    case 'select':
      return withSeries(state, (series) => applyAction(series, action.championId, action.role));
    case 'undo':
      return withSeries(state, undoLastAction);
    case 'resetGame':
      return withSeries(state, resetCurrentGame);
    case 'recordResult':
      return withSeries(state, (series) => recordGameResult(series, action.winnerSide));
    case 'nextGame':
      return withSeries(state, (series) => advanceGame(series));
    case 'setNote': {
      const teamNotes = { ...state.notes[action.team] };
      if (action.text.trim() === '') delete teamNotes[action.championId];
      else teamNotes[action.championId] = { text: action.text, priority: action.priority };
      return { ...state, notes: { ...state.notes, [action.team]: teamNotes } };
    }
    case 'setPoolTag':
      return withPools(state, (pools) => setPoolTag(pools, action.team, action.championId, action.tag));
    case 'clearPoolTag':
      return withPools(state, (pools) => clearPoolTag(pools, action.team, action.championId));
    case 'dismissError':
      return { ...state, error: null };
  }
}

interface PersistedState {
  series: string | null;
  notes: Notes;
  /** Absent in state saved before champion pools existed. */
  pools?: Pools;
}

function sanitizeNotes(value: unknown): Notes {
  const notes = emptyNotes();
  if (typeof value !== 'object' || value === null) return notes;
  for (const team of ['A', 'B'] as const) {
    const teamValue = (value as Record<string, unknown>)[team];
    if (typeof teamValue !== 'object' || teamValue === null) continue;
    for (const [championId, entry] of Object.entries(teamValue)) {
      if (typeof entry === 'string') {
        // Legacy format: a bare string.
        if (entry.trim() !== '') notes[team][championId] = { text: entry, priority: 'none' };
      } else if (typeof entry === 'object' && entry !== null) {
        const { text, priority } = entry as Record<string, unknown>;
        if (typeof text !== 'string' || text.trim() === '') continue;
        notes[team][championId] = { text, priority: NOTE_PRIORITIES.find((p) => p === priority) ?? 'none' };
      }
    }
  }
  return notes;
}

/** Restores state from storage; falls back to an empty state if nothing valid is stored. */
export function loadState(storage: Pick<Storage, 'getItem'> | undefined = safeStorage()): AppState {
  if (!storage) return initialState();
  try {
    const text = storage.getItem(STORAGE_KEY);
    if (!text) return initialState();
    const persisted = JSON.parse(text) as Partial<PersistedState>;
    const series = typeof persisted.series === 'string' ? deserializeSeries(persisted.series) : null;
    return { series, notes: sanitizeNotes(persisted.notes), pools: sanitizePools(persisted.pools), error: null };
  } catch {
    return initialState();
  }
}

export const SHARE_WARNING =
  'The shared draft link could not be loaded (invalid or corrupted data). Starting with your saved series instead.';

export interface InitialState {
  state: AppState;
  /** Set when the URL carried a share parameter that could not be loaded. */
  shareWarning: string | null;
  /** True only when a valid share parameter was loaded into the state. */
  fromShare: boolean;
}

/**
 * Initial app state: a valid shared link in the URL wins (notes start empty);
 * an invalid one is ignored with a warning and the saved series is used instead.
 */
export function loadInitialState(
  storage: Pick<Storage, 'getItem'> | undefined = safeStorage(),
  shareParam: string | null = readShareParamFromLocation(),
): InitialState {
  if (shareParam) {
    try {
      return {
        state: { series: parseShareParam(shareParam), notes: emptyNotes(), pools: emptyPools(), error: null },
        shareWarning: null,
        fromShare: true,
      };
    } catch {
      return { state: loadState(storage), shareWarning: SHARE_WARNING, fromShare: false };
    }
  }
  return { state: loadState(storage), shareWarning: null, fromShare: false };
}

export function saveState(
  state: AppState,
  storage: Pick<Storage, 'setItem'> | undefined = safeStorage(),
): void {
  if (!storage) return;
  const persisted: PersistedState = {
    series: state.series ? serializeSeries(state.series) : null,
    notes: state.notes,
    pools: state.pools,
  };
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(persisted));
  } catch {
    // Storage may be full or disabled; the app keeps working in memory.
  }
}

function safeStorage(): Storage | undefined {
  try {
    return typeof window !== 'undefined' ? window.localStorage : undefined;
  } catch {
    return undefined;
  }
}
