import { useState } from 'react';
import { CHAMPIONS, championName } from '../lib/champions';
import type { NotePriority, Notes } from '../lib/appState';
import type { SeriesState, TeamId } from '../lib/draft';

interface OpponentNotesProps {
  series: SeriesState;
  notes: Notes;
  onChange: (team: TeamId, championId: string, text: string, priority: NotePriority) => void;
}

const PRIORITY_OPTIONS: { value: NotePriority; label: string }[] = [
  { value: 'high', label: 'High' },
  { value: 'medium', label: 'Medium' },
  { value: 'low', label: 'Low' },
  { value: 'none', label: 'None' },
];

const PRIORITY_LABEL: Record<NotePriority, string> = {
  high: 'High',
  medium: 'Medium',
  low: 'Low',
  none: 'None',
};

export default function OpponentNotes({ series, notes, onChange }: OpponentNotesProps) {
  const [team, setTeam] = useState<TeamId>('A');
  const [championId, setChampionId] = useState('');
  // Priority chosen before any note text exists; once a note is saved its own priority is used.
  const [draftPriority, setDraftPriority] = useState<NotePriority>('none');
  const [search, setSearch] = useState('');

  const teamNotes = notes[team];
  const current = championId === '' ? undefined : teamNotes[championId];
  const priority = current?.priority ?? draftPriority;

  const needle = search.trim().toLowerCase();
  const allSaved = Object.entries(teamNotes).sort(([a], [b]) => championName(a).localeCompare(championName(b)));
  const saved = allSaved.filter(
    ([id, note]) =>
      needle === '' || championName(id).toLowerCase().includes(needle) || note.text.toLowerCase().includes(needle),
  );

  return (
    <section className="panel" aria-labelledby="notes-title">
      <h2 id="notes-title">Opponent notes</h2>
      <div className="field-row">
        <label className="field">
          <span>Team</span>
          <select value={team} onChange={(e) => setTeam(e.target.value as TeamId)}>
            <option value="A">{series.teamNames.A}</option>
            <option value="B">{series.teamNames.B}</option>
          </select>
        </label>
        <label className="field">
          <span>Champion</span>
          <select
            value={championId}
            onChange={(e) => {
              setChampionId(e.target.value);
              setDraftPriority('none');
            }}
          >
            <option value="">Select a champion</option>
            {CHAMPIONS.map((champion) => (
              <option key={champion.id} value={champion.id}>
                {champion.name}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Priority</span>
          <select
            value={priority}
            disabled={championId === ''}
            onChange={(e) => {
              const next = e.target.value as NotePriority;
              setDraftPriority(next);
              if (current) onChange(team, championId, current.text, next);
            }}
          >
            {PRIORITY_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      <label className="field">
        <span>Note</span>
        <textarea
          rows={4}
          disabled={championId === ''}
          placeholder={championId === '' ? 'Select a champion first' : 'Write a note about this team and champion'}
          value={championId === '' ? '' : (current?.text ?? '')}
          onChange={(e) => onChange(team, championId, e.target.value, priority)}
        />
      </label>

      <h3>
        Saved notes for {series.teamNames[team]} ({allSaved.length})
      </h3>
      <input
        type="search"
        placeholder="Search saved notes"
        aria-label="Search saved notes"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />
      {allSaved.length === 0 ? (
        <p className="muted">No notes yet.</p>
      ) : saved.length === 0 ? (
        <p className="muted">No saved notes match your search.</p>
      ) : (
        <ul className="note-list">
          {saved.map(([id, note]) => (
            <li key={id}>
              <button type="button" className="link-button" onClick={() => setChampionId(id)}>
                {championName(id)}
              </button>{' '}
              <span className="muted">[{PRIORITY_LABEL[note.priority]}]</span>: {note.text}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
