/**
 * Draft state machine for competitive League of Legends drafts with optional
 * Fearless carry-over. Pure TypeScript: no framework imports, no side effects.
 * Every function returns new immutable state or throws a descriptive Error.
 */

// ---------------------------------------------------------------------------
// Types and constants
// ---------------------------------------------------------------------------

export type Side = 'blue' | 'red';
export type SeriesFormat = 'Bo1' | 'Bo3' | 'Bo5';
export type Role = 'Top' | 'Jungle' | 'Mid' | 'ADC' | 'Support';
export type ActionKind = 'ban' | 'pick';
/** The two teams of a series. Team A is the first team entered, team B the second. */
export type TeamId = 'A' | 'B';

export const ROLES: readonly Role[] = ['Top', 'Jungle', 'Mid', 'ADC', 'Support'];
export const SIDES: readonly Side[] = ['blue', 'red'];
export const SERIES_FORMATS: readonly SeriesFormat[] = ['Bo1', 'Bo3', 'Bo5'];

/** Wins needed to take a series (first to majority). */
export const WINS_REQUIRED: Record<SeriesFormat, number> = { Bo1: 1, Bo3: 2, Bo5: 3 };
/** Maximum number of games a series can last. */
export const MAX_GAMES: Record<SeriesFormat, number> = { Bo1: 1, Bo3: 3, Bo5: 5 };

export interface DraftAction {
  kind: ActionKind;
  side: Side;
  championId: string;
  /** Required for picks, absent for bans. */
  role?: Role;
}

export interface TurnSpec {
  /** 1-based turn number within the 20-turn draft. */
  turnNumber: number;
  kind: ActionKind;
  side: Side;
  phase: string;
}

export interface GameState {
  gameNumber: number;
  /** Which team plays blue side in this game. */
  blueTeam: TeamId;
  actions: DraftAction[];
  winnerSide: Side | null;
}

export interface SeriesState {
  version: 1;
  format: SeriesFormat;
  teamNames: Record<TeamId, string>;
  fearless: boolean;
  /** Games in play order. The last entry is the current game. */
  games: GameState[];
}

export interface CreateSeriesOptions {
  fearless: boolean;
  /** Returns which team starts on blue side for the given game number (used for game 1). */
  sideForGame?: (gameNumber: number) => TeamId;
}

export type ChampionStatus = 'available' | 'banned' | 'picked' | 'fearless';

export type NameResolver = (championId: string) => string;

interface PhaseSpec {
  name: string;
  kind: ActionKind;
  sides: readonly Side[];
}

const PHASES: readonly PhaseSpec[] = [
  { name: 'Ban Phase 1', kind: 'ban', sides: ['blue', 'red', 'blue', 'red', 'blue', 'red'] },
  { name: 'Pick Phase 1', kind: 'pick', sides: ['blue', 'red', 'red', 'blue', 'blue', 'red'] },
  { name: 'Ban Phase 2', kind: 'ban', sides: ['red', 'blue', 'red', 'blue'] },
  { name: 'Pick Phase 2', kind: 'pick', sides: ['red', 'blue', 'blue', 'red'] },
];

/** The official 20-turn draft order, blue side first. */
export const DRAFT_ORDER: readonly TurnSpec[] = (() => {
  const turns: TurnSpec[] = [];
  for (const phase of PHASES) {
    for (const side of phase.sides) {
      turns.push({ turnNumber: turns.length + 1, kind: phase.kind, side, phase: phase.name });
    }
  }
  return turns;
})();

export const TOTAL_TURNS = DRAFT_ORDER.length; // 20

// ---------------------------------------------------------------------------
// Small helpers
// ---------------------------------------------------------------------------

export function otherSide(side: Side): Side {
  return side === 'blue' ? 'red' : 'blue';
}

export function otherTeam(team: TeamId): TeamId {
  return team === 'A' ? 'B' : 'A';
}

function isRole(value: unknown): value is Role {
  return typeof value === 'string' && (ROLES as readonly string[]).includes(value);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function getCurrentGame(series: SeriesState): GameState {
  const game = series.games[series.games.length - 1];
  if (!game) throw new Error('The series has no games.');
  return game;
}

/** Which team plays the given side in the given game. */
export function getTeamOnSide(game: GameState, side: Side): TeamId {
  return side === 'blue' ? game.blueTeam : otherTeam(game.blueTeam);
}

export function getSideOfTeam(game: GameState, team: TeamId): Side {
  return game.blueTeam === team ? 'blue' : 'red';
}

export function getTeamName(series: SeriesState, team: TeamId): string {
  return series.teamNames[team];
}

/** Team name playing the given side in the given game. */
export function getSideTeamName(series: SeriesState, game: GameState, side: Side): string {
  return series.teamNames[getTeamOnSide(game, side)];
}

export function isGameComplete(game: GameState): boolean {
  return game.actions.length >= TOTAL_TURNS;
}

export function getBans(game: GameState, side: Side): string[] {
  return game.actions.filter((a) => a.kind === 'ban' && a.side === side).map((a) => a.championId);
}

export function getPicks(game: GameState, side: Side): Partial<Record<Role, string>> {
  const picks: Partial<Record<Role, string>> = {};
  for (const action of game.actions) {
    if (action.kind === 'pick' && action.side === side && action.role) {
      picks[action.role] = action.championId;
    }
  }
  return picks;
}

export function getVacantRoles(game: GameState, side: Side): Role[] {
  const filled = getPicks(game, side);
  return ROLES.filter((role) => filled[role] === undefined);
}

// ---------------------------------------------------------------------------
// Series / game lifecycle
// ---------------------------------------------------------------------------

/**
 * Creates a series and starts game 1.
 * `blueTeamName` is team A, `redTeamName` is team B. Game 1 starts with team A
 * on blue side unless `options.sideForGame(1)` says otherwise.
 */
export function createSeries(
  format: SeriesFormat,
  blueTeamName: string,
  redTeamName: string,
  options: CreateSeriesOptions,
): SeriesState {
  if (!(SERIES_FORMATS as readonly string[]).includes(format)) {
    throw new Error(`Unknown series format: ${String(format)}.`);
  }
  const base: SeriesState = {
    version: 1,
    format,
    teamNames: {
      A: blueTeamName.trim() || 'Team A',
      B: redTeamName.trim() || 'Team B',
    },
    fearless: options.fearless,
    games: [],
  };
  const firstBlue = options.sideForGame ? options.sideForGame(1) : 'A';
  if (firstBlue !== 'A' && firstBlue !== 'B') {
    throw new Error('sideForGame must return "A" or "B".');
  }
  return startGame(base, 1, firstBlue);
}

/**
 * Appends a new, empty game. `gameNumber` must be the next game in sequence,
 * the previous game must have a recorded result, and the series must still be open.
 * Without `blueSideTeam`, sides swap relative to the previous game.
 */
export function startGame(series: SeriesState, gameNumber: number, blueSideTeam?: TeamId): SeriesState {
  if (gameNumber !== series.games.length + 1) {
    throw new Error(`Cannot start game ${gameNumber}: the next game is game ${series.games.length + 1}.`);
  }
  if (gameNumber > MAX_GAMES[series.format]) {
    throw new Error(`A ${series.format} series has at most ${MAX_GAMES[series.format]} games.`);
  }
  const previous = series.games[series.games.length - 1];
  if (previous && previous.winnerSide === null) {
    throw new Error(`Record the result of game ${previous.gameNumber} before starting game ${gameNumber}.`);
  }
  if (getSeriesWinner(series) !== null) {
    throw new Error('The series is already decided; no further games can start.');
  }
  const blueTeam: TeamId = blueSideTeam ?? (previous ? otherTeam(previous.blueTeam) : 'A');
  if (blueTeam !== 'A' && blueTeam !== 'B') {
    throw new Error('blueSideTeam must be "A" or "B".');
  }
  const game: GameState = { gameNumber, blueTeam, actions: [], winnerSide: null };
  return { ...series, games: [...series.games, game] };
}

/** Creates the next game after the current one has a recorded result. */
export function advanceGame(series: SeriesState, blueSideTeam?: TeamId): SeriesState {
  const current = getCurrentGame(series);
  if (current.winnerSide === null) {
    throw new Error(`Record the result of game ${current.gameNumber} before advancing.`);
  }
  return startGame(series, series.games.length + 1, blueSideTeam);
}

function replaceCurrentGame(series: SeriesState, game: GameState): SeriesState {
  return { ...series, games: [...series.games.slice(0, -1), game] };
}

// ---------------------------------------------------------------------------
// Turn logic and action validation
// ---------------------------------------------------------------------------

/** The next expected action, or null when the draft is complete. */
export function getCurrentTurn(game: GameState): TurnSpec | null {
  return DRAFT_ORDER[game.actions.length] ?? null;
}

/** Champions that cannot be picked or banned because of Fearless carry-over, for game index `gameIndex`. */
function fearlessBannedBefore(series: SeriesState, gameIndex: number): Set<string> {
  const banned = new Set<string>();
  if (!series.fearless) return banned;
  for (const game of series.games.slice(0, gameIndex)) {
    for (const action of game.actions) {
      if (action.kind === 'pick') banned.add(action.championId);
    }
  }
  return banned;
}

/** Throws a descriptive Error if `action` is not legal as the next action of a game. */
function checkNextAction(
  fearlessBanned: ReadonlySet<string>,
  actions: readonly DraftAction[],
  action: DraftAction,
): void {
  const turn = DRAFT_ORDER[actions.length];
  if (!turn) {
    throw new Error('The draft is already complete (all 20 actions were made).');
  }
  if (action.side !== turn.side || action.kind !== turn.kind) {
    throw new Error(
      `Out of turn: turn ${turn.turnNumber} is a ${turn.side} ${turn.kind}, not a ${action.side} ${action.kind}.`,
    );
  }
  if (typeof action.championId !== 'string' || action.championId === '') {
    throw new Error('A champion must be selected.');
  }
  if (fearlessBanned.has(action.championId)) {
    throw new Error(
      `${action.championId} is Fearless-banned: it was picked in an earlier game of this series.`,
    );
  }
  const existing = actions.find((a) => a.championId === action.championId);
  if (existing) {
    throw new Error(
      `${action.championId} was already ${existing.kind === 'ban' ? 'banned' : 'picked'} in this game.`,
    );
  }
  if (action.kind === 'pick') {
    if (!isRole(action.role)) {
      throw new Error('A role (Top, Jungle, Mid, ADC or Support) is required for picks.');
    }
    const roleTaken = actions.some(
      (a) => a.kind === 'pick' && a.side === action.side && a.role === action.role,
    );
    if (roleTaken) {
      throw new Error(`The ${action.side} side has already filled the ${action.role} role.`);
    }
  }
}

function normalizeAction(action: DraftAction): DraftAction {
  return action.kind === 'pick'
    ? { kind: 'pick', side: action.side, championId: action.championId, role: action.role }
    : { kind: 'ban', side: action.side, championId: action.championId };
}

/**
 * Applies an explicit action (kind, side, champion, role) to the current game.
 * Throws if it is not the expected action for the current turn.
 */
export function applyDraftAction(series: SeriesState, action: DraftAction): SeriesState {
  const game = getCurrentGame(series);
  if (game.winnerSide !== null) {
    throw new Error(`Game ${game.gameNumber} already has a recorded result.`);
  }
  const fearlessBanned = fearlessBannedBefore(series, series.games.length - 1);
  checkNextAction(fearlessBanned, game.actions, action);
  return replaceCurrentGame(series, {
    ...game,
    actions: [...game.actions, normalizeAction(action)],
  });
}

/**
 * Applies the current turn's action using the champion (and role, for picks).
 * Kind and side come from the official draft order.
 */
export function applyAction(series: SeriesState, championId: string, role?: Role): SeriesState {
  const game = getCurrentGame(series);
  const turn = getCurrentTurn(game);
  if (!turn) {
    throw new Error('The draft is already complete (all 20 actions were made).');
  }
  return applyDraftAction(series, { kind: turn.kind, side: turn.side, championId, role });
}

/** Removes the most recent action of the current game, restoring the previous turn. */
export function undoLastAction(series: SeriesState): SeriesState {
  const game = getCurrentGame(series);
  if (game.winnerSide !== null) {
    throw new Error(`Game ${game.gameNumber} already has a recorded result; reset the game to change it.`);
  }
  if (game.actions.length === 0) {
    throw new Error('Nothing to undo: no actions have been made in this game.');
  }
  return replaceCurrentGame(series, { ...game, actions: game.actions.slice(0, -1) });
}

/** Clears all actions (and any recorded result) of the current game. */
export function resetCurrentGame(series: SeriesState): SeriesState {
  const game = getCurrentGame(series);
  return replaceCurrentGame(series, { ...game, actions: [], winnerSide: null });
}

// ---------------------------------------------------------------------------
// Results and series outcome
// ---------------------------------------------------------------------------

/** Records the winner of the current game. Requires a completed draft. */
export function recordGameResult(series: SeriesState, winnerSide: Side): SeriesState {
  if (winnerSide !== 'blue' && winnerSide !== 'red') {
    throw new Error('The winner must be the blue or the red side.');
  }
  const game = getCurrentGame(series);
  if (!isGameComplete(game)) {
    throw new Error(
      `The draft of game ${game.gameNumber} is not complete (${game.actions.length}/${TOTAL_TURNS} actions).`,
    );
  }
  if (game.winnerSide !== null) {
    throw new Error(`Game ${game.gameNumber} already has a recorded result.`);
  }
  return replaceCurrentGame(series, { ...game, winnerSide });
}

export function getScore(series: SeriesState): Record<TeamId, number> {
  const score: Record<TeamId, number> = { A: 0, B: 0 };
  for (const game of series.games) {
    if (game.winnerSide !== null) score[getTeamOnSide(game, game.winnerSide)] += 1;
  }
  return score;
}

/** The team that reached the majority of wins, or null while the series is open. */
export function getSeriesWinner(series: SeriesState): TeamId | null {
  const score = getScore(series);
  const needed = WINS_REQUIRED[series.format];
  if (score.A >= needed) return 'A';
  if (score.B >= needed) return 'B';
  return null;
}

// ---------------------------------------------------------------------------
// Champion availability
// ---------------------------------------------------------------------------

/** Champion ids picked in earlier games of the series. Empty unless Fearless is on. */
export function getFearlessBanned(series: SeriesState): string[] {
  const ordered: string[] = [];
  for (const id of fearlessBannedBefore(series, series.games.length - 1)) ordered.push(id);
  return ordered;
}

export function getChampionStatus(series: SeriesState, championId: string): ChampionStatus {
  if (fearlessBannedBefore(series, series.games.length - 1).has(championId)) return 'fearless';
  const game = getCurrentGame(series);
  const action = game.actions.find((a) => a.championId === championId);
  if (!action) return 'available';
  return action.kind === 'ban' ? 'banned' : 'picked';
}

/** Champions that can still be picked or banned right now. */
export function getAvailableChampions<T extends { id: string }>(
  series: SeriesState,
  allChampions: readonly T[],
): T[] {
  const unavailable = fearlessBannedBefore(series, series.games.length - 1);
  for (const action of getCurrentGame(series).actions) unavailable.add(action.championId);
  return allChampions.filter((champion) => !unavailable.has(champion.id));
}

// ---------------------------------------------------------------------------
// Export
// ---------------------------------------------------------------------------

function describeWinner(series: SeriesState): string | null {
  const winner = getSeriesWinner(series);
  return winner ? series.teamNames[winner] : null;
}

/** Machine-readable JSON export (champion ids). */
export function exportDraftJSON(series: SeriesState): string {
  const score = getScore(series);
  const data = {
    app: 'Fearless Draft Organizer',
    series: {
      format: series.format,
      fearless: series.fearless,
      teams: { A: series.teamNames.A, B: series.teamNames.B },
      score: { A: score.A, B: score.B },
      winner: describeWinner(series),
    },
    fearlessBannedPool: getFearlessBanned(series),
    games: series.games.map((game) => ({
      gameNumber: game.gameNumber,
      blueTeam: series.teamNames[game.blueTeam],
      redTeam: getSideTeamName(series, game, 'red'),
      draftComplete: isGameComplete(game),
      winnerSide: game.winnerSide,
      winner: game.winnerSide ? getSideTeamName(series, game, game.winnerSide) : null,
      bans: { blue: getBans(game, 'blue'), red: getBans(game, 'red') },
      picks: { blue: getPicks(game, 'blue'), red: getPicks(game, 'red') },
      actions: game.actions.map((a, index) => ({
        turn: index + 1,
        kind: a.kind,
        side: a.side,
        championId: a.championId,
        ...(a.role ? { role: a.role } : {}),
      })),
    })),
  };
  return JSON.stringify(data, null, 2);
}

/** Readable English summary. `nameOf` maps champion ids to display names. */
export function exportDraftText(series: SeriesState, nameOf: NameResolver = (id) => id): string {
  const score = getScore(series);
  const lines: string[] = [];
  lines.push('Fearless Draft Organizer - Series Summary');
  lines.push(
    `Series: ${series.teamNames.A} vs ${series.teamNames.B} (${series.format}, Fearless ${series.fearless ? 'on' : 'off'})`,
  );
  lines.push(`Score: ${series.teamNames.A} ${score.A} - ${score.B} ${series.teamNames.B}`);
  const winner = describeWinner(series);
  lines.push(winner ? `Series winner: ${winner}` : 'Series winner: not decided yet');

  for (const game of series.games) {
    lines.push('');
    const blueName = getSideTeamName(series, game, 'blue');
    const redName = getSideTeamName(series, game, 'red');
    const status = game.winnerSide
      ? `Winner: ${getSideTeamName(series, game, game.winnerSide)} (${game.winnerSide} side)`
      : isGameComplete(game)
        ? 'Draft complete, result pending'
        : `Draft in progress (${game.actions.length}/${TOTAL_TURNS} actions)`;
    lines.push(`Game ${game.gameNumber}: ${blueName} (blue) vs ${redName} (red) - ${status}`);
    for (const side of SIDES) {
      const teamName = getSideTeamName(series, game, side);
      const bans = getBans(game, side).map(nameOf);
      const picks = getPicks(game, side);
      lines.push(`  ${teamName} (${side})`);
      lines.push(`    Bans: ${bans.length > 0 ? bans.join(', ') : '-'}`);
      lines.push('    Picks:');
      for (const role of ROLES) {
        const id = picks[role];
        lines.push(`      ${role}: ${id !== undefined ? nameOf(id) : '-'}`);
      }
    }
  }

  const pool = getFearlessBanned(series);
  if (series.fearless) {
    lines.push('');
    lines.push(`Fearless-banned pool: ${pool.length > 0 ? pool.map(nameOf).join(', ') : '-'}`);
  }
  return lines.join('\n');
}

// ---------------------------------------------------------------------------
// Serialization (localStorage and shareable URLs)
// ---------------------------------------------------------------------------

/** Compact JSON string. For URLs, wrap it with encodeURIComponent. */
export function serializeSeries(series: SeriesState): string {
  return JSON.stringify(series);
}

/**
 * Parses and validates serialized series data. Every action is replayed through
 * the draft rules, so corrupted or hand-edited data throws a descriptive Error.
 */
export function deserializeSeries(text: string): SeriesState {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new Error('Invalid series data: not valid JSON.');
  }
  if (!isRecord(raw)) throw new Error('Invalid series data: expected an object.');
  if (raw.version !== 1) throw new Error('Invalid series data: unsupported version.');

  const format = raw.format;
  if (typeof format !== 'string' || !(SERIES_FORMATS as readonly string[]).includes(format)) {
    throw new Error('Invalid series data: unknown format.');
  }
  const seriesFormat = format as SeriesFormat;
  const names = raw.teamNames;
  if (!isRecord(names) || typeof names.A !== 'string' || typeof names.B !== 'string') {
    throw new Error('Invalid series data: team names are missing.');
  }
  if (typeof raw.fearless !== 'boolean') {
    throw new Error('Invalid series data: fearless flag is missing.');
  }
  const rawGames = raw.games;
  if (!Array.isArray(rawGames) || rawGames.length === 0 || rawGames.length > MAX_GAMES[seriesFormat]) {
    throw new Error('Invalid series data: wrong number of games.');
  }

  let series: SeriesState = {
    version: 1,
    format: seriesFormat,
    teamNames: { A: names.A, B: names.B },
    fearless: raw.fearless,
    games: [],
  };

  rawGames.forEach((rawGame: unknown, index: number) => {
    if (!isRecord(rawGame)) throw new Error(`Invalid series data: game ${index + 1} is malformed.`);
    if (rawGame.gameNumber !== index + 1) {
      throw new Error(`Invalid series data: game ${index + 1} has a wrong game number.`);
    }
    const blueTeam = rawGame.blueTeam;
    if (blueTeam !== 'A' && blueTeam !== 'B') {
      throw new Error(`Invalid series data: game ${index + 1} has an unknown blue-side team.`);
    }
    const winnerSide = rawGame.winnerSide;
    if (winnerSide !== null && winnerSide !== 'blue' && winnerSide !== 'red') {
      throw new Error(`Invalid series data: game ${index + 1} has an unknown winner.`);
    }
    if (!Array.isArray(rawGame.actions)) {
      throw new Error(`Invalid series data: game ${index + 1} has no action list.`);
    }
    if (index > 0 && getSeriesWinner(series) !== null) {
      throw new Error('Invalid series data: games exist after the series was decided.');
    }
    if (index > 0 && series.games[index - 1]?.winnerSide === null) {
      throw new Error(`Invalid series data: game ${index} has no result but game ${index + 1} exists.`);
    }

    const fearlessBanned = fearlessBannedBefore(series, index);
    const actions: DraftAction[] = [];
    for (const rawAction of rawGame.actions as unknown[]) {
      if (!isRecord(rawAction)) throw new Error(`Invalid series data: game ${index + 1} has a malformed action.`);
      const { kind, side, championId, role } = rawAction;
      if ((kind !== 'ban' && kind !== 'pick') || (side !== 'blue' && side !== 'red') || typeof championId !== 'string') {
        throw new Error(`Invalid series data: game ${index + 1} has a malformed action.`);
      }
      if (kind === 'pick' && !isRole(role)) {
        throw new Error(`Invalid series data: game ${index + 1} has a pick without a valid role.`);
      }
      const action = normalizeAction({ kind, side, championId, role: kind === 'pick' ? (role as Role) : undefined });
      checkNextAction(fearlessBanned, actions, action);
      actions.push(action);
    }
    if (winnerSide !== null && actions.length !== TOTAL_TURNS) {
      throw new Error(`Invalid series data: game ${index + 1} has a result but an incomplete draft.`);
    }
    series = { ...series, games: [...series.games, { gameNumber: index + 1, blueTeam, actions, winnerSide }] };
  });

  return series;
}
