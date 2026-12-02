import { useEffect, useMemo, useRef, useState, type MouseEvent } from 'react';
import type { PlayerSummary } from '../../types/replay';
import { PLAYER_EDGE, PLAYER_FILL, swatch } from '../../theme/players';

const HEIGHT = 130;
const PAD = { top: 12, right: 44, bottom: 22, left: 36 }; // right: room for the focus player's end label

interface WinChanceChartProps {
  /** Per move: per seat, sums to 1. */
  series: number[][];
  players: PlayerSummary[];
  /** Game turn number of each move. */
  turnOf: number[];
  /** The move shown on the board. */
  current: number;
  onSeek: (move: number) => void;
  /** The player the review is for: drawn bold, others recede. */
  focusSeat?: number | null;
}

interface TurnPoint {
  turn: number;
  first: number; // first move of the turn (where a click jumps)
  last: number; // last move of the turn (whose chances the point shows: the position the turn ended in)
}

const pct = (x: number) => `${Math.round(x * 100)}%`;

function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setWidth(e.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, width] as const;
}

/**
 * Each player's chance of winning, one point per game turn (the position each turn ended in),
 * like a chess engine's evaluation graph. Click to jump to a turn.
 */
export function WinChanceChart({ series, players, turnOf, current, onSeek, focusSeat }: WinChanceChartProps) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null); // index into points

  const points = useMemo<TurnPoint[]>(() => {
    const out: TurnPoint[] = [];
    turnOf.forEach((turn, i) => {
      const last = out[out.length - 1];
      if (last && last.turn === turn) last.last = i;
      else out.push({ turn, first: i, last: i });
    });
    return out;
  }, [turnOf]);

  const n = points.length;
  const plotW = Math.max(0, width - PAD.left - PAD.right);
  const plotH = HEIGHT - PAD.top - PAD.bottom;
  const x = (k: number) => PAD.left + (n <= 1 ? 0 : (k / (n - 1)) * plotW);
  const y = (v: number) => PAD.top + (1 - v) * plotH;
  const value = (k: number, seat: number) => series[points[k].last]?.[seat] ?? 0;

  // The point for the move on the board: its turn.
  const currentPoint = useMemo(() => {
    const k = points.findIndex((p) => current >= p.first && current <= p.last);
    return k < 0 ? 0 : k;
  }, [points, current]);

  const ordered = useMemo(
    // Draw the focus player last so their line sits on top.
    () => [...players].sort((a, b) => Number(a.seatId === focusSeat) - Number(b.seatId === focusSeat)),
    [players, focusSeat]
  );

  const paths = useMemo(() => {
    if (!plotW || n === 0) return [];
    return ordered.map((p) => ({
      p,
      d: points
        .map((_, k) => `${k ? 'L' : 'M'}${x(k).toFixed(1)},${y(value(k, p.seatId)).toFixed(1)}`)
        .join(''),
    }));
  }, [ordered, points, plotW, n]); // eslint-disable-line react-hooks/exhaustive-deps

  const ticks = useMemo(() => {
    if (n < 2) return [];
    const lastTurn = points[n - 1].turn;
    const step = Math.max(5, Math.ceil(lastTurn / 6 / 5) * 5);
    const out: { k: number; turn: number }[] = [];
    for (let t = step; t <= lastTurn; t += step) {
      const k = points.findIndex((p) => p.turn === t);
      if (k >= 0) out.push({ k, turn: t });
    }
    return out;
  }, [points, n]);

  const pointAt = (e: MouseEvent<SVGRectElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const f = (e.clientX - r.left) / Math.max(1, r.width);
    return Math.min(n - 1, Math.max(0, Math.round(f * (n - 1))));
  };

  if (n === 0) return null;
  const shown = hover ?? currentPoint;
  const focus = players.find((p) => p.seatId === focusSeat);
  const tipLeft = hover !== null ? Math.min(Math.max(x(hover) + 12, 0), Math.max(0, width - 172)) : 0;
  const turnLabel = (k: number) => (points[k].turn > 0 ? `Turn ${points[k].turn}` : 'Setup');

  return (
    <div className="w-full bg-slate-900/90 border border-slate-800 rounded-xl px-3 py-2 space-y-1">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-semibold uppercase tracking-wider text-slate-300">Chance of winning</span>
        <div className="flex flex-wrap gap-3" aria-label="Legend">
          {players.map((p) => {
            const isFocus = p.seatId === focusSeat;
            return (
              <span key={p.seatId} className={`flex items-center gap-1.5 text-[11px] ${isFocus ? 'text-white font-semibold' : 'text-slate-400'}`}>
                <span
                  className="inline-block w-3.5 rounded"
                  style={{ ...swatch(p.color), height: isFocus ? 3 : 2, opacity: isFocus || focusSeat == null ? 1 : 0.6 }}
                />
                {p.name}
                {isFocus && ' (you)'}
              </span>
            );
          })}
        </div>
      </div>

      <div ref={ref} className="relative w-full" style={{ height: HEIGHT }}>
        {width > 0 && (
          <svg
            width={width}
            height={HEIGHT}
            className="block select-none"
            role="img"
            aria-label={`Chance of winning, ${turnLabel(currentPoint)}: ${players.map((p) => `${p.name} ${pct(value(currentPoint, p.seatId))}`).join(', ')}`}
          >
            {/* Recessive grid; 25% is where everyone starts in a 4-player game */}
            {[0, 0.25, 0.5, 0.75, 1].map((v) => (
              <g key={v}>
                <line x1={PAD.left} x2={PAD.left + plotW} y1={y(v)} y2={y(v)} stroke="#1e293b" strokeWidth={1}
                  strokeDasharray={v === 0.25 ? '4 4' : undefined} />
                {(v === 0 || v === 0.5 || v === 1) && (
                  <text x={PAD.left - 6} y={y(v)} textAnchor="end" dominantBaseline="central" fontSize="10" fill="#64748b">
                    {pct(v)}
                  </text>
                )}
              </g>
            ))}
            {ticks.map(({ k, turn }) => (
              <text key={turn} x={x(k)} y={HEIGHT - 6} textAnchor="middle" fontSize="10" fill="#64748b">
                Turn {turn}
              </text>
            ))}

            {paths.map(({ p, d }) => {
              const isFocus = p.seatId === focusSeat;
              const dim = focusSeat != null && !isFocus;
              return (
                <g key={p.seatId}>
                {/* A black line needs a light rim to show on the dark chart */}
                {p.color === 'black' && (
                  <path d={d} fill="none" stroke={PLAYER_EDGE.black} strokeWidth={(isFocus ? 3 : 1.5) + 2}
                    strokeOpacity={dim ? 0.45 : 0.9} strokeLinejoin="round" strokeLinecap="round" />
                )}
                <path d={d} fill="none" stroke={PLAYER_FILL[p.color]} strokeWidth={isFocus ? 3 : 1.5}
                  strokeOpacity={dim ? 0.55 : 1} strokeLinejoin="round" strokeLinecap="round" />
                </g>
              );
            })}

            {/* The turn on the board */}
            <line x1={x(currentPoint)} x2={x(currentPoint)} y1={PAD.top} y2={PAD.top + plotH} stroke="#94a3b8" strokeWidth={1} strokeDasharray="3 3" />
            {hover !== null && hover !== currentPoint && (
              <line x1={x(hover)} x2={x(hover)} y1={PAD.top} y2={PAD.top + plotH} stroke="#e2e8f0" strokeWidth={1} />
            )}
            {ordered.map((p) => (
              <circle key={p.seatId} cx={x(shown)} cy={y(value(shown, p.seatId))} r={p.seatId === focusSeat ? 5 : 3.5}
                fill={PLAYER_FILL[p.color]} stroke={PLAYER_EDGE[p.color]} strokeWidth={2} />
            ))}

            {/* Direct label for the focus player at the line's end */}
            {focus && (
              <text x={x(n - 1) + 8} y={y(value(n - 1, focus.seatId))} dominantBaseline="central" fontSize="11" fontWeight="bold" fill="#f8fafc">
                {pct(value(n - 1, focus.seatId))}
              </text>
            )}

            <rect
              x={PAD.left} y={PAD.top} width={plotW} height={plotH} fill="transparent" className="cursor-pointer"
              onPointerMove={(e) => setHover(pointAt(e))}
              onPointerLeave={() => setHover(null)}
              onClick={(e) => onSeek(points[pointAt(e)].first)}
            />
          </svg>
        )}

        {hover !== null && (
          <div className="absolute top-1 z-10 w-40 px-2.5 py-2 rounded-lg bg-slate-950 border border-slate-700 shadow-xl pointer-events-none" style={{ left: tipLeft }}>
            <div className="text-[11px] text-slate-400 mb-1">End of {turnLabel(hover).toLowerCase()}</div>
            {[...players]
              .sort((a, b) => value(hover, b.seatId) - value(hover, a.seatId))
              .map((p) => (
                <div key={p.seatId} className="flex items-center justify-between gap-2 text-xs">
                  <span className={`flex items-center gap-1.5 truncate ${p.seatId === focusSeat ? 'text-slate-200' : 'text-slate-400'}`}>
                    <span className="inline-block w-3 h-0.5 rounded flex-shrink-0" style={swatch(p.color)} />
                    {p.name}
                  </span>
                  <span className="font-bold text-white tabular-nums">{pct(value(hover, p.seatId))}</span>
                </div>
              ))}
          </div>
        )}
      </div>

    </div>
  );
}
