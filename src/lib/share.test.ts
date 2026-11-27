import { describe, expect, it } from 'vitest';
import {
  DRAFT_ORDER,
  ROLES,
  advanceGame,
  applyAction,
  createSeries,
  recordGameResult,
} from './draft';
import type { SeriesState } from './draft';
import { base64UrlDecode, base64UrlEncode, buildShareUrl, parseShareParam } from './share';

const BASE = 'https://example.github.io/fearless-draft/';

const IDS = [
  'Aatrox', 'Ahri', 'Akali', 'Alistar', 'Amumu', 'Anivia', 'Annie', 'Ashe', 'Brand', 'Braum',
  'Caitlyn', 'Darius', 'Diana', 'Draven', 'Ezreal', 'Fiora', 'Garen', 'Jinx', 'Leona', 'Lux',
  'Malphite', 'Nami', 'Orianna', 'Pyke', 'Quinn', 'Rakan', 'Sett', 'Thresh', 'Vi', 'Zed',
  'Xayah', 'Yone', 'Zoe', 'Karma', 'Lulu', 'Nunu', 'Olaf', 'Rell', 'Senna', 'Teemo',
];

/** Plays all 20 turns of the current game using 20 ids starting at `offset`. */
function fullDraft(series: SeriesState, offset: number): SeriesState {
  let s = series;
  const roleIndex = { blue: 0, red: 0 };
  DRAFT_ORDER.forEach((turn, i) => {
    const id = IDS[offset + i] as string;
    s = turn.kind === 'ban' ? applyAction(s, id) : applyAction(s, id, ROLES[roleIndex[turn.side]++]);
  });
  return s;
}

function shareParamOf(url: string): string {
  const value = new URL(url).searchParams.get('s');
  if (value === null) throw new Error('missing s param');
  return value;
}

describe('base64url helpers', () => {
  it('round-trips ASCII and non-ASCII text', () => {
    for (const text of ['', 'a', 'ab', 'abc', '{"x":1}', '日本語チーム', 'Ünïcödé ⚡ 😀']) {
      expect(base64UrlDecode(base64UrlEncode(text))).toBe(text);
    }
  });

  it('uses the URL-safe alphabet without padding', () => {
    const encoded = base64UrlEncode('???>>>~~~ÿþ'.repeat(10));
    expect(encoded).toMatch(/^[A-Za-z0-9_-]+$/);
  });

  it('rejects invalid base64url input', () => {
    expect(() => base64UrlDecode('abc$')).toThrow(/base64url/);
    expect(() => base64UrlDecode('a+b/')).toThrow(/base64url/);
    expect(() => base64UrlDecode('abcde')).toThrow(/base64url/);
  });
});

describe('share links', () => {
  it('round-trips a Bo3 Fearless series with several actions', () => {
    let series = createSeries('Bo3', 'Blue Team', 'Red Team', { fearless: true });
    series = applyAction(series, 'Aatrox');
    series = applyAction(series, 'Ahri');
    series = applyAction(series, 'Akali');
    const url = buildShareUrl(series, BASE);
    expect(url.startsWith(BASE + '?s=')).toBe(true);
    expect(parseShareParam(shareParamOf(url))).toEqual(series);
  });

  it('replaces any existing query string or hash on the base URL', () => {
    const series = createSeries('Bo3', 'A', 'B', { fearless: false });
    const url = buildShareUrl(series, `${BASE}?s=old&x=1#frag`);
    expect(new URL(url).searchParams.getAll('s')).toHaveLength(1);
    expect(new URL(url).searchParams.get('x')).toBeNull();
    expect(new URL(url).hash).toBe('');
    expect(parseShareParam(shareParamOf(url))).toEqual(series);
  });

  it('keeps non-ASCII team names', () => {
    const series = createSeries('Bo3', '日本チーム ⚡', 'Ünïcödé Ñ', { fearless: true });
    const decoded = parseShareParam(shareParamOf(buildShareUrl(series, BASE)));
    expect(decoded.teamNames).toEqual({ A: '日本チーム ⚡', B: 'Ünïcödé Ñ' });
    expect(decoded).toEqual(series);
  });

  it('round-trips a recorded result and a second game', () => {
    let series = createSeries('Bo3', 'Alpha', 'Beta', { fearless: true });
    series = fullDraft(series, 0);
    series = recordGameResult(series, 'blue');
    series = advanceGame(series);
    series = applyAction(series, 'Zed');
    series = applyAction(series, 'Xayah');
    expect(series.games).toHaveLength(2);
    const decoded = parseShareParam(shareParamOf(buildShareUrl(series, BASE)));
    expect(decoded).toEqual(series);
    expect(decoded.games[0]?.winnerSide).toBe('blue');
  });

  it('rejects a tampered parameter (changed character)', () => {
    const series = createSeries('Bo3', 'Alpha', 'Beta', { fearless: true });
    const param = shareParamOf(buildShareUrl(series, BASE));
    // The first character encodes the opening "{" of the JSON; changing it breaks the JSON.
    const flipped = (param[0] === 'e' ? 'f' : 'e') + param.slice(1);
    expect(() => parseShareParam(flipped)).toThrow();
  });

  it('rejects a truncated parameter', () => {
    let series = createSeries('Bo3', 'Alpha', 'Beta', { fearless: true });
    series = applyAction(series, 'Aatrox');
    const param = shareParamOf(buildShareUrl(series, BASE));
    expect(() => parseShareParam(param.slice(0, Math.floor(param.length / 2)))).toThrow();
  });

  it('rejects data that is well-formed but breaks the draft rules', () => {
    const series = createSeries('Bo3', 'Alpha', 'Beta', { fearless: false });
    const forged = JSON.parse(JSON.stringify(series)) as SeriesState;
    forged.games[0]?.actions.push(
      { kind: 'ban', side: 'blue', championId: 'Ahri' },
      { kind: 'ban', side: 'red', championId: 'Ahri' },
    );
    expect(() => parseShareParam(base64UrlEncode(JSON.stringify(forged)))).toThrow(/already/);
  });

  it('rejects invalid base64 and empty input', () => {
    expect(() => parseShareParam('!!!not base64!!!')).toThrow();
    expect(() => parseShareParam('')).toThrow();
    expect(() => parseShareParam(base64UrlEncode('not json'))).toThrow();
  });
});
