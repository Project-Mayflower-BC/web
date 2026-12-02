import type { ReplayTurn } from '../types/replay';

/** Where a player's turn starts: the move to jump to, and whose turn it is. */
export interface TurnStop {
  move: number;
  seat: number | null;
}

/**
 * The start of every turn. In setup (turn 0) each player's placement counts as their own turn.
 * A turn's owner is the player to move at its first move (offers make others answer mid-turn,
 * which does not start a new turn).
 */
export function turnStops(turns: ReplayTurn[]): TurnStop[] {
  const seatOf = (t: ReplayTurn) => t.playerSummaries.find((p) => p.color === t.activeColor)?.seatId ?? null;
  const out: TurnStop[] = [];
  turns.forEach((t, i) => {
    const prev = turns[i - 1];
    const starts =
      i === 0 || t.turnIndex !== prev.turnIndex || (t.turnIndex === 0 && seatOf(t) !== seatOf(prev));
    if (starts) out.push({ move: i, seat: seatOf(t) });
  });
  return out;
}

/** The stop to go to from `current`: the last one before it, or the first one after it. */
export function stepStop(stops: TurnStop[], current: number, dir: -1 | 1): number | null {
  if (dir < 0) {
    for (let k = stops.length - 1; k >= 0; k--) if (stops[k].move < current) return stops[k].move;
    return null;
  }
  return stops.find((s) => s.move > current)?.move ?? null;
}
