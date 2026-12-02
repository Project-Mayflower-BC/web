// Turns API data (a Match and its frames) into what the views draw.
// The engine is the only thing that reads recordings; this only reshapes its output.

import type { Frame, Match, MatchFrames, BoardInfo, PlacementReview, PlayerInfo } from '../api/types';
import type { HexDefinition, PlayerColor, PortDefinition, PortType } from '../types/game';
import type { OpeningPlacementCandidate, ReplayTurn } from '../types/replay';
import {
  axialToPixel,
  buildEdgeList,
  buildVertexMap,
  getPortCoordinates,
  type Point,
} from '../utils/coordinates';

const PIPS: Record<number, number> = { 2: 1, 3: 2, 4: 3, 5: 4, 6: 5, 8: 5, 9: 4, 10: 3, 11: 2, 12: 1 };
const FALLBACK_COLORS: PlayerColor[] = ['red', 'blue', 'orange', 'white', 'black'];
const PORT_BADGE_OFFSET = 42; // px offshore from the port's edge

export interface RenderPort {
  id: number;
  type: PortType;
  ratio: 2 | 3;
  pier1: Point; // the two shoreline corners
  pier2: Point;
  badge: Point;
}

/** Pixel positions for every vertex and edge, keyed by the ids that buildings, roads and candidates use. */
export interface BoardGeometry {
  vertices: Map<number, Point>;
  edges: Map<number, { v1: number; v2: number }>;
  ports: RenderPort[];
}

export function toHexes(board: BoardInfo): HexDefinition[] {
  return board.hexes.map((h) => ({
    id: h.id,
    q: h.q,
    r: h.r,
    resource: h.resource,
    rollNumber: h.number,
    pips: h.number ? (PIPS[h.number] ?? 0) : 0,
  }));
}

export function toGeometry(board: BoardInfo, hexSize: number): BoardGeometry {
  const vertices = new Map<number, Point>(board.vertices.map((v) => [v.id, { x: v.x * hexSize, y: v.y * hexSize }]));
  const edges = new Map(board.edges.map((e) => [e.id, { v1: e.v1, v2: e.v2 }]));
  const ports: RenderPort[] = [];
  for (const p of board.ports) {
    const edge = edges.get(p.edgeId);
    const a = edge && vertices.get(edge.v1);
    const b = edge && vertices.get(edge.v2);
    if (!a || !b) continue;
    // Push the badge outward from the board centre (0, 0) through the middle of the coastal edge.
    const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    const len = Math.hypot(mid.x, mid.y) || 1;
    const badge = { x: mid.x + (mid.x / len) * PORT_BADGE_OFFSET, y: mid.y + (mid.y / len) * PORT_BADGE_OFFSET };
    ports.push({ id: p.edgeId, type: p.type, ratio: p.ratio, pier1: a, pier2: b, badge });
  }
  return { vertices, edges, ports };
}

/** Geometry for the built-in sample board (no API), from the fixture layout. */
export function fixtureGeometry(hexes: HexDefinition[], ports: PortDefinition[], hexSize: number): BoardGeometry {
  const vertices = buildVertexMap(hexes, hexSize);
  const edges = new Map(buildEdgeList(hexes, hexSize, vertices).map((e) => [e.id, { v1: e.v1, v2: e.v2 }]));
  const renderPorts = ports.map((port) => {
    const centre = axialToPixel(port.hexQ, port.hexR, hexSize);
    const c = getPortCoordinates(centre.x, centre.y, hexSize, port.vertexIndices, port.outwardAngleDeg);
    return {
      id: port.id,
      type: port.type,
      ratio: port.ratio,
      pier1: { x: c.pier1.x1, y: c.pier1.y1 },
      pier2: { x: c.pier2.x1, y: c.pier2.y1 },
      badge: c.badgeCenter,
    };
  });
  return { vertices, edges, ports: renderPorts };
}

/** One colour per seat, never repeated: games saved before the API made colours distinct can have two seats alike. */
export function distinctColors(players: PlayerInfo[]): PlayerColor[] {
  const out: (PlayerColor | null)[] = [];
  const used = new Set<PlayerColor>();
  for (const p of players) {
    const c = p.color && !used.has(p.color) ? p.color : null;
    out.push(c);
    if (c) used.add(c);
  }
  return out.map((c, seat) => {
    if (c) return c;
    const free = FALLBACK_COLORS.find((f) => !used.has(f)) ?? FALLBACK_COLORS[seat % 4];
    used.add(free);
    return free;
  });
}

/**
 * A frame's chat. Each message is its own move, with a ("chat") event 'Name: "text"'. Games saved
 * before frames carried `chat` only have that event, so the message is read back out of it.
 */
export function frameChat(f: Frame): { seat: number | null; text: string }[] {
  if (f.chat?.length) return f.chat;
  return f.events
    .filter((e) => e.kind === 'chat')
    .map((e) => ({ seat: f.seat, text: e.text.match(/^[^:]*:\s*"([\s\S]*)"$/)?.[1] ?? e.text }));
}

const colorCache = new WeakMap<PlayerInfo[], PlayerColor[]>(); // seatColor runs for every piece in every frame

export function seatColor(players: PlayerInfo[], seat: number | null | undefined): PlayerColor {
  if (seat === null || seat === undefined) return FALLBACK_COLORS[0];
  let colors = colorCache.get(players);
  if (!colors) colorCache.set(players, (colors = distinctColors(players)));
  return colors[seat] ?? FALLBACK_COLORS[seat % 4];
}

function toCandidates(p: PlacementReview): OpeningPlacementCandidate[] {
  return p.candidates.map((c) => ({
    rank: c.rank,
    vertexId: c.vertexId,
    grade: c.grade,
    isAboutEqual: c.isAboutEqual,
    winProbability: c.winProbability,
    deltaEV: c.deltaEV,
    annotation: c.annotation,
    chosen: c.chosen,
  }));
}

/**
 * The frame each reviewed placement was decided on: the last frame before the player's
 * settlement appears at the chosen vertex. Map of frame index -> placement.
 */
export function decisionFrames(match: Match, frames: MatchFrames): Map<number, PlacementReview> {
  const out = new Map<number, PlacementReview>();
  for (const p of match.review?.openingReview ?? []) {
    const placed = frames.frames.findIndex((f) =>
      f.buildings.some((b) => b.vertexId === p.chosenVertexId && b.owner === p.seat),
    );
    if (placed > 0) out.set(placed - 1, p);
  }
  return out;
}

/** One ReplayTurn per engine move (frame 0 = the starting board). */
export function toTurns(match: Match, frames: MatchFrames): ReplayTurn[] {
  const players = match.players;
  const decisions = decisionFrames(match, frames);
  return frames.frames.map((f) => {
    const decision = decisions.get(f.index);
    const turn: ReplayTurn = {
      turnIndex: f.turn,
      activeColor: seatColor(players, f.seat ?? f.currentSeat),
      diceRoll: f.dice,
      actionDescription: f.text,
      robberHexId: f.robberHexId ?? -1,
      roads: f.roads.map((r) => ({ edgeId: r.edgeId, ownerColor: seatColor(players, r.owner) })),
      buildings: f.buildings.map((b) => ({
        vertexId: b.vertexId,
        type: b.type,
        ownerColor: seatColor(players, b.owner),
      })),
      playerSummaries: f.players.map((p) => ({
        seatId: p.seat,
        name: players[p.seat]?.name ?? `Seat ${p.seat + 1}`,
        color: seatColor(players, p.seat),
        victoryPoints: p.vp ?? p.publicVp,
        totalCards: p.cards,
        vpExact: p.vp !== null,
        hand: p.hand,
        devCards: p.devCards,
        devPlayed: p.devPlayed,
        roadLength: p.roadLength,
        longestRoad: f.longestRoad === p.seat,
        largestArmy: f.largestArmy === p.seat,
        isYou: p.seat === match.recordingSeat,
      })),
      events: f.events,
      chat: frameChat(f),
    };
    if (f.winChance) turn.winChance = f.winChance;
    if (decision) {
      turn.openingCandidates = toCandidates(decision);
      turn.evaluation = {
        moveGrade: decision.evaluation.moveGrade,
        deltaEV: decision.evaluation.deltaEV,
        adviceSummary: decision.evaluation.adviceSummary,
      };
    }
    return turn;
  });
}

/** "+1.2%", "-3.0%", "0.0%": signed, never "+-3.0%". */
export function formatSignedPercent(x: number, digits = 1): string {
  const v = Math.abs(x) < 0.5 * 10 ** -(digits + 2) ? 0 : x;
  return `${v > 0 ? '+' : ''}${(v * 100).toFixed(digits)}%`;
}
