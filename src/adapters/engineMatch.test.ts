import { describe, expect, it } from 'vitest';
import type { Frame, Match, MatchFrames } from '../api/types';
import { decisionFrames, distinctColors, frameChat, formatSignedPercent, toGeometry, toHexes, toTurns } from './engineMatch';

const S3 = Math.sqrt(3);

// A one-hex board is enough to check the reshaping: hex (0,0), its six corners and sides.
const corners = [
  { id: 10, x: 0, y: -1 },
  { id: 11, x: S3 / 2, y: -0.5 },
  { id: 12, x: S3 / 2, y: 0.5 },
  { id: 13, x: 0, y: 1 },
  { id: 14, x: -S3 / 2, y: 0.5 },
  { id: 15, x: -S3 / 2, y: -0.5 },
];

function frame(index: number, extra: Partial<Frame> = {}): Frame {
  return {
    index, seat: index === 0 ? null : 1, text: index === 0 ? 'Start' : `move ${index}`, phase: 'setup', turn: 0,
    currentSeat: 0, dice: null, robberHexId: 7, buildings: [], roads: [],
    players: [
      { seat: 0, devPlayed: { knight: 0, roadBuilding: 0, yearOfPlenty: 0, monopoly: 0 }, cards: 0, hand: [0, 0, 0, 0, 0], range: null, devCards: 0, publicVp: 0, vp: 0, knights: 0, roadLength: 0, roadsLeft: 15, settlementsLeft: 5, citiesLeft: 4 },
      { seat: 1, devPlayed: { knight: 1, roadBuilding: 0, yearOfPlenty: 0, monopoly: 0 }, cards: 2, hand: null, range: [[0, 2], [0, 2], [0, 0], [0, 0], [0, 0]], devCards: 0, publicVp: 1, vp: null, knights: 0, roadLength: 0, roadsLeft: 15, settlementsLeft: 4, citiesLeft: 4 },
    ],
    longestRoad: null, largestArmy: null, bank: null, events: [], chat: [], winner: null, winChance: null,
    ...extra,
  };
}

const match: Match = {
  id: 'abc123abc123', status: 'complete', schemaVersion: 'v1', source: 'game.json',
  createdAt: '2026-12-02T10:00:00+00:00', updatedAt: '2026-12-02T10:00:30+00:00',
  revision: 4, options: { analysis: 'full', seat: null, budget: 20, candidates: 8, seed: 0 }, queuePosition: null,
  framesReady: true, frameCount: 3, recordingSeat: 1,
  players: [
    { seat: 0, color: 'blue', name: 'Ann', isRecordingPlayer: false },
    { seat: 1, color: 'orange', name: 'Bo', isRecordingPlayer: true },
  ],
  board: {
    hexes: [{ id: 7, q: 0, r: 0, resource: 'desert', number: null }, { id: 3, q: 1, r: 0, resource: 'ore', number: 8 }],
    vertices: corners,
    edges: corners.map((c, i) => ({ id: 100 + i, v1: c.id, v2: corners[(i + 1) % 6].id })),
    ports: [{ edgeId: 100, type: 'ore', ratio: 2 }],
    robberHexId: 7,
  },
  replay: { engineMoves: 2, winnerSeat: null, issues: [], notes: [] },
  review: {
    seat: 1,
    evaluator: { name: 'monte-carlo', description: '', budgetSeconds: 20, candidatesPerPlacement: 8 },
    notes: [],
    elapsedSeconds: 20,
    winModel: { name: 'position-estimate', description: '' },
    openingReview: [{
      order: 1, seat: 1, color: 'orange', playerName: 'Bo', chosenVertexId: 12, bestVertexId: 10,
      evaluation: { winProbability: 0.2, deltaEV: -0.05, moveGrade: 'mistake', adviceSummary: 'Pick the top corner.' },
      candidates: [
        { vertexId: 10, cornerId: 0, rank: 1, winProbability: 0.25, winProbabilityLow: 0.2, winProbabilityHigh: 0.3, rollouts: 40, deltaEV: 0, grade: 'best', isAboutEqual: false, annotation: 'Top pick', production: { pips: 10, resources: ['ore'], port: null }, chosen: false },
        { vertexId: 12, cornerId: 2, rank: 2, winProbability: 0.2, winProbabilityLow: 0.15, winProbabilityHigh: 0.24, rollouts: 40, deltaEV: -0.05, grade: 'inaccuracy', isAboutEqual: false, annotation: 'Yours', production: { pips: 6, resources: ['ore'], port: null }, chosen: true },
      ],
    }],
  },
  error: null,
};

const frames: MatchFrames = {
  id: match.id,
  resources: ['brick', 'wood', 'sheep', 'wheat', 'ore'],
  frames: [
    frame(0),
    frame(1, { buildings: [{ vertexId: 12, owner: 1, type: 'settlement' }] }),
    frame(2, { buildings: [{ vertexId: 12, owner: 1, type: 'city' }], roads: [{ edgeId: 102, owner: 1 }], dice: [3, 4], winChance: [0.3, 0.7] }),
  ],
};

describe('engineMatch adapter', () => {
  it('maps hexes with pips and keeps Colonist ids', () => {
    const hexes = toHexes(match.board!);
    expect(hexes.map((h) => [h.id, h.rollNumber, h.pips])).toEqual([[7, null, 0], [3, 8, 5]]);
  });

  it('scales vertex positions and pushes port badges offshore', () => {
    const geo = toGeometry(match.board!, 76);
    expect(geo.vertices.get(13)).toEqual({ x: 0, y: 76 });
    expect(geo.edges.get(102)).toEqual({ v1: 12, v2: 13 });
    const [port] = geo.ports;
    const mid = { x: (port.pier1.x + port.pier2.x) / 2, y: (port.pier1.y + port.pier2.y) / 2 };
    expect(Math.hypot(port.badge.x, port.badge.y)).toBeCloseTo(Math.hypot(mid.x, mid.y) + 42, 5);
  });

  it('finds the frame each placement was decided on', () => {
    const decisions = decisionFrames(match, frames);
    expect([...decisions.keys()]).toEqual([0]); // the settlement appears in frame 1, so it was decided on frame 0
  });

  it('builds one turn per frame with seat colours, VPs and the review attached', () => {
    const turns = toTurns(match, frames);
    expect(turns).toHaveLength(3);
    expect(turns[0].openingCandidates?.map((c) => [c.vertexId, c.chosen])).toEqual([[10, false], [12, true]]);
    expect(turns[0].evaluation?.moveGrade).toBe('mistake');
    expect(turns[1].openingCandidates).toBeUndefined();
    expect(turns[2].buildings).toEqual([{ vertexId: 12, type: 'city', ownerColor: 'orange' }]);
    expect(turns[2].roads).toEqual([{ edgeId: 102, ownerColor: 'orange' }]);
    expect(turns[2].diceRoll).toEqual([3, 4]);
    expect(turns[2].activeColor).toBe('orange');
    expect(turns[2].winChance).toEqual([0.3, 0.7]);
    expect(turns[1].winChance).toBeUndefined();
    // Hidden VP: an opponent's total isn't known, so their public VP is shown.
    expect(turns[2].playerSummaries.map((p) => [p.name, p.victoryPoints, p.totalCards])).toEqual([['Ann', 0, 0], ['Bo', 1, 2]]);
  });

  it('formats EV deltas with one sign', () => {
    expect(formatSignedPercent(-0.03)).toBe('-3.0%');
    expect(formatSignedPercent(0.012)).toBe('+1.2%');
    expect(formatSignedPercent(0)).toBe('0.0%');
    expect(formatSignedPercent(-0.0000001)).toBe('0.0%');
  });
});

describe('distinctColors', () => {
  it('gives a seat whose colour is taken the first free one', () => {
    const players = (['red', 'blue', 'orange', 'orange'] as const).map((color, seat) => ({ seat, color, name: `P${seat}`, isRecordingPlayer: false }));
    expect(distinctColors(players)).toEqual(['red', 'blue', 'orange', 'white']);
  });
});

describe('frameChat', () => {
  it('reads chat from the chat event when a saved frame has no chat list', () => {
    const f = { seat: 2, events: [{ kind: 'chat', text: 'Cruiser: "orange will take road: and has devs"' }] } as unknown as Frame;
    expect(frameChat(f)).toEqual([{ seat: 2, text: 'orange will take road: and has devs' }]);
  });
  it('prefers the chat list when there is one', () => {
    const f = { seat: 1, chat: [{ seat: 1, text: 'gg' }], events: [{ kind: 'chat', text: 'P1: "gg"' }] } as unknown as Frame;
    expect(frameChat(f)).toEqual([{ seat: 1, text: 'gg' }]);
  });
});
