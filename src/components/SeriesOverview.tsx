import { CHAMPIONS, championName } from '../lib/champions';
import {
  getAvailableChampions,
  getCurrentGame,
  getFearlessBanned,
  getScore,
  getSeriesWinner,
  getSideTeamName,
  isGameComplete,
  TOTAL_TURNS,
} from '../lib/draft';
import type { GameState, SeriesState, Side } from '../lib/draft';

interface SeriesOverviewProps {
  series: SeriesState;
  onRecordResult: (winnerSide: Side) => void;
  onNextGame: () => void;
}

function gameStatus(series: SeriesState, game: GameState): string {
  if (game.winnerSide) {
    return `Winner: ${getSideTeamName(series, game, game.winnerSide)} (${game.winnerSide})`;
  }
  return isGameComplete(game)
    ? 'Draft complete, result pending'
    : `In draft (${game.actions.length}/${TOTAL_TURNS})`;
}

export default function SeriesOverview({ series, onRecordResult, onNextGame }: SeriesOverviewProps) {
  const current = getCurrentGame(series);
  const score = getScore(series);
  const winner = getSeriesWinner(series);
  const pool = getFearlessBanned(series);
  const available = getAvailableChampions(series, CHAMPIONS).length;
  const canRecord = isGameComplete(current) && current.winnerSide === null;
  const canAdvance = current.winnerSide !== null && winner === null;

  return (
    <section className="panel" aria-labelledby="overview-title">
      <h2 id="overview-title">Series overview</h2>
      <p className="score">
        {series.teamNames.A} <strong>{score.A}</strong> - <strong>{score.B}</strong> {series.teamNames.B}
        <span className="muted">
          {' '}
          ({series.format}, Fearless {series.fearless ? 'on' : 'off'})
        </span>
      </p>
      {winner && <p className="winner-banner">Series winner: {series.teamNames[winner]}</p>}

      <ol className="game-list">
        {series.games.map((game) => (
          <li key={game.gameNumber} className={game === current ? 'game-current' : ''}>
            <strong>Game {game.gameNumber}</strong>: {getSideTeamName(series, game, 'blue')} (blue) vs{' '}
            {getSideTeamName(series, game, 'red')} (red)
            <br />
            <span className="muted">{gameStatus(series, game)}</span>
          </li>
        ))}
      </ol>

      <div className="btn-row">
        <button type="button" className="btn" disabled={!canRecord} onClick={() => onRecordResult('blue')}>
          Blue side won
        </button>
        <button type="button" className="btn" disabled={!canRecord} onClick={() => onRecordResult('red')}>
          Red side won
        </button>
        <button type="button" className="btn btn-primary" disabled={!canAdvance} onClick={onNextGame}>
          Start next game
        </button>
      </div>

      <h3>Fearless-banned pool ({series.fearless ? pool.length : 'off'})</h3>
      {series.fearless ? (
        pool.length > 0 ? (
          <p className="pool">{pool.map(championName).join(', ')}</p>
        ) : (
          <p className="muted">Empty until a game with picks has been recorded and the next game starts.</p>
        )
      ) : (
        <p className="muted">Fearless Draft is off for this series.</p>
      )}

      <p>
        Champions still available: <strong>{available}</strong> of {CHAMPIONS.length}
      </p>
    </section>
  );
}
