import { useEffect, useState } from 'react';

interface DraftTimerProps {
  /** Changes whenever the timer should reset (for example on every new turn). */
  resetKey: string;
  /** Kind of the current turn; null when there is no current turn (pick duration is shown). */
  phase: 'ban' | 'pick' | null;
}

const DEFAULT_SECONDS = 30;
const MIN_SECONDS = 5;
const MAX_SECONDS = 600;
const WARNING_SECONDS = 10;

/** mm:ss from 60 seconds up (for example 1:30), plain seconds below. */
export function formatTime(seconds: number): string {
  if (seconds < 60) return `${seconds}s`;
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  return `${minutes}:${String(rest).padStart(2, '0')}`;
}

function clampSeconds(value: number): number {
  return Math.min(MAX_SECONDS, Math.max(MIN_SECONDS, Math.round(value)));
}

export default function DraftTimer({ resetKey, phase }: DraftTimerProps) {
  const [banSeconds, setBanSeconds] = useState(DEFAULT_SECONDS);
  const [pickSeconds, setPickSeconds] = useState(DEFAULT_SECONDS);
  const configured = phase === 'ban' ? banSeconds : pickSeconds;
  const [remaining, setRemaining] = useState(configured);
  const [running, setRunning] = useState(false);

  // Reset when the turn changes or the duration for the current phase changes.
  useEffect(() => {
    setRunning(false);
    setRemaining(configured);
  }, [resetKey, configured]);

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => setRemaining((value) => Math.max(0, value - 1)), 1000);
    return () => window.clearInterval(id);
  }, [running]);

  useEffect(() => {
    if (running && remaining === 0) setRunning(false);
  }, [running, remaining]);

  const warning = remaining < WARNING_SECONDS;
  const expired = remaining === 0;
  const fraction = configured > 0 ? Math.min(1, remaining / configured) : 0;

  const durationInput = (label: string, value: number, onChange: (next: number) => void) => (
    <label className="field">
      <span>{label}</span>
      <input
        type="number"
        min={MIN_SECONDS}
        max={MAX_SECONDS}
        value={value}
        onChange={(e) => {
          const next = Number(e.target.value);
          if (Number.isFinite(next)) onChange(clampSeconds(next));
        }}
      />
    </label>
  );

  return (
    <section className="panel" aria-labelledby="timer-title">
      <h2 id="timer-title">Draft timer</h2>
      <p className="muted">
        {phase === null ? 'No current turn (showing the pick duration)' : phase === 'ban' ? 'Ban phase' : 'Pick phase'}
      </p>
      <p className={`timer ${warning ? 'timer-warning' : ''}`} role="timer" aria-live="off">
        {formatTime(remaining)}
      </p>
      <div
        className="timer-bar"
        role="progressbar"
        aria-label="Time remaining"
        aria-valuemin={0}
        aria-valuemax={configured}
        aria-valuenow={remaining}
      >
        <div
          className={`timer-bar-fill ${warning ? 'timer-bar-warning' : ''}`}
          style={{ width: `${Math.round(fraction * 100)}%` }}
        />
      </div>
      {expired && <p className="timer-warning">Time is up for this action.</p>}
      {!expired && warning && <p className="timer-warning">Less than {WARNING_SECONDS} seconds left.</p>}

      <div className="btn-row">
        <button type="button" className="btn btn-primary" disabled={running || expired} onClick={() => setRunning(true)}>
          Start
        </button>
        <button type="button" className="btn" disabled={!running} onClick={() => setRunning(false)}>
          Pause
        </button>
        <button
          type="button"
          className="btn"
          onClick={() => {
            setRunning(false);
            setRemaining(configured);
          }}
        >
          Reset
        </button>
      </div>

      <div className="field-row">
        {durationInput('Ban phase (seconds)', banSeconds, setBanSeconds)}
        {durationInput('Pick phase (seconds)', pickSeconds, setPickSeconds)}
      </div>
      <p className="muted">
        The timer resets on every new turn. When it expires it only warns; this version never forces or
        auto-advances an action.
      </p>
    </section>
  );
}
