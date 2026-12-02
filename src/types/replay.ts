// Replay state the views draw (BoardView, TimelineDock, ReviewView).
// Built from the API's frames by src/adapters/engineMatch.ts; the sample match uses it too.

export type PlayerColor = 'red' | 'blue' | 'orange' | 'white' | 'black';

export interface BoardPieceRoad {
  edgeId: number;
  ownerColor: PlayerColor;
}

export interface BoardPieceBuilding {
  vertexId: number;
  type: 'settlement' | 'city';
  ownerColor: PlayerColor;
}

export interface PlayerSummary {
  seatId: number;
  name: string;
  color: PlayerColor;
  victoryPoints: number;
  totalCards: number;
  // The rest comes with an uploaded game (the sample has only the fields above).
  /** True when victoryPoints includes hidden victory-point cards (only for the player who recorded). */
  vpExact?: boolean;
  /** Resource counts in brick, wood, sheep, wheat, ore order: only known for the player who recorded. */
  hand?: number[] | null;
  devCards?: number;
  devPlayed?: { knight: number; roadBuilding: number; yearOfPlenty: number; monopoly: number };
  roadLength?: number;
  longestRoad?: boolean;
  largestArmy?: boolean;
  isYou?: boolean;
}

export interface LogEvent {
  kind: string;
  text: string;
}

export interface ChatMessage {
  seat: number | null;
  text: string;
}

export interface OpeningPlacementCandidate {
  rank: number;
  vertexId: number;
  grade: 'best' | 'good' | 'inaccuracy';
  isAboutEqual?: boolean;
  winProbability: number;
  deltaEV: number;
  annotation: string;
  /** The corner the player actually chose. */
  chosen?: boolean;
}

export interface TurnEvaluation {
  moveGrade: 'best' | 'good' | 'inaccuracy' | 'mistake' | 'blunder';
  deltaEV: number;
  adviceSummary: string;
}

export interface ReplayTurn {
  turnIndex: number;
  activeColor: PlayerColor;
  diceRoll: [number, number] | null;
  actionDescription: string;
  robberHexId: number;
  roads: BoardPieceRoad[];
  buildings: BoardPieceBuilding[];
  playerSummaries: PlayerSummary[];
  candidates?: OpeningPlacementCandidate[];
  evaluation?: TurnEvaluation;
  openingCandidates?: OpeningPlacementCandidate[];
  /** Per seat (same order as playerSummaries), sums to 1. Only after a full analysis. */
  winChance?: number[];
  /** What happened in this move, as log lines (uploaded games only). */
  events?: LogEvent[];
  /** Chat sent after this move. */
  chat?: ChatMessage[];
}
