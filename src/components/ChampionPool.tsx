import { useMemo, useState } from 'react';
import { CHAMPIONS, CLASS_TAGS, championName } from '../lib/champions';
import type { SeriesState, TeamId } from '../lib/draft';
import { POOL_TAGS, POOL_TAG_LABELS, getPoolTag, poolCounts, poolList } from '../lib/pools';
import type { PoolTag, Pools } from '../lib/pools';

interface ChampionPoolProps {
  series: SeriesState;
  pools: Pools;
  onSetTag: (team: TeamId, championId: string, tag: PoolTag) => void;
  onClearTag: (team: TeamId, championId: string) => void;
}

const EMPTY_HINTS: Record<PoolTag, string> = {
  comfort: 'No comfort champions yet. Tag the champions this team plays best.',
  mustBan: 'No must-ban champions yet. Tag the champions you expect to ban.',
  avoid: 'No avoid champions yet. Tag the champions this team should not play.',
};

export default function ChampionPool({ series, pools, onSetTag, onClearTag }: ChampionPoolProps) {
  const [team, setTeam] = useState<TeamId>('A');
  const [query, setQuery] = useState('');
  const [classTag, setClassTag] = useState<string | null>(null);
  const [championId, setChampionId] = useState('');
  const [tag, setTag] = useState<PoolTag>('comfort');

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return CHAMPIONS.filter(
      (champion) =>
        (classTag === null || champion.tags.includes(classTag)) &&
        (needle === '' || champion.name.toLowerCase().includes(needle) || champion.id.toLowerCase().includes(needle)),
    );
  }, [query, classTag]);

  const counts = poolCounts(pools, team);
  const currentTag = championId === '' ? null : getPoolTag(pools, team, championId);

  return (
    <section className="panel" aria-labelledby="pool-title">
      <h2 id="pool-title">Champion pool</h2>

      <label className="field">
        <span>Team</span>
        <select value={team} onChange={(e) => setTeam(e.target.value as TeamId)}>
          <option value="A">{series.teamNames.A}</option>
          <option value="B">{series.teamNames.B}</option>
        </select>
      </label>

      <input
        type="search"
        placeholder="Search champions"
        aria-label="Search champions for the pool"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      <div className="chip-row" role="group" aria-label="Filter pool candidates by class">
        <button
          type="button"
          className={`chip ${classTag === null ? 'chip-active' : ''}`}
          aria-pressed={classTag === null}
          onClick={() => setClassTag(null)}
        >
          All
        </button>
        {CLASS_TAGS.map((option) => (
          <button
            key={option}
            type="button"
            className={`chip ${classTag === option ? 'chip-active' : ''}`}
            aria-pressed={classTag === option}
            onClick={() => setClassTag(classTag === option ? null : option)}
          >
            {option}
          </button>
        ))}
      </div>

      <div className="field-row">
        <label className="field">
          <span>Champion ({visible.length} shown)</span>
          <select value={championId} onChange={(e) => setChampionId(e.target.value)}>
            <option value="">Select a champion</option>
            {visible.map((champion) => (
              <option key={champion.id} value={champion.id}>
                {champion.name}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Tag</span>
          <select value={tag} onChange={(e) => setTag(e.target.value as PoolTag)}>
            {POOL_TAGS.map((option) => (
              <option key={option} value={option}>
                {POOL_TAG_LABELS[option]}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="btn-row">
        <button
          type="button"
          className="btn btn-primary"
          disabled={championId === ''}
          onClick={() => onSetTag(team, championId, tag)}
        >
          {currentTag === null ? 'Add to pool' : `Change from ${POOL_TAG_LABELS[currentTag]}`}
        </button>
      </div>

      {POOL_TAGS.map((option) => {
        const ids = poolList(pools, team, option);
        return (
          <div key={option}>
            <h3>
              {POOL_TAG_LABELS[option]} ({counts[option]})
            </h3>
            {ids.length === 0 ? (
              <p className="muted">{EMPTY_HINTS[option]}</p>
            ) : (
              <ul className="note-list">
                {ids.map((id) => (
                  <li key={id}>
                    {championName(id)}{' '}
                    <button
                      type="button"
                      className="link-button"
                      aria-label={`Remove ${championName(id)} from ${POOL_TAG_LABELS[option]}`}
                      onClick={() => onClearTag(team, id)}
                    >
                      Remove
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        );
      })}
    </section>
  );
}
