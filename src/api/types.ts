// The Mayflower API contract (v1), mirroring api/docs/openapi.json.
// Board positions are Colonist's indices throughout: hex `id`, `vertexId`, `edgeId`.

import type { MoveGrade, PlayerColor, PortType, ResourceType } from '../types/game';

export type MatchStatus = 'queued' | 'replaying' | 'reviewing' | 'complete' | 'failed';

/** replay: board and moves only. full: also the opening review and a win chance per move. */
export type AnalysisMode = 'replay' | 'full';

export interface ApiErrorBody {
  code: string;
  message: string;
}

export interface MatchOptions {
  analysis: AnalysisMode;
  seat: number | null;
  budget: number;
  candidates: number;
  seed: number;
}

export interface StageError extends ApiErrorBody {
  stage: 'replay' | 'review';
}

export interface PlayerInfo {
  seat: number;
  color: PlayerColor;
  name: string;
  isRecordingPlayer: boolean;
}

export interface HexInfo {
  id: number;
  q: number;
  r: number;
  resource: ResourceType;
  number: number | null;
}

/** Position for unit-radius pointy-top hexes, in the same projection as axialToPixel(q, r, 1). */
export interface VertexInfo {
  id: number;
  x: number;
  y: number;
}

export interface EdgeInfo {
  id: number;
  v1: number;
  v2: number;
}

export interface PortInfo {
  edgeId: number;
  type: PortType;
  ratio: 2 | 3;
}

export interface BoardInfo {
  hexes: HexInfo[];
  vertices: VertexInfo[];
  edges: EdgeInfo[];
  ports: PortInfo[];
  robberHexId: number | null;
}

export interface ReplayIssue {
  severity: string;
  text: string;
  frame: number | null;
}

export interface ReplayInfo {
  engineMoves: number;
  winnerSeat: number | null;
  issues: ReplayIssue[];
  notes: string[];
}

export interface Production {
  pips: number;
  resources: string[];
  port: string | null;
}

export interface Candidate {
  vertexId: number;
  cornerId: number;
  rank: number;
  winProbability: number;
  winProbabilityLow: number;
  winProbabilityHigh: number;
  rollouts: number;
  /** Win probability minus the best candidate's: always 0 or negative. */
  deltaEV: number;
  grade: 'best' | 'good' | 'inaccuracy';
  isAboutEqual: boolean;
  annotation: string;
  production: Production;
  chosen: boolean;
}

export interface Evaluation {
  winProbability: number;
  deltaEV: number;
  moveGrade: MoveGrade;
  adviceSummary: string;
}

export interface PlacementReview {
  order: number;
  seat: number;
  color: PlayerColor;
  playerName: string;
  chosenVertexId: number;
  bestVertexId: number;
  evaluation: Evaluation;
  candidates: Candidate[];
}

export interface OpeningReview {
  seat: number;
  evaluator: { name: string; description: string; budgetSeconds: number; candidatesPerPlacement: number };
  openingReview: PlacementReview[];
  notes: string[];
  elapsedSeconds: number;
  /** What produced the frames' winChance. */
  winModel: { name: string; description: string } | null;
}

export interface Match {
  id: string;
  /** Goes up on every change; pass it back to getMatch to wait for the next one. */
  revision: number;
  status: MatchStatus;
  schemaVersion: 'v1';
  source: string;
  createdAt: string;
  updatedAt: string;
  options: MatchOptions;
  queuePosition: number | null;
  framesReady: boolean;
  frameCount: number;
  recordingSeat: number | null;
  players: PlayerInfo[];
  board: BoardInfo | null;
  replay: ReplayInfo | null;
  review: OpeningReview | null;
  error: StageError | null;
}

export interface DevPlayed {
  knight: number;
  roadBuilding: number;
  yearOfPlenty: number;
  monopoly: number;
}

export interface FramePlayer {
  seat: number;
  /** Development cards played so far, by type (public). */
  devPlayed: DevPlayed;
  cards: number;
  hand: number[] | null;
  range: number[][] | null;
  devCards: number;
  publicVp: number;
  vp: number | null;
  knights: number;
  roadLength: number;
  roadsLeft: number;
  settlementsLeft: number;
  citiesLeft: number;
}

export interface Frame {
  index: number;
  seat: number | null;
  text: string;
  phase: string;
  turn: number;
  currentSeat: number | null;
  dice: [number, number] | null;
  robberHexId: number | null;
  buildings: { vertexId: number; owner: number; type: 'settlement' | 'city' }[];
  roads: { edgeId: number; owner: number }[];
  players: FramePlayer[];
  longestRoad: number | null;
  largestArmy: number | null;
  bank: number[] | null;
  events: { kind: string; text: string }[];
  /** Players' chat messages sent after this move. Plain text: never render as HTML. */
  chat: { seat: number | null; text: string }[];
  winner: number | null;
  /** Per seat, sums to 1. Null unless the match had a full analysis. */
  winChance: number[] | null;
}

export interface MatchFrames {
  id: string;
  resources: string[];
  frames: Frame[];
}
