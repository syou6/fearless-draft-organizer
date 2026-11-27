import { useState } from 'react';
import { SERIES_FORMATS, createSeries } from '../lib/draft';
import type { SeriesFormat, SeriesState, TeamId } from '../lib/draft';

interface SeriesSetupProps {
  onStart: (series: SeriesState) => void;
}

export default function SeriesSetup({ onStart }: SeriesSetupProps) {
  const [format, setFormat] = useState<SeriesFormat>('Bo3');
  const [teamA, setTeamA] = useState('Team A');
  const [teamB, setTeamB] = useState('Team B');
  const [fearless, setFearless] = useState(true);
  const [blueTeam, setBlueTeam] = useState<TeamId>('A');

  const start = () => {
    onStart(createSeries(format, teamA, teamB, { fearless, sideForGame: () => blueTeam }));
  };

  return (
    <section className="panel setup" aria-labelledby="setup-title">
      <h2 id="setup-title">New series</h2>

      <fieldset>
        <legend>Series format</legend>
        <div className="chip-row">
          {SERIES_FORMATS.map((option) => (
            <button
              key={option}
              type="button"
              className={`chip ${format === option ? 'chip-active' : ''}`}
              aria-pressed={format === option}
              onClick={() => setFormat(option)}
            >
              {option}
            </button>
          ))}
        </div>
      </fieldset>

      <div className="field-row">
        <label className="field">
          <span>Team A name</span>
          <input value={teamA} maxLength={40} onChange={(e) => setTeamA(e.target.value)} />
        </label>
        <label className="field">
          <span>Team B name</span>
          <input value={teamB} maxLength={40} onChange={(e) => setTeamB(e.target.value)} />
        </label>
      </div>

      <label className="field field-inline">
        <input type="checkbox" checked={fearless} onChange={(e) => setFearless(e.target.checked)} />
        <span>Fearless Draft (champions picked in earlier games are unavailable later)</span>
      </label>

      <label className="field">
        <span>Blue side in game 1</span>
        <select value={blueTeam} onChange={(e) => setBlueTeam(e.target.value as TeamId)}>
          <option value="A">{teamA.trim() || 'Team A'}</option>
          <option value="B">{teamB.trim() || 'Team B'}</option>
        </select>
      </label>

      <button type="button" className="btn btn-primary" onClick={start}>
        Start series
      </button>
    </section>
  );
}
