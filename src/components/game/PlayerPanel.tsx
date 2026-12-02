import type { PlayerSummary } from '../../types/replay';
import { swatch } from '../../theme/players';

const RESOURCES = [
  { key: 'brick', label: 'Brick', short: 'Br' },
  { key: 'wood', label: 'Wood', short: 'Wd' },
  { key: 'sheep', label: 'Sheep', short: 'Sh' },
  { key: 'wheat', label: 'Wheat', short: 'Wh' },
  { key: 'ore', label: 'Ore', short: 'Or' },
] as const;

const DEV_PLAYED = [
  { key: 'knight', label: 'Knight' },
  { key: 'roadBuilding', label: 'Road Building' },
  { key: 'yearOfPlenty', label: 'Year of Plenty' },
  { key: 'monopoly', label: 'Monopoly' },
] as const;

interface PlayerPanelProps {
  players: PlayerSummary[];
  /** The seat whose move this is. */
  activeSeat: number | null;
  /** Per seat, when a full analysis has run. */
  winChance?: number[];
}

function Stat({ label, value, title }: { label: string; value: string | number; title?: string }) {
  return (
    <div className="flex flex-col" title={title}>
      <span className="text-[10px] uppercase tracking-wider text-slate-500">{label}</span>
      <span className="text-sm font-semibold text-slate-100 tabular-nums">{value}</span>
    </div>
  );
}

function Badge({ children }: { children: string }) {
  return (
    <span className="text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30">
      {children}
    </span>
  );
}

/** Everything public about each player at this move (plus your own hand). */
export function PlayerPanel({ players, activeSeat, winChance }: PlayerPanelProps) {
  return (
    <div className="space-y-2.5">
      {players.map((p) => {
        const active = p.seatId === activeSeat;
        const played = p.devPlayed;
        const playedTotal = played ? played.knight + played.roadBuilding + played.yearOfPlenty + played.monopoly : 0;
        const chance = winChance?.[p.seatId];
        return (
          <div
            key={p.seatId}
            className={`p-3 rounded-xl border transition ${
              active ? 'border-cyan-500/60 bg-cyan-950/20' : 'border-slate-800 bg-slate-900/60'
            }`}
          >
            {/* Name, points */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="w-3 h-3 rounded-full flex-shrink-0" style={swatch(p.color)} />
                <span className="text-sm font-semibold text-white truncate">{p.name}</span>
                {p.isYou && <span className="text-[10px] text-slate-400 flex-shrink-0">(you)</span>}
                {active && (
                  <span className="text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-cyan-500/20 text-cyan-300 flex-shrink-0">
                    To move
                  </span>
                )}
              </div>
              <div className="text-right flex-shrink-0" title={p.vpExact ? 'Victory points, including hidden victory-point cards' : 'Victory points everyone can see'}>
                <span className="text-xl font-bold text-white tabular-nums">{p.victoryPoints}</span>
                <span className="text-[10px] text-slate-500 ml-1">VP</span>
              </div>
            </div>

            {chance !== undefined && (
              <div className="mt-2 flex items-center gap-2" title="Chance of winning from this position">
                <div className="flex-1 h-1.5 rounded-full bg-slate-800 overflow-hidden">
                  <div className="h-full rounded-full" style={{ width: `${chance * 100}%`, ...swatch(p.color), transition: 'width 300ms ease' }} />
                </div>
                <span className="text-xs text-slate-300 tabular-nums w-9 text-right">{Math.round(chance * 100)}%</span>
              </div>
            )}

            {/* Cards and pieces */}
            <div className="mt-2.5 grid grid-cols-4 gap-2">
              <Stat label="Cards" value={p.totalCards} title="Resource cards in hand" />
              {p.devCards !== undefined && <Stat label="Dev" value={p.devCards} title="Development cards held, not yet played" />}
              {p.roadLength !== undefined && <Stat label="Road" value={p.roadLength} title="Longest continuous road" />}
              {played && <Stat label="Knights" value={played.knight} title="Knights played (largest army needs 3+)" />}
            </div>

            {/* Your exact hand */}
            {p.hand && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {RESOURCES.map((r, i) => (
                  <span
                    key={r.key}
                    title={r.label}
                    className={`text-[11px] px-1.5 py-0.5 rounded border tabular-nums ${
                      (p.hand?.[i] ?? 0) > 0 ? 'border-slate-600 text-slate-200' : 'border-slate-800 text-slate-600'
                    }`}
                  >
                    {r.short} {p.hand?.[i] ?? 0}
                  </span>
                ))}
              </div>
            )}

            {/* Dev cards played, awards */}
            {(playedTotal > 0 || p.longestRoad || p.largestArmy) && (
              <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-400">
                {p.longestRoad && <Badge>Longest road</Badge>}
                {p.largestArmy && <Badge>Largest army</Badge>}
                {playedTotal > 0 && played && (
                  <span>
                    Played:{' '}
                    {DEV_PLAYED.filter((d) => played[d.key] > 0)
                      .map((d) => `${played[d.key]} ${d.label}`)
                      .join(', ')}
                  </span>
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
