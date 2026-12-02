export type ResourceType = 'ore' | 'wheat' | 'sheep' | 'wood' | 'brick' | 'desert';
export type PlayerColor = 'red' | 'blue' | 'orange' | 'white' | 'black';
export type BuildingType = 'settlement' | 'city';
export type MoveGrade = 'best' | 'good' | 'inaccuracy' | 'mistake' | 'blunder';
export type PortType = 'generic' | 'ore' | 'wheat' | 'sheep' | 'wood' | 'brick';

export interface HexDefinition {
  id: number;
  q: number; // Axial coordinate q
  r: number; // Axial coordinate r
  resource: ResourceType;
  rollNumber: number | null; // 2-12 (null for desert)
  pips: number;              // 0-5 probability dots
}

export interface PortDefinition {
  id: number;
  type: PortType;
  ratio: 2 | 3;
  // Coastal hex anchoring the port
  hexQ: number;
  hexR: number;
  // The vertex indices (0 to 5) on the hex defining the coastal edge
  vertexIndices: [number, number];
  // Angle pointing outward into the ocean (in degrees, 0 = right, 90 = bottom)
  outwardAngleDeg: number;
}

export interface BuildingPlacement {
  vertexId: number;
  type: BuildingType;
  ownerColor: PlayerColor;
  turnBuilt: number;
}

export interface RoadPlacement {
  edgeId: number;
  ownerColor: PlayerColor;
  turnBuilt: number;
}

export interface PlayerScorecard {
  seatId: number;
  color: PlayerColor;
  name: string;
  victoryPoints: number;
  totalCards: number;
  playedKnights: number;
  longestRoad: boolean;
  largestArmy: boolean;
}

export interface EvaluationMetadata {
  winProbability: number;
  deltaEV: number;
  moveGrade: MoveGrade;
  adviceSummary: string;
}

export interface CandidatePlacement {
  vertexId: number;
  rank: number;
  winProbability: number;
  deltaEV: number;
  grade: 'best' | 'good' | 'inaccuracy';
  isAboutEqual?: boolean;
  annotation: string;
}

export interface TurnState {
  turnIndex: number;
  activeSeat: number;
  activeColor: PlayerColor;
  actionDescription: string;
  diceRoll: [number, number] | null;
  robberHexId: number;
  buildings: BuildingPlacement[];
  roads: RoadPlacement[];
  playerSummaries: PlayerScorecard[];
  evaluation?: EvaluationMetadata;
  openingCandidates?: CandidatePlacement[];
}

export interface DemoMatchFixture {
  matchId: string;
  title: string;
  totalTurns: number;
  hexes: HexDefinition[];
  turns: TurnState[];
}