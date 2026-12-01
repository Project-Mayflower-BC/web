import type {
  ColonistSessionExport,
  ReplayTurn,
  PlayerColor,
  BoardPieceRoad,
  BoardPieceBuilding,
  PlayerSummary,
  ParsedReplaySession,
} from '../types/replay';
import type { HexDefinition, ResourceType } from '../types/game';
import { STANDARD_BOARD_HEXES } from '../fixtures/boardTopology';

// Internal message contracts matching Colonist WebSocket payloads
interface ColonistUserState {
  selectedColor?: number;
  username?: string;
}

interface ColonistPlayerStateDiff {
  totalCards?: number;
  resourcesCount?: number;
  victoryPoints?: number;
  resourceCards?: {
    cards?: number[];
    count?: number;
  };
}

interface TileCornerDiff {
  owner?: number | null;
  buildingType?: number;
}

interface TileEdgeDiff {
  owner?: number | null;
}

interface LogEntryText {
  type: number;
  playerColor: number;
  pieceEnum?: number;
  firstDice?: number;
  secondDice?: number;
}

interface ColonistGameMessage {
  type: number;
  payload?: {
    mapState?: {
      tileHexStates?: Record<string, { x?: number; y?: number; type: number; diceNumber?: number }>;
    };
    gameState?: {
      mechanicRobberState?: { locationTileIndex?: number };
      mapState?: {
        tileHexStates?: Record<string, { x?: number; y?: number; type: number; diceNumber?: number }>;
      };
    };
    playOrder?: number[];
    playerUserStates?: ColonistUserState[];
    diff?: {
      playerStates?: Record<string, ColonistPlayerStateDiff>;
      mapState?: {
        tileCornerStates?: Record<string, TileCornerDiff>;
        tileEdgeStates?: Record<string, TileEdgeDiff>;
      };
      mechanicRobberState?: { locationTileIndex?: number };
      gameLogState?: Record<string, { text?: LogEntryText }>;
    };
  };
}

const DEFAULT_SEAT_COLORS: PlayerColor[] = ['red', 'blue', 'orange', 'white'];

const COLONIST_COLOR_ID_MAP: Record<number, PlayerColor> = {
  1: 'red',
  2: 'blue',
  3: 'orange',
  4: 'white',
  10: 'white',
};

const COLONIST_TERRAIN_MAP: Record<number, ResourceType> = {
  0: 'desert',
  1: 'wood',
  2: 'brick',
  3: 'sheep',
  4: 'wheat',
  5: 'ore',
};

const PIPS_MAP: Record<number, number> = {
  2: 1, 12: 1,
  3: 2, 11: 2,
  4: 3, 10: 3,
  5: 4, 9: 4,
  6: 5, 8: 5,
};

function resolvePlayerColor(colorId: number | undefined, seatIndex: number): PlayerColor {
  if (colorId !== undefined && COLONIST_COLOR_ID_MAP[colorId]) {
    return COLONIST_COLOR_ID_MAP[colorId];
  }
  return DEFAULT_SEAT_COLORS[seatIndex % DEFAULT_SEAT_COLORS.length];
}

export function parseColonistExport(json: ColonistSessionExport): ParsedReplaySession {
  if (!json.schema?.startsWith('colonist-session-collector/')) {
    throw new Error('Unsupported schema: Expected colonist-session-collector/v1');
  }

  // 1. Extract channel 130 messages cleanly without raw `any`
  const messages: ColonistGameMessage[] = [];
  for (const event of json.events || []) {
    let dec = event.decoded as Record<string, unknown> | undefined;
    if (dec && 'value' in dec && !('id' in dec)) {
      dec = dec.value as Record<string, unknown> | undefined;
    }
    if (dec?.id === '130' && dec?.data) {
      messages.push(dec.data as ColonistGameMessage);
    }
  }

  const snapshotMsg = messages.find((m) => m.type === 4);
  if (!snapshotMsg || !snapshotMsg.payload) {
    throw new Error('No board snapshot found (type 4). Game recording incomplete.');
  }

  const snapPayload = snapshotMsg.payload;
  const gameState = snapPayload.gameState;
  const playOrder: number[] = snapPayload.playOrder || [];

  // Extract recorded board hexes (fallback to STANDARD_BOARD_HEXES if missing)
  const rawHexStates = gameState?.mapState?.tileHexStates || snapPayload.mapState?.tileHexStates;
  let parsedHexes: HexDefinition[] = STANDARD_BOARD_HEXES;

  if (rawHexStates && Object.keys(rawHexStates).length > 0) {
    parsedHexes = STANDARD_BOARD_HEXES.map((stdHex) => {
      const tile = rawHexStates[stdHex.id];
      if (!tile) return stdHex;

      const resource = COLONIST_TERRAIN_MAP[tile.type] || 'desert';
      const rollNumber = resource === 'desert' ? null : (tile.diceNumber ?? null);
      const pips = rollNumber ? (PIPS_MAP[rollNumber] ?? 0) : 0;

      return {
        id: stdHex.id,
        q: stdHex.q,
        r: stdHex.r,
        resource,
        rollNumber,
        pips,
      };
    });
  } 

  // Map each Colonist color ID directly to its running PlayerSummary object
  const playersByColorId = new Map<number, PlayerSummary>();
  const runningPlayerSummaries: PlayerSummary[] = playOrder.map((colorId, idx) => {
    const summary: PlayerSummary = {
      seatId: idx,
      name:
        snapPayload.playerUserStates?.find((u: ColonistUserState) => u.selectedColor === colorId)?.username ||
        `Player ${idx + 1}`,
      color: resolvePlayerColor(colorId, idx),
      victoryPoints: 0,
      totalCards: 0,
    };
    playersByColorId.set(colorId, summary);
    return summary;
  });

  let currentTurnIndex = 0;
  let activeRobberTile = gameState?.mechanicRobberState?.locationTileIndex ?? 0;
  const roads: BoardPieceRoad[] = [];
  const buildings: BoardPieceBuilding[] = [];
  const turnHistory: ReplayTurn[] = [];

  // Initial Turn 0 state
  turnHistory.push({
    turnIndex: 0,
    activeColor: runningPlayerSummaries[0]?.color || 'red',
    diceRoll: null,
    actionDescription: 'Setup Phase: Initial placements',
    robberHexId: activeRobberTile,
    roads: [],
    buildings: [],
    playerSummaries: runningPlayerSummaries.map((p) => ({ ...p, victoryPoints: 2 })),
  });

  // Step through diff messages
  for (const m of messages) {
    if (m.type !== 91 || !m.payload?.diff) continue;
    const diff = m.payload.diff;

    // --- 1. EXTRACT HAND SIZES ---
    if (diff.playerStates) {
      for (const [rawColorId, pState] of Object.entries(diff.playerStates)) {
        const colorId = Number(rawColorId);
        const player = playersByColorId.get(colorId);
        if (!player || !pState) continue;

        // Colonist stores resource cards in pState.resourceCards.cards (array of ints or count)
        const resourceCards = pState.resourceCards?.cards;
        if (Array.isArray(resourceCards)) {
          player.totalCards = resourceCards.length;
        } else if (typeof pState.resourceCards?.count === 'number') {
          player.totalCards = pState.resourceCards.count;
        } else if (typeof pState.totalCards === 'number') {
          player.totalCards = pState.totalCards;
        } else if (typeof pState.resourcesCount === 'number') {
          player.totalCards = pState.resourcesCount;
        }

        // Direct VP synchronization if Colonist transmits it in diff
        if (typeof pState.victoryPoints === 'number') {
          player.victoryPoints = pState.victoryPoints;
        }
      }
    }

    const mdiff = diff.mapState || {};
    const newCorners: Array<{ owner: number; cornerId: number }> = [];
    const newCities: number[] = [];

    for (const [k, v] of Object.entries(mdiff.tileCornerStates || {})) {
      const val = v as TileCornerDiff;
      if (val.buildingType === 2) {
        newCities.push(Number(k));
      } else if (val.owner !== undefined && val.owner !== null) {
        newCorners.push({ owner: val.owner, cornerId: Number(k) });
      }
    }

    const newEdges: Array<{ owner: number; edgeId: number }> = [];
    for (const [k, v] of Object.entries(mdiff.tileEdgeStates || {})) {
      const val = v as TileEdgeDiff;
      if (val.owner !== undefined && val.owner !== null) {
        newEdges.push({ owner: val.owner, edgeId: Number(k) });
      }
    }

    if (diff.mechanicRobberState?.locationTileIndex !== undefined) {
      activeRobberTile = diff.mechanicRobberState.locationTileIndex;
    }

    const logs = diff.gameLogState || {};
    const sortedKeys = Object.keys(logs).map(Number).sort((a, b) => a - b);

    for (const key of sortedKeys) {
      const logEntry = logs[key];
      const text = logEntry?.text;
      if (!text) continue;

      const lt = text.type;
      const colorId = text.playerColor;
      const player = playersByColorId.get(colorId);
      const playerColor = player?.color || resolvePlayerColor(colorId, 0);

      // Track builds & update Victory Points dynamically
      if (lt === 4 || lt === 5) {
        const piece = text.pieceEnum;
        if (piece === 0) {
          // Road
          const edgeIdx = newEdges.findIndex((e) => e.owner === colorId);
          if (edgeIdx !== -1) {
            roads.push({ edgeId: newEdges[edgeIdx].edgeId, ownerColor: playerColor });
            newEdges.splice(edgeIdx, 1);
          }
        } else if (piece === 2) {
          // Settlement (+1 VP)
          const cornerIdx = newCorners.findIndex((c) => c.owner === colorId);
          if (cornerIdx !== -1) {
            buildings.push({ vertexId: newCorners[cornerIdx].cornerId, type: 'settlement', ownerColor: playerColor });
            newCorners.splice(cornerIdx, 1);
            if (player) player.victoryPoints += 1;
          }
        } else if (piece === 3) {
          // City Upgrade (+1 VP additional)
          const cityCorner = newCities.shift();
          if (cityCorner !== undefined) {
            const b = buildings.find((x) => x.vertexId === cityCorner);
            if (b) b.type = 'city';
            if (player) player.victoryPoints += 1;
          }
        }
      }

      // Dice roll advances turn and records the new state slice
      if (lt === 10) {
        currentTurnIndex += 1;
        const d1 = text.firstDice ?? 0;
        const d2 = text.secondDice ?? 0;

        turnHistory.push({
          turnIndex: currentTurnIndex,
          activeColor: playerColor,
          diceRoll: [d1, d2],
          actionDescription: `${playerColor.toUpperCase()} rolled a ${d1 + d2} (${d1} + ${d2})`,
          robberHexId: activeRobberTile,
          roads: roads.map((r) => ({ ...r })),
          buildings: buildings.map((b) => ({ ...b })),
          // Clones accumulated cards and victory points at this turn
          playerSummaries: runningPlayerSummaries.map((p) => ({
            ...p,
            victoryPoints: Math.max(p.victoryPoints, 2), // Setup settlements give at least 2 VPs
          })),
        });
      }
    }
  }

  return {
    turns: turnHistory,
    hexes: parsedHexes,
  };
}