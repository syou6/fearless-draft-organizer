import { championName } from '../lib/champions';
import {
  ROLES,
  SIDES,
  TOTAL_TURNS,
  getBans,
  getCurrentGame,
  getCurrentTurn,
  getPicks,
  getSideTeamName,
} from '../lib/draft';
import type { SeriesState, Side } from '../lib/draft';

interface DraftBoardProps {
  series: SeriesState;
}

const BAN_SLOTS = 5;

export default function DraftBoard({ series }: DraftBoardProps) {
  const game = getCurrentGame(series);
  const turn = getCurrentTurn(game);

  const banner = turn
    ? `Turn ${turn.turnNumber} of ${TOTAL_TURNS} - ${turn.phase}: ${getSideTeamName(series, game, turn.side)} (${turn.side}) to ${turn.kind}`
    : game.winnerSide
      ? `Draft complete. Winner: ${getSideTeamName(series, game, game.winnerSide)} (${game.winnerSide} side)`
      : 'Draft complete. Record the game result in the series overview.';

  return (
    <section className="panel" aria-labelledby="board-title">
      <h2 id="board-title">Game {game.gameNumber} draft</h2>
      <p className={`turn-banner ${turn ? 'turn-banner-active' : 'turn-banner-done'}`} role="status">
        {banner}
      </p>
      <div className="board">
        {SIDES.map((side) => (
          <TeamColumn key={side} series={series} side={side} />
        ))}
      </div>
    </section>
  );
}

function TeamColumn({ series, side }: { series: SeriesState; side: Side }) {
  const game = getCurrentGame(series);
  const turn = getCurrentTurn(game);
  const bans = getBans(game, side);
  const picks = getPicks(game, side);
  const isActiveSide = turn?.side === side;

  return (
    <div className={`team-column team-${side} ${isActiveSide ? 'team-active' : ''}`}>
      <h3>
        {getSideTeamName(series, game, side)} <span className="side-tag">{side} side</span>
      </h3>

      <h4>Bans</h4>
      <ul className="slots slots-bans">
        {Array.from({ length: BAN_SLOTS }, (_, index) => {
          const id = bans[index];
          const isCurrent = isActiveSide && turn?.kind === 'ban' && index === bans.length;
          return (
            <li key={index} className={`slot ${id ? 'slot-filled' : ''} ${isCurrent ? 'slot-current' : ''}`}>
              {id ? championName(id) : isCurrent ? 'Banning...' : '-'}
            </li>
          );
        })}
      </ul>

      <h4>Picks</h4>
      <ul className="slots">
        {ROLES.map((role) => {
          const id = picks[role];
          const isCurrent = isActiveSide && turn?.kind === 'pick' && id === undefined;
          return (
            <li key={role} className={`slot ${id ? 'slot-filled' : ''} ${isCurrent ? 'slot-current' : ''}`}>
              <span className="slot-role">{role}</span>
              <span className="slot-champion">{id ? championName(id) : isCurrent ? 'Picking...' : '-'}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
