import { useEffect, useRef, useState } from 'react';
import type { PlayerSummary } from '../../types/replay';
import { PLAYER_EDGE, PLAYER_FILL, PLAYER_INK } from '../../theme/players';

const BAR_WIDTH = 28;
const GAP = 2; // surface gap between blocks
const MIN_LABEL_PX = 20; // a block shorter than this prints no share (it's in the tooltip)

interface WinChanceBarProps {
  /** Per seat, sums to 1. */
  chances: number[];
  players: PlayerSummary[];
  /** Pixels. Default: fill the parent's height. */
  height?: number;
}

const pct = (x: number) => `${Math.round(x * 100)}%`;

/**
 * Stockfish-style evaluation bar for up to four players: one whole split into each seat's
 * win chance, seats always in the same order so a colour never jumps. Blocks animate between moves.
 */
export function WinChanceBar({ chances, players, height: fixed }: WinChanceBarProps) {
  const [hover, setHover] = useState<number | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const [measured, setMeasured] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (fixed !== undefined || !el) return;
    const ro = new ResizeObserver(([e]) => setMeasured(e.contentRect.height));
    ro.observe(el);
    return () => ro.disconnect();
  }, [fixed]);
  const height = fixed ?? measured;
  const usable = height - GAP * Math.max(0, chances.length - 1);
  const label = players.map((p) => `${p.name} ${pct(chances[p.seatId] ?? 0)}`).join(', ');

  const heights = players.map((p) => (chances[p.seatId] ?? 0) * usable);
  const blocks = players.map((p, i) => ({
    p,
    share: chances[p.seatId] ?? 0,
    h: heights[i],
    // Each block starts below the ones before it, with a gap after every block that is drawn.
    top: heights.slice(0, i).reduce((sum, h) => sum + h + (h > 0 ? GAP : 0), 0),
  }));

  return (
    <div ref={ref} className="relative flex-shrink-0" style={{ width: BAR_WIDTH, height: fixed ?? '100%' }} role="img" aria-label={`Win chances: ${label}`}>
      {blocks.map(({ p, share, top, h }) =>
        h <= 0 ? null : (
          <div
            key={p.seatId}
            tabIndex={0}
            onPointerEnter={() => setHover(p.seatId)}
            onPointerLeave={() => setHover(null)}
            onFocus={() => setHover(p.seatId)}
            onBlur={() => setHover(null)}
            className="absolute left-0 rounded outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
            style={{
              top,
              height: h,
              width: BAR_WIDTH,
              background: PLAYER_FILL[p.color],
              boxShadow: p.color === 'black' ? `inset 0 0 0 1.5px ${PLAYER_EDGE.black}` : undefined,
              filter: hover === p.seatId ? 'brightness(1.15)' : undefined,
              transition: 'top 300ms ease, height 300ms ease',
            }}
          >
            {h >= MIN_LABEL_PX && (
              <span
                className="absolute left-0 right-0 top-1 text-center text-[10px] font-bold"
                style={{ color: PLAYER_INK[p.color] }}
              >
                {pct(share)}
              </span>
            )}
          </div>
        )
      )}
      {hover !== null && (() => {
        const b = blocks.find((x) => x.p.seatId === hover);
        if (!b) return null;
        return (
          <div
            className="absolute z-10 left-full ml-2 px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 shadow-xl whitespace-nowrap pointer-events-none"
            style={{ top: Math.max(0, b.top + b.h / 2 - 18) }}
          >
            <div className="text-sm font-bold text-white">{pct(b.share)}</div>
            <div className="text-[11px] text-slate-400">{b.p.name} to win</div>
          </div>
        );
      })()}
    </div>
  );
}
