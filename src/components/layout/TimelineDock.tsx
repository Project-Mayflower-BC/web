import { useEffect, useMemo } from 'react';
import type { ReplayTurn } from '../../types/replay';
import { stepStop, turnStops } from '../../adapters/turnStops';

interface TimelineDockProps {
  turns: ReplayTurn[];
  currentTurn: number;
  /** The player the review is for: the "my turn" buttons step through their turns. */
  focusSeat?: number | null;
  isPlaying: boolean;
  onTurnChange: (move: number) => void;
  onTogglePlay: () => void;
}

const BTN =
  'px-3 py-1 text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-300 disabled:opacity-40 disabled:hover:bg-slate-800 rounded transition whitespace-nowrap';

/** Step turn by turn or through your own turns, autoplay, and scrub. The graph above handles big jumps. */
export function TimelineDock({ turns, currentTurn, focusSeat, isPlaying, onTurnChange, onTogglePlay }: TimelineDockProps) {
  const stops = useMemo(() => turnStops(turns), [turns]);
  const mine = useMemo(() => (focusSeat == null ? [] : stops.filter((s) => s.seat === focusSeat)), [stops, focusSeat]);

  const prevTurn = stepStop(stops, currentTurn, -1);
  const nextTurn = stepStop(stops, currentTurn, 1);
  const prevMine = stepStop(mine, currentTurn, -1);
  const nextMine = stepStop(mine, currentTurn, 1);
  const hasMine = mine.length > 0;

  // ← → by turn, Shift+← → by your turns, Space to play.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)) return;
      const go = (move: number | null) => {
        e.preventDefault();
        if (move !== null) onTurnChange(move);
      };
      if (e.key === 'ArrowLeft') go(e.shiftKey && hasMine ? prevMine : prevTurn);
      else if (e.key === 'ArrowRight') go(e.shiftKey && hasMine ? nextMine : nextTurn);
      else if (e.code === 'Space') {
        e.preventDefault();
        onTogglePlay();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [prevTurn, nextTurn, prevMine, nextMine, hasMine, onTurnChange, onTogglePlay]);

  const turnNumber = turns[currentTurn]?.turnIndex ?? 0;

  return (
    <div className="w-full bg-slate-900/90 border border-slate-800 rounded-xl px-4 py-3 flex flex-col lg:flex-row items-center gap-3 lg:gap-5">
      <div className="flex items-center gap-1.5">
        {hasMine && (
          <button onClick={() => prevMine !== null && onTurnChange(prevMine)} disabled={prevMine === null} className={BTN} title="Your previous turn (Shift + ←)">
            ◀◀ My turn
          </button>
        )}
        <button onClick={() => prevTurn !== null && onTurnChange(prevTurn)} disabled={prevTurn === null} className={BTN} title="Previous turn (←)">
          ◀ Turn
        </button>
        <button
          onClick={onTogglePlay}
          className={`px-4 py-1 text-xs font-bold rounded transition text-white ${isPlaying ? 'bg-amber-600 hover:bg-amber-500' : 'bg-cyan-600 hover:bg-cyan-500'}`}
          title="Play / pause (Space)"
        >
          {isPlaying ? 'Pause' : 'Autoplay'}
        </button>
        <button onClick={() => nextTurn !== null && onTurnChange(nextTurn)} disabled={nextTurn === null} className={BTN} title="Next turn (→)">
          Turn ▶
        </button>
        {hasMine && (
          <button onClick={() => nextMine !== null && onTurnChange(nextMine)} disabled={nextMine === null} className={BTN} title="Your next turn (Shift + →)">
            My turn ▶▶
          </button>
        )}
      </div>

      <div className="flex-1 flex items-center gap-3 w-full">
        <span className="text-xs text-slate-400 whitespace-nowrap tabular-nums">
          {turnNumber > 0 ? (
            <>
              Turn <strong className="text-cyan-400">{turnNumber}</strong>
            </>
          ) : (
            <strong className="text-cyan-400">Setup</strong>
          )}
        </span>
        <input
          type="range"
          min={0}
          max={turns.length - 1}
          value={currentTurn}
          onChange={(e) => onTurnChange(Number(e.target.value))}
          aria-label="Position in the game"
          className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-cyan-500"
        />
      </div>
    </div>
  );
}
