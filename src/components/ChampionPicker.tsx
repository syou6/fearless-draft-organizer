import { useMemo, useState } from 'react';
import { CLASS_TAGS } from '../lib/champions';
import type { Champion } from '../lib/champions';
import {
  getChampionStatus,
  getCurrentGame,
  getCurrentTurn,
  getSideTeamName,
  getVacantRoles,
} from '../lib/draft';
import type { ChampionStatus, Role, SeriesState } from '../lib/draft';
import { POOL_TAG_LABELS } from '../lib/pools';
import type { PoolTag } from '../lib/pools';
import type { Note } from '../lib/appState';

interface ChampionPickerProps {
  series: SeriesState;
  champions: readonly Champion[];
  onSelect: (championId: string, role?: Role) => void;
  /** Pool tags of the acting team (champion id -> tag). */
  pool: Record<string, PoolTag>;
  /** Saved notes on champions held for the acting team's opponent (champion id -> note). */
  opponentNotes: Record<string, Note>;
}

const STATUS_REASON: Record<ChampionStatus, string> = {
  available: 'Available',
  banned: 'Banned in this game',
  picked: 'Already picked in this game',
  fearless: 'Fearless-banned: picked in an earlier game',
};

const STATUS_LABEL: Record<ChampionStatus, string> = {
  available: '',
  banned: 'Banned',
  picked: 'Picked',
  fearless: 'Fearless',
};

export default function ChampionPicker({ series, champions, onSelect, pool, opponentNotes }: ChampionPickerProps) {
  const [query, setQuery] = useState('');
  const [tag, setTag] = useState<string | null>(null);
  const [chosenRole, setChosenRole] = useState<Role | null>(null);

  const game = getCurrentGame(series);
  const turn = game.winnerSide === null ? getCurrentTurn(game) : null;
  const vacantRoles = turn?.kind === 'pick' ? getVacantRoles(game, turn.side) : [];
  const role: Role | undefined =
    chosenRole !== null && vacantRoles.includes(chosenRole) ? chosenRole : vacantRoles[0];

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return champions.filter(
      (champion) =>
        (tag === null || champion.tags.includes(tag)) &&
        (needle === '' || champion.name.toLowerCase().includes(needle) || champion.id.toLowerCase().includes(needle)),
    );
  }, [champions, query, tag]);

  const heading = turn
    ? `${getSideTeamName(series, game, turn.side)} (${turn.side}): ${turn.kind === 'ban' ? 'ban a champion' : 'pick a champion'}`
    : 'No action available';

  return (
    <section className="panel" aria-labelledby="picker-title">
      <h2 id="picker-title">Champion picker</h2>
      <p className="muted">{heading}</p>

      {turn?.kind === 'pick' && (
        <div className="chip-row" role="group" aria-label="Role for this pick">
          <span className="muted">Role:</span>
          {vacantRoles.map((option) => (
            <button
              key={option}
              type="button"
              className={`chip ${role === option ? 'chip-active' : ''}`}
              aria-pressed={role === option}
              onClick={() => setChosenRole(option)}
            >
              {option}
            </button>
          ))}
        </div>
      )}

      <div className="picker-controls">
        <input
          type="search"
          placeholder="Search champions"
          aria-label="Search champions"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <div className="chip-row" role="group" aria-label="Filter by class">
          <button
            type="button"
            className={`chip ${tag === null ? 'chip-active' : ''}`}
            aria-pressed={tag === null}
            onClick={() => setTag(null)}
          >
            All
          </button>
          {CLASS_TAGS.map((option) => (
            <button
              key={option}
              type="button"
              className={`chip ${tag === option ? 'chip-active' : ''}`}
              aria-pressed={tag === option}
              onClick={() => setTag(tag === option ? null : option)}
            >
              {option}
            </button>
          ))}
        </div>
      </div>

      <p className="muted">
        Showing {visible.length} of {champions.length} champions
      </p>
      <div className="champion-grid">
        {visible.map((champion) => {
          const status = getChampionStatus(series, champion.id);
          const disabled = turn === null || status !== 'available';
          return (
            <button
              key={champion.id}
              type="button"
              className={`champion champion-${status}`}
              disabled={disabled}
              title={STATUS_REASON[status]}
              onClick={() => onSelect(champion.id, turn?.kind === 'pick' ? role : undefined)}
            >
              <span className="champion-name">{champion.name}</span>
              {status !== 'available' && <span className="champion-status">{STATUS_LABEL[status]}</span>}
              {pool[champion.id] && (
                <span className={`champion-badge pool-${pool[champion.id]}`}>{POOL_TAG_LABELS[pool[champion.id]]}</span>
              )}
              {opponentNotes[champion.id] && <span className="champion-badge champion-note">Note</span>}
            </button>
          );
        })}
      </div>
    </section>
  );
}
