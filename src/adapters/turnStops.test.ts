import { describe, expect, it } from 'vitest';
import { stepStop, turnStops } from './turnStops';
import type { PlayerColor } from '../types/game';
import type { ReplayTurn } from '../types/replay';

const COLORS: PlayerColor[] = ['red', 'blue'];
const turn = (turnIndex: number, seat: number): ReplayTurn =>
  ({
    turnIndex,
    activeColor: COLORS[seat],
    playerSummaries: COLORS.map((color, seatId) => ({ seatId, name: `P${seatId}`, color, victoryPoints: 0, totalCards: 0 })),
  }) as ReplayTurn;

describe('turnStops', () => {
  // setup: P0, P0, P1, P1 | turn 1: P1 (with P0 answering an offer) | turn 2: P0
  const turns = [turn(0, 0), turn(0, 0), turn(0, 1), turn(0, 1), turn(1, 1), turn(1, 0), turn(1, 1), turn(2, 0), turn(2, 0)];
  const stops = turnStops(turns);

  it('starts a turn at each new turn number and each setup placement', () => {
    expect(stops).toEqual([
      { move: 0, seat: 0 },
      { move: 2, seat: 1 },
      { move: 4, seat: 1 },
      { move: 7, seat: 0 },
    ]);
  });

  it('steps to the previous and next turn start', () => {
    expect(stepStop(stops, 5, -1)).toBe(4); // mid-turn: back to its start
    expect(stepStop(stops, 4, -1)).toBe(2);
    expect(stepStop(stops, 4, 1)).toBe(7);
    expect(stepStop(stops, 0, -1)).toBeNull();
    expect(stepStop(stops, 8, 1)).toBeNull();
  });

  it('steps through one player’s turns', () => {
    const mine = stops.filter((s) => s.seat === 0);
    expect(stepStop(mine, 4, 1)).toBe(7);
    expect(stepStop(mine, 4, -1)).toBe(0);
  });
});
