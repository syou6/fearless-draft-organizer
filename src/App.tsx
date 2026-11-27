import { useEffect, useReducer, useRef } from 'react';
import ChampionPicker from './components/ChampionPicker';
import ChampionPool from './components/ChampionPool';
import DraftBoard from './components/DraftBoard';
import DraftTimer from './components/DraftTimer';
import ExportPanel from './components/ExportPanel';
import OpponentNotes from './components/OpponentNotes';
import SeriesOverview from './components/SeriesOverview';
import SeriesSetup from './components/SeriesSetup';
import { appReducer, loadInitialState, saveState } from './lib/appState';
import { CHAMPIONS, DATA_VERSION } from './lib/champions';
import { getCurrentGame, getCurrentTurn, getTeamOnSide, otherTeam } from './lib/draft';

export default function App() {
  const initialStateRef = useRef<ReturnType<typeof appReducer> | null>(null);
  const [state, dispatch] = useReducer(appReducer, undefined, () => {
    const { state: initial, shareWarning, fromShare } = loadInitialState();
    const result = shareWarning ? { ...initial, error: shareWarning } : initial;
    initialStateRef.current = fromShare && initialStateRef.current === null ? result : initialStateRef.current;
    return result;
  });
  const { series, notes, pools, error } = state;

  useEffect(() => {
    // A series loaded from a share link must not overwrite the visitor's saved series on load.
    // Reference equality survives StrictMode's double-invoked effects; any dispatch yields a new object.
    if (state === initialStateRef.current) return;
    saveState(state);
  }, [state]);

  const startNewSeries = () => {
    if (window.confirm('Discard the current series and start a new one?')) {
      dispatch({ type: 'newSeries' });
    }
  };

  const game = series ? getCurrentGame(series) : null;
  const timerKey = series && game ? `${game.gameNumber}:${game.actions.length}` : 'none';
  const turn = game && game.winnerSide === null ? getCurrentTurn(game) : null;
  const actingTeam = game && turn ? getTeamOnSide(game, turn.side) : 'A';

  return (
    <div className="app">
      <header className="app-header">
        <h1>Fearless Draft Organizer</h1>
        {series && (
          <button type="button" className="btn" onClick={startNewSeries}>
            New Series
          </button>
        )}
      </header>

      <main>
        {error && (
          <div className="error" role="alert">
            <span>{error}</span>
            <button type="button" className="link-button" onClick={() => dispatch({ type: 'dismissError' })}>
              Dismiss
            </button>
          </div>
        )}

        {!series || !game ? (
          <SeriesSetup onStart={(next) => dispatch({ type: 'startSeries', series: next })} />
        ) : (
          <div className="layout">
            <div className="column-main">
              <DraftBoard series={series} />
              <div className="btn-row">
                <button
                  type="button"
                  className="btn"
                  disabled={game.actions.length === 0 || game.winnerSide !== null}
                  onClick={() => dispatch({ type: 'undo' })}
                >
                  Undo last action
                </button>
                <button type="button" className="btn" onClick={() => dispatch({ type: 'resetGame' })}>
                  Reset current game
                </button>
              </div>
              <ChampionPicker
                series={series}
                champions={CHAMPIONS}
                onSelect={(championId, role) => dispatch({ type: 'select', championId, role })}
                pool={pools[actingTeam]}
                opponentNotes={notes[otherTeam(actingTeam)]}
              />
            </div>
            <aside className="column-side">
              <SeriesOverview
                series={series}
                onRecordResult={(winnerSide) => dispatch({ type: 'recordResult', winnerSide })}
                onNextGame={() => dispatch({ type: 'nextGame' })}
              />
              <DraftTimer resetKey={timerKey} phase={turn ? turn.kind : null} />
              <OpponentNotes
                series={series}
                notes={notes}
                onChange={(team, championId, text, priority) =>
                  dispatch({ type: 'setNote', team, championId, text, priority })
                }
              />
              <ChampionPool
                series={series}
                pools={pools}
                onSetTag={(team, championId, tag) => dispatch({ type: 'setPoolTag', team, championId, tag })}
                onClearTag={(team, championId) => dispatch({ type: 'clearPoolTag', team, championId })}
              />
              <ExportPanel series={series} />
            </aside>
          </div>
        )}
      </main>

      <footer className="app-footer">
        Champion data: Riot Data Dragon {DATA_VERSION} (names and class tags only). Not endorsed by Riot Games.
      </footer>
    </div>
  );
}
