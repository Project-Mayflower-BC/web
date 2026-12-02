import type { BoardGeometry } from '../../adapters/engineMatch';
import { axialToPixel, getHexCornerPoints } from '../../utils/coordinates';
import { PLAYER_EDGE, PLAYER_FILL } from '../../theme/players';
import type { OpeningPlacementCandidate, ReplayTurn } from '../../types/replay';
import type { HexDefinition, PlayerColor, PortType, ResourceType } from '../../types/game';

export const HEX_SIZE = 76;

// Harbor badges: the resource's tile colour, the ratio large, the resource named underneath.
const PORT_STYLES: Record<PortType, { fill: string; ink: string; label: string; help: string }> = {
  generic: { fill: '#f8fafc', ink: '#0f172a', label: 'ANY', help: 'trade 3 of any one resource for 1' },
  wood: { fill: '#166534', ink: '#ffffff', label: 'WOOD', help: 'trade 2 wood for 1 of anything' },
  brick: { fill: '#c2410c', ink: '#ffffff', label: 'BRICK', help: 'trade 2 brick for 1 of anything' },
  sheep: { fill: '#65a30d', ink: '#ffffff', label: 'SHEEP', help: 'trade 2 sheep for 1 of anything' },
  wheat: { fill: '#eab308', ink: '#1c1917', label: 'WHEAT', help: 'trade 2 wheat for 1 of anything' },
  ore: { fill: '#64748b', ink: '#ffffff', label: 'ORE', help: 'trade 2 ore for 1 of anything' },
};

const RESOURCE_THEMES: Record<ResourceType, { fill: string; stroke: string; label: string }> = {
  wood:   { fill: '#166534', stroke: '#14532d', label: 'Lumber' },
  brick:  { fill: '#c2410c', stroke: '#9a3412', label: 'Brick' },
  sheep:  { fill: '#65a30d', stroke: '#4d7c0f', label: 'Wool' },
  wheat:  { fill: '#eab308', stroke: '#ca8a04', label: 'Grain' },
  ore:    { fill: '#64748b', stroke: '#475569', label: 'Ore' },
  desert: { fill: '#b45309', stroke: '#78350f', label: 'Desert' },
};

const PLAYER_COLORS: Record<PlayerColor, { fill: string }> = {
  red: { fill: PLAYER_FILL.red },
  blue: { fill: PLAYER_FILL.blue },
  orange: { fill: PLAYER_FILL.orange },
  white: { fill: PLAYER_FILL.white },
  black: { fill: PLAYER_FILL.black },
};

interface BoardCanvasProps {
  hexes: HexDefinition[];
  geo: BoardGeometry;
  activeTurn: ReplayTurn | undefined;
  candidates: OpeningPlacementCandidate[] | undefined;
  selectedCandidate: OpeningPlacementCandidate | null;
  onSelectVertex: (vertexId: number) => void;
}

/** The board at one move: hexes, harbors, roads, buildings, robber, and ranked placement options. */
export function BoardCanvas({ hexes, geo, activeTurn, candidates, selectedCandidate, onSelectVertex }: BoardCanvasProps) {
  const vertexMap = geo.vertices;
  return (
    <svg
      viewBox="-450 -450 900 900"
      style={{ width: '100%', height: '100%' }}
      className="drop-shadow-xl select-none"
    >
      {/* Trading Ports */}
      <g id="trading-ports">
        {geo.ports.map((port) => {
          const coords = {
            pier1: { x1: port.pier1.x, y1: port.pier1.y, x2: port.badge.x, y2: port.badge.y },
            pier2: { x1: port.pier2.x, y1: port.pier2.y, x2: port.badge.x, y2: port.badge.y },
            badgeCenter: port.badge,
          };

          return (
            <g key={`port-${port.id}`} className="group cursor-pointer select-none">
              <line
                x1={coords.pier1.x1}
                y1={coords.pier1.y1}
                x2={coords.pier1.x2}
                y2={coords.pier1.y2}
                stroke="#a8a29e"
                strokeWidth="4"
                strokeLinecap="round"
              />
              <line
                x1={coords.pier2.x1}
                y1={coords.pier2.y1}
                x2={coords.pier2.x2}
                y2={coords.pier2.y2}
                stroke="#a8a29e"
                strokeWidth="4"
                strokeLinecap="round"
              />
              <g transform={`translate(${coords.badgeCenter.x}, ${coords.badgeCenter.y})`}>
                <title>{`${port.ratio}:1 harbor: ${PORT_STYLES[port.type].help}`}</title>
                <rect
                  x="-29"
                  y="-21"
                  width="58"
                  height="42"
                  rx="10"
                  fill={PORT_STYLES[port.type].fill}
                  stroke="#0f172a"
                  strokeWidth="2.5"
                  className="drop-shadow-md"
                />
                <text y="-6" textAnchor="middle" dominantBaseline="central" fontSize="18" fontWeight="800" fill={PORT_STYLES[port.type].ink}>
                  {port.ratio}:1
                </text>
                <text y="11" textAnchor="middle" dominantBaseline="central" fontSize="10" fontWeight="700" letterSpacing="0.6" fill={PORT_STYLES[port.type].ink}>
                  {PORT_STYLES[port.type].label}
                </text>
              </g>
            </g>
          );
        })}
      </g>

      {/* Hex Tiles */}
      <g id="hex-layer">
        {hexes.map((hex) => {
          const { x, y } = axialToPixel(hex.q, hex.r, HEX_SIZE);
          const points = getHexCornerPoints(x, y, HEX_SIZE - 2);
          const theme = RESOURCE_THEMES[hex.resource] || RESOURCE_THEMES.desert;
          const isHighYield = hex.rollNumber === 6 || hex.rollNumber === 8;
          const hasRobber = activeTurn?.robberHexId === hex.id;

          return (
            <g key={hex.id}>
              <polygon
                points={points}
                fill={theme.fill}
                stroke={theme.stroke}
                strokeWidth="3.5"
              />

              {hex.rollNumber !== null ? (
                <g opacity={hasRobber ? 0.35 : 1}>
                  <circle cx={x} cy={y} r={27} fill="#fef3c7" stroke="#d97706" strokeWidth="2" />
                  <text
                    x={x}
                    y={y - 4}
                    textAnchor="middle"
                    dominantBaseline="central"
                    fontSize="21"
                    fontWeight="bold"
                    fill={isHighYield ? '#dc2626' : '#1e293b'}
                  >
                    {hex.rollNumber}
                  </text>
                  {/* One dot per way to roll it (out of 36): 6 and 8 have five */}
                  {Array.from({ length: hex.pips }, (_, k) => (
                    <circle
                      key={k}
                      cx={x + (k - (hex.pips - 1) / 2) * 6}
                      cy={y + 14}
                      r={2.1}
                      fill={isHighYield ? '#dc2626' : '#475569'}
                    />
                  ))}
                </g>
              ) : (
                <g>
                  <circle cx={x} cy={y} r={22} fill="#78350f" opacity="0.85" />
                  <text
                    x={x}
                    y={y + 1}
                    textAnchor="middle"
                    dominantBaseline="central"
                    fontSize="12"
                    fontWeight="bold"
                    fill="#fef3c7"
                  >
                    DESERT
                  </text>
                </g>
              )}

              {/* Robber Token */}
              {hasRobber && (
                <g className="transition-all duration-300">
                  <circle cx={x} cy={y} r={22} fill="#18181b" stroke="#e2e8f0" strokeWidth="2.5" />
                  <text
                    x={x}
                    y={y + 1}
                    textAnchor="middle"
                    dominantBaseline="central"
                    fontSize="12"
                    fontWeight="bold"
                    fill="#f8fafc"
                  >
                    ROB
                  </text>
                </g>
              )}
            </g>
          );
        })}
      </g>

      {/* Roads */}
      <g id="road-layer">
        {activeTurn?.roads.map((road) => {
          const edge = geo.edges.get(road.edgeId);
          if (!edge) return null;

          const p1 = vertexMap.get(edge.v1);
          const p2 = vertexMap.get(edge.v2);
          if (!p1 || !p2) return null;

          return (
            <g key={`${road.edgeId}-${road.ownerColor}`}>
              {/* Rim under the road, so every colour (black too) stands out from the tiles */}
              <line x1={p1.x} y1={p1.y} x2={p2.x} y2={p2.y} stroke={PLAYER_EDGE[road.ownerColor] ?? '#0f172a'} strokeWidth="12" strokeLinecap="round" />
              <line
                x1={p1.x}
                y1={p1.y}
                x2={p2.x}
                y2={p2.y}
                stroke={PLAYER_COLORS[road.ownerColor]?.fill || '#ffffff'}
                strokeWidth="8"
                strokeLinecap="round"
              />
            </g>
          );
        })}
      </g>

      {/* Buildings */}
      <g id="building-layer">
        {activeTurn?.buildings.map((b) => {
          const pt = vertexMap.get(b.vertexId);
          if (!pt) return null;
          const color = PLAYER_COLORS[b.ownerColor]?.fill || '#ffffff';
          const edge = PLAYER_EDGE[b.ownerColor] ?? '#0f172a';

          return (
            <g key={`${b.vertexId}-${b.type}`}>
              {b.type === 'settlement' ? (
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r={12}
                  fill={color}
                  stroke={edge}
                  strokeWidth="2.5"
                />
              ) : (
                <rect
                  x={pt.x - 13}
                  y={pt.y - 13}
                  width={26}
                  height={26}
                  rx={4}
                  fill={color}
                  stroke={edge}
                  strokeWidth="2.5"
                />
              )}
            </g>
          );
        })}
      </g>

      {/* Candidate Overlays (on the frame where a reviewed placement was decided) */}
      {candidates && candidates.length > 0 && (
        <g id="candidate-overlay-layer">
          {candidates.map((cand) => {
            const pt = vertexMap.get(cand.vertexId);
            if (!pt) return null;
            const isSelected = selectedCandidate?.vertexId === cand.vertexId;
            const ringColor =
              cand.grade === 'best'
                ? '#10b981'
                : cand.grade === 'good'
                ? '#06b6d4'
                : '#f59e0b';

            return (
              <g
                key={cand.vertexId}
                className="cursor-pointer"
                onClick={() => onSelectVertex(cand.vertexId)}
              >
                {cand.chosen && (
                  <circle cx={pt.x} cy={pt.y} r={29} fill="none" stroke="#f8fafc" strokeWidth="2" strokeDasharray="3 3" />
                )}
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r={isSelected ? 23 : 19}
                  fill="none"
                  stroke={ringColor}
                  strokeWidth={isSelected ? 4 : 2.5}
                  strokeDasharray={cand.isAboutEqual ? '4 3' : undefined}
                  className="animate-pulse"
                />
                <circle cx={pt.x} cy={pt.y} r={12} fill="#0f172a" stroke={ringColor} strokeWidth="2" />
                <text
                  x={pt.x}
                  y={pt.y + 1}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fontSize="13"
                  fontWeight="bold"
                  fill={ringColor}
                >
                  #{cand.rank}
                </text>
              </g>
            );
          })}
        </g>
      )}
    </svg>
  );
}
