import { describe, expect, it } from 'vitest';
import {
  DRAFT_ORDER,
  ROLES,
  advanceGame,
  applyAction,
  applyDraftAction,
  createSeries,
  deserializeSeries,
  exportDraftJSON,
  exportDraftText,
  getAvailableChampions,
  getBans,
  getCurrentGame,
  getCurrentTurn,
  getFearlessBanned,
  getPicks,
  getScore,
  getSeriesWinner,
  getSideOfTeam,
  isGameComplete,
  recordGameResult,
  resetCurrentGame,
  serializeSeries,
  startGame,
  undoLastAction,
} from './draft';
import type { SeriesFormat, SeriesState, TeamId } from './draft';

const REAL = [
  'Aatrox', 'Ahri', 'Akali', 'Alistar', 'Amumu', 'Anivia', 'Annie', 'Ashe', 'Brand', 'Braum',
  'Caitlyn', 'Darius', 'Diana', 'Draven', 'Ezreal', 'Fiora', 'Garen', 'Jinx', 'Leona', 'Lux',
];
const POOL: string[] = [...REAL, ...Array.from({ length: 120 }, (_, i) => `Extra${i}`)];

/** 20 distinct champion ids for game number n (0-based). */
function gameIds(n: number): string[] {
  return POOL.slice(n * 20, n * 20 + 20);
}

/** Plays all 20 turns of the current game with the given ids (one per turn, in turn order). */
function fullDraft(series: SeriesState, ids: string[]): SeriesState {
  let s = series;
  const roleIndex = { blue: 0, red: 0 };
  DRAFT_ORDER.forEach((turn, i) => {
    const id = ids[i] as string;
    s = turn.kind === 'ban' ? applyAction(s, id) : applyAction(s, id, ROLES[roleIndex[turn.side]++]);
  });
  return s;
}

function picksOfIds(ids: string[]): string[] {
  return ids.filter((_, i) => (DRAFT_ORDER[i] as { kind: string }).kind === 'pick');
}

function bansOfIds(ids: string[]): string[] {
  return ids.filter((_, i) => (DRAFT_ORDER[i] as { kind: string }).kind === 'ban');
}

/** Drafts the current game, records a win for `team`, and advances if the series is still open. */
function playGame(series: SeriesState, gameIndex: number, team: TeamId): SeriesState {
  let s = fullDraft(series, gameIds(gameIndex));
  s = recordGameResult(s, getSideOfTeam(getCurrentGame(s), team));
  return getSeriesWinner(s) === null ? advanceGame(s) : s;
}

function newSeries(format: SeriesFormat = 'Bo3', fearless = true): SeriesState {
  return createSeries(format, 'Alpha', 'Beta', { fearless });
}

describe('draft order', () => {
  it('follows the official 20-turn order, blue side first', () => {
    const summary = DRAFT_ORDER.map((t) => `${t.side[0]}${t.kind[0]}`).join(' ');
    expect(summary).toBe(
      [
        'bb rb bb rb bb rb', // bans 1-6: B R B R B R
        'bp rp rp bp bp rp', // picks 1-6: B R R B B R
        'rb bb rb bb', // bans 7-10: R B R B
        'rp bp bp rp', // picks 7-10: R B B R
      ].join(' '),
    );
    expect(DRAFT_ORDER).toHaveLength(20);
    expect(DRAFT_ORDER.map((t) => t.turnNumber)).toEqual(Array.from({ length: 20 }, (_, i) => i + 1));
  });

  it('gives each side 5 bans and 5 picks', () => {
    for (const side of ['blue', 'red'] as const) {
      expect(DRAFT_ORDER.filter((t) => t.side === side && t.kind === 'ban')).toHaveLength(5);
      expect(DRAFT_ORDER.filter((t) => t.side === side && t.kind === 'pick')).toHaveLength(5);
    }
  });
});

describe('full draft', () => {
  it('completes a Bo1 draft in official order with 10 picks and 10 bans', () => {
    const s = fullDraft(newSeries('Bo1', false), gameIds(0));
    const game = getCurrentGame(s);
    expect(isGameComplete(game)).toBe(true);
    expect(getCurrentTurn(game)).toBeNull();
    expect(game.actions.filter((a) => a.kind === 'pick')).toHaveLength(10);
    expect(game.actions.filter((a) => a.kind === 'ban')).toHaveLength(10);
    expect(game.actions.map((a) => `${a.side}:${a.kind}`)).toEqual(
      DRAFT_ORDER.map((t) => `${t.side}:${t.kind}`),
    );
    expect(Object.keys(getPicks(game, 'blue'))).toHaveLength(5);
    expect(Object.keys(getPicks(game, 'red'))).toHaveLength(5);
    expect(getBans(game, 'blue')).toHaveLength(5);
    expect(getBans(game, 'red')).toHaveLength(5);
  });

  it('reports the next expected turn while drafting', () => {
    const s = applyAction(newSeries(), 'Ahri');
    const turn = getCurrentTurn(getCurrentGame(s));
    expect(turn).toMatchObject({ turnNumber: 2, kind: 'ban', side: 'red' });
  });

  it('rejects any action once the draft is complete', () => {
    const s = fullDraft(newSeries('Bo1', false), gameIds(0));
    expect(() => applyAction(s, 'Zed', 'Top')).toThrow(/complete/);
  });
});

describe('validation', () => {
  it('throws when the wrong side acts', () => {
    const s = newSeries();
    expect(() => applyDraftAction(s, { kind: 'ban', side: 'red', championId: 'Ahri' })).toThrow(/Out of turn/);
  });

  it('throws when the wrong kind of action is attempted', () => {
    const s = newSeries();
    expect(() => applyDraftAction(s, { kind: 'pick', side: 'blue', championId: 'Ahri', role: 'Top' })).toThrow(
      /Out of turn/,
    );
  });

  it('throws when picking an already banned champion', () => {
    let s = newSeries();
    const ids = gameIds(0);
    for (let i = 0; i < 6; i++) s = applyAction(s, ids[i] as string);
    expect(() => applyAction(s, ids[0] as string, 'Top')).toThrow(/banned/);
  });

  it('throws when banning an already banned champion', () => {
    const s = applyAction(newSeries(), 'Ahri');
    expect(() => applyAction(s, 'Ahri')).toThrow(/already banned/);
  });

  it('throws when picking the same champion twice in a game', () => {
    let s = newSeries();
    const ids = gameIds(0);
    for (let i = 0; i < 6; i++) s = applyAction(s, ids[i] as string);
    s = applyAction(s, 'Zed', 'Top'); // turn 7: blue pick
    expect(() => applyAction(s, 'Zed', 'Mid')).toThrow(/already picked/);
  });

  it('throws when a role slot is already filled', () => {
    let s = newSeries();
    const ids = gameIds(0);
    for (let i = 0; i < 6; i++) s = applyAction(s, ids[i] as string);
    s = applyAction(s, 'Zed', 'Top'); // turn 7: blue pick
    s = applyAction(s, 'Teemo', 'Top'); // turn 8: red pick
    expect(() => applyAction(s, 'Vi', 'Top')).toThrow(/already filled the Top role/); // turn 9: red again
    s = applyAction(s, 'Vi', 'Jungle');
    expect(getPicks(getCurrentGame(s), 'red')).toEqual({ Top: 'Teemo', Jungle: 'Vi' });
  });

  it('requires a role for picks', () => {
    let s = newSeries();
    const ids = gameIds(0);
    for (let i = 0; i < 6; i++) s = applyAction(s, ids[i] as string);
    expect(() => applyAction(s, 'Zed')).toThrow(/role/);
  });

  it('does not change state when an action is rejected', () => {
    const s = applyAction(newSeries(), 'Ahri');
    const before = serializeSeries(s);
    expect(() => applyAction(s, 'Ahri')).toThrow();
    expect(serializeSeries(s)).toBe(before);
  });
});

describe('undo and reset', () => {
  it('undo restores the previous turn and frees the champion', () => {
    let s = newSeries();
    s = applyAction(s, 'Ahri');
    s = applyAction(s, 'Akali');
    const turnBefore = getCurrentTurn(getCurrentGame(s));
    s = applyAction(s, 'Alistar');
    const undone = undoLastAction(s);
    expect(getCurrentTurn(getCurrentGame(undone))).toEqual(turnBefore);
    expect(getAvailableChampions(undone, [{ id: 'Alistar' }])).toHaveLength(1);
    expect(applyAction(undone, 'Alistar')).toEqual(s);
  });

  it('throws when there is nothing to undo', () => {
    expect(() => undoLastAction(newSeries())).toThrow(/Nothing to undo/);
  });

  it('resetCurrentGame clears the current game only', () => {
    let s = playGame(newSeries(), 0, 'A'); // game 2 now current
    s = applyAction(s, 'Zed');
    s = resetCurrentGame(s);
    expect(getCurrentGame(s).actions).toHaveLength(0);
    expect(s.games).toHaveLength(2);
    expect(s.games[0]?.actions).toHaveLength(20);
  });
});

describe('results and game flow', () => {
  it('requires a completed draft before recording a result', () => {
    expect(() => recordGameResult(newSeries(), 'blue')).toThrow(/not complete/);
  });

  it('refuses to record a second result for the same game', () => {
    const s = recordGameResult(fullDraft(newSeries(), gameIds(0)), 'blue');
    expect(() => recordGameResult(s, 'red')).toThrow(/already has a recorded result/);
  });

  it('requires a result before the next game starts', () => {
    const s = fullDraft(newSeries(), gameIds(0));
    expect(() => advanceGame(s)).toThrow(/Record the result/);
    expect(() => startGame(s, 2)).toThrow(/Record the result/);
  });

  it('swaps sides between games by default and honours an explicit blue team', () => {
    const s = playGame(newSeries(), 0, 'A');
    expect(getCurrentGame(s).gameNumber).toBe(2);
    expect(getCurrentGame(s).blueTeam).toBe('B');

    const done = recordGameResult(fullDraft(s, gameIds(1)), 'blue'); // team B wins -> 1-1
    expect(getCurrentGame(advanceGame(done, 'B')).blueTeam).toBe('B');
  });

  it('honours sideForGame for game 1', () => {
    const s = createSeries('Bo3', 'Alpha', 'Beta', { fearless: false, sideForGame: () => 'B' });
    expect(getCurrentGame(s).blueTeam).toBe('B');
  });
});

describe('Fearless carry-over (Bo3)', () => {
  it('makes game 1 picks unavailable in games 2 and 3, but bans do not carry over', () => {
    const g1 = gameIds(0);
    let s = playGame(newSeries('Bo3', true), 0, 'A'); // A wins g1, game 2 starts
    const picked1 = picksOfIds(g1);
    const banned1 = bansOfIds(g1);

    expect([...getFearlessBanned(s)].sort()).toEqual([...picked1].sort());
    for (const id of picked1) {
      expect(() => applyAction(s, id)).toThrow(/Fearless/);
    }
    const available = getAvailableChampions(s, POOL.map((id) => ({ id })));
    for (const id of picked1) expect(available.some((c) => c.id === id)).toBe(false);
    for (const id of banned1) expect(available.some((c) => c.id === id)).toBe(true);

    // Game 2 may re-ban a game 1 ban.
    const g2 = [banned1[0] as string, ...gameIds(1).slice(1)];
    s = fullDraft(s, g2);
    s = recordGameResult(s, 'blue'); // blue in g2 is team B -> 1-1
    s = advanceGame(s);
    expect(getCurrentGame(s).gameNumber).toBe(3);

    const picked2 = picksOfIds(g2);
    expect([...getFearlessBanned(s)].sort()).toEqual([...picked1, ...picked2].sort());
    for (const id of [...picked1, ...picked2]) {
      expect(() => applyAction(s, id)).toThrow(/Fearless/);
    }
    // Bans from games 1 and 2 stay available in game 3.
    expect(() => applyAction(s, banned1[1] as string)).not.toThrow();
  });

  it('also stops Fearless-banned champions from being banned', () => {
    const s = playGame(newSeries('Bo3', true), 0, 'A');
    const pickedId = picksOfIds(gameIds(0))[0] as string;
    expect(() => applyDraftAction(s, { kind: 'ban', side: 'blue', championId: pickedId })).toThrow(/Fearless/);
  });

  it('does not carry anything over when Fearless is off', () => {
    const s = playGame(newSeries('Bo3', false), 0, 'A');
    expect(getFearlessBanned(s)).toEqual([]);
    expect(() => applyAction(s, bansOfIds(gameIds(0))[0] as string)).not.toThrow();
  });

  it('does not count the current game picks as Fearless-banned', () => {
    const s = applyAction(newSeries('Bo3', true), 'Ahri');
    expect(getFearlessBanned(s)).toEqual([]);
  });
});

describe('series winner', () => {
  it('detects the winner at 2 wins in Bo3 and blocks further games', () => {
    let s = playGame(newSeries('Bo3', true), 0, 'A');
    expect(getSeriesWinner(s)).toBeNull();
    s = playGame(s, 1, 'A');
    expect(getSeriesWinner(s)).toBe('A');
    expect(getScore(s)).toEqual({ A: 2, B: 0 });
    expect(() => advanceGame(s)).toThrow(/decided/);
    expect(() => startGame(s, 3)).toThrow(/decided/);
  });

  it('goes to game 3 when a Bo3 is tied 1-1', () => {
    let s = playGame(newSeries('Bo3', true), 0, 'A');
    s = playGame(s, 1, 'B');
    expect(getSeriesWinner(s)).toBeNull();
    expect(getCurrentGame(s).gameNumber).toBe(3);
    s = playGame(s, 2, 'B');
    expect(getSeriesWinner(s)).toBe('B');
  });

  it('needs 3 wins in a Bo5', () => {
    let s = newSeries('Bo5', false);
    s = playGame(s, 0, 'A');
    s = playGame(s, 1, 'A');
    expect(getSeriesWinner(s)).toBeNull();
    s = playGame(s, 2, 'B');
    s = playGame(s, 3, 'A');
    expect(getSeriesWinner(s)).toBe('A');
    expect(getScore(s)).toEqual({ A: 3, B: 1 });
    expect(() => advanceGame(s)).toThrow(/decided/);
  });

  it('ends a Bo1 after a single game', () => {
    const s = playGame(newSeries('Bo1', false), 0, 'B');
    expect(getSeriesWinner(s)).toBe('B');
    expect(() => advanceGame(s)).toThrow();
  });
});

describe('export', () => {
  it('text export contains team names, score and picked champions', () => {
    const s = playGame(newSeries('Bo3', true), 0, 'A');
    const text = exportDraftText(s);
    expect(text).toContain('Alpha');
    expect(text).toContain('Beta');
    expect(text).toContain('Bo3');
    expect(text).toContain('Alpha 1 - 0 Beta');
    for (const id of picksOfIds(gameIds(0))) expect(text).toContain(id);
    for (const role of ROLES) expect(text).toContain(`${role}:`);
  });

  it('text export uses the name resolver when provided', () => {
    const s = applyAction(newSeries(), 'MonkeyKing');
    expect(exportDraftText(s, (id) => (id === 'MonkeyKing' ? 'Wukong' : id))).toContain('Wukong');
  });

  it('JSON export is valid JSON with the series data', () => {
    const s = playGame(newSeries('Bo3', true), 0, 'A');
    const data = JSON.parse(exportDraftJSON(s));
    expect(data.series.format).toBe('Bo3');
    expect(data.series.teams).toEqual({ A: 'Alpha', B: 'Beta' });
    expect(data.series.score).toEqual({ A: 1, B: 0 });
    expect(data.games).toHaveLength(2);
    expect(data.games[0].picks.blue.Top).toBeDefined();
    expect(data.fearlessBannedPool).toHaveLength(10);
  });
});

describe('serialization', () => {
  it('round-trips a mid-draft series exactly', () => {
    let s = playGame(newSeries('Bo3', true), 0, 'A');
    const g2 = gameIds(1);
    for (let i = 0; i < 9; i++) {
      const turn = DRAFT_ORDER[i];
      s = turn?.kind === 'ban' ? applyAction(s, g2[i] as string) : applyAction(s, g2[i] as string, ROLES[i - 6]);
    }
    const text = serializeSeries(s);
    const restored = deserializeSeries(text);
    expect(restored).toEqual(s);
    expect(serializeSeries(restored)).toBe(text);
    // The restored series keeps working.
    expect(() => applyAction(restored, 'SomeNewChampion', 'Mid')).not.toThrow();
  });

  it('rejects invalid or tampered data', () => {
    expect(() => deserializeSeries('not json')).toThrow(/not valid JSON/);
    expect(() => deserializeSeries('{}')).toThrow(/Invalid series data/);

    const s = applyAction(applyAction(newSeries(), 'Ahri'), 'Akali');
    const tampered = JSON.parse(serializeSeries(s));
    tampered.games[0].actions[1].championId = 'Ahri'; // duplicate ban
    expect(() => deserializeSeries(JSON.stringify(tampered))).toThrow(/already banned/);
  });
});
