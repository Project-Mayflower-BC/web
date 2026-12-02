import { useMemo, useState, type ReactNode } from 'react';
import { TimelineDock } from '../components/layout/TimelineDock';
import { WinChanceBar } from '../components/charts/WinChanceBar';
import { WinChanceChart } from '../components/charts/WinChanceChart';
import { BoardCanvas, HEX_SIZE } from '../components/game/BoardCanvas';
import { PlayerPanel } from '../components/game/PlayerPanel';
import { GameLog } from '../components/game/GameLog';
import { STANDARD_BOARD_HEXES, STANDARD_PORTS } from '../fixtures/boardTopology';
import { fixtureGeometry, formatSignedPercent, type BoardGeometry } from '../adapters/engineMatch';
import type { ReplayTurn } from '../types/replay';
import { GRADE_STYLES } from '../theme/grades';
import type { HexDefinition, MoveGrade } from '../types/game';

export { HEX_SIZE };

/** One reviewed setup settlement, for the "Your opening" panel. */
export interface OpeningSummary {
  order: number;
  grade: MoveGrade;
  winProbability: number;
  deltaEV: number;
  /** The move it was decided on, to jump there. */
  frame?: number;
}

export interface BoardViewProps {
  turns: ReplayTurn[];
  hexes?: HexDefinition[];
  /** Vertex/edge/port positions keyed by the ids pieces use. Default: the sample board's. */
  geometry?: BoardGeometry;
  title?: string;
  subtitle?: string;
  opening?: OpeningSummary[];
  /** Replay warnings and notes, shown folded away under the log. */
  notes?: string[];
  /** Shown above the board, e.g. analysis progress. */
  banner?: ReactNode;
  /** The seat the review is for (the player who recorded the game): emphasised in the win-chance graph. */
  focusSeat?: number | null;
  /** Shown where the win-chance graph goes when the turns carry no win chances (e.g. replay only). */
  winChanceNote?: string;
  currentTurn: number;
  isPlaying: boolean;
  onTurnChange: (turn: number) => void;
  onTogglePlay: () => void;
  onResetToHome: () => void;
}

function Panel({ title, children, className = '' }: { title?: string; children: ReactNode; className?: string }) {
  return (
    <section className={`bg-slate-900/60 border border-slate-800 rounded-xl p-3 space-y-2 ${className}`}>
      {title && <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">{title}</h3>}
      {children}
    </section>
  );
}

export function BoardView({
  turns,
  hexes = STANDARD_BOARD_HEXES,
  geometry,
  title = 'Sample game',
  subtitle,
  opening,
  notes,
  banner,
  winChanceNote,
  focusSeat,
  currentTurn,
  isPlaying,
  onTurnChange,
  onTogglePlay,
  onResetToHome,
}: BoardViewProps) {
  const activeTurn = turns[currentTurn] || turns[0];
  const candidates = activeTurn?.openingCandidates;

  const [selectedVertex, setSelectedVertex] = useState<number | null>(null);
  const selectedCandidate =
    candidates?.find((c) => c.vertexId === selectedVertex) ?? candidates?.find((c) => c.chosen) ?? candidates?.[0] ?? null;

  const geo = useMemo(() => geometry ?? fixtureGeometry(hexes, STANDARD_PORTS, HEX_SIZE), [geometry, hexes]);

  // Win chances come with a full analysis: one per player per move.
  const winSeries = useMemo(
    () => (turns.length > 0 && turns.every((t) => t.winChance) ? turns.map((t) => t.winChance as number[]) : null),
    [turns]
  );
  const turnOf = useMemo(() => turns.map((t) => t.turnIndex), [turns]);
  const players = activeTurn?.playerSummaries ?? [];
  const activeSeat = players.find((p) => p.color === activeTurn?.activeColor)?.seatId ?? null;

  return (
    <div className="w-full flex flex-col gap-3 xl:h-full xl:min-h-0">
      {/* Title */}
      <div className="flex justify-between items-center gap-4">
        <div className="min-w-0">
          <h2 className="text-lg font-bold text-white tracking-tight truncate">{title}</h2>
          {subtitle && <p className="text-xs text-slate-400 truncate">{subtitle}</p>}
        </div>
        <button
          onClick={onResetToHome}
          className="flex-shrink-0 px-3 py-1 bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white text-xs font-semibold rounded-lg border border-slate-700 transition"
        >
          New game
        </button>
      </div>

      {banner}

      {/*
        Wide screens: players | board, scrubber, graph | this move, game log.
        Narrower: one column, board first.
      */}
      <div className="grid gap-4 grid-cols-1 xl:grid-cols-[300px_minmax(0,1fr)_360px] 2xl:grid-cols-[340px_minmax(0,1fr)_420px] xl:grid-rows-[minmax(0,1fr)] xl:flex-1 xl:min-h-0">
        {/* CENTRE: board, timeline, win chance (first on small screens) */}
        <div className="flex flex-col gap-3 min-w-0 xl:min-h-0 xl:col-start-2 xl:row-start-1">
          <div className="flex items-stretch gap-3 bg-slate-900/60 border border-slate-800 rounded-2xl p-3 h-[70vh] min-h-[360px] xl:h-auto xl:min-h-0 xl:flex-1">
            {winSeries && activeTurn && (
              <WinChanceBar chances={winSeries[currentTurn] ?? winSeries[0]} players={players} />
            )}
            <div className="flex-1 min-w-0 min-h-0">
              <BoardCanvas
                hexes={hexes}
                geo={geo}
                activeTurn={activeTurn}
                candidates={candidates}
                selectedCandidate={selectedCandidate}
                onSelectVertex={setSelectedVertex}
              />
            </div>
          </div>

          <TimelineDock
            turns={turns}
            currentTurn={currentTurn}
            focusSeat={focusSeat}
            isPlaying={isPlaying}
            onTurnChange={onTurnChange}
            onTogglePlay={onTogglePlay}
          />

          {winSeries && activeTurn ? (
            <WinChanceChart
              series={winSeries}
              players={players}
              turnOf={turnOf}
              current={currentTurn}
              onSeek={onTurnChange}
              focusSeat={focusSeat}
            />
          ) : (
            winChanceNote && (
              <div className="w-full bg-slate-900/50 border border-dashed border-slate-800 rounded-xl px-4 py-4 text-center text-xs text-slate-500">
                {winChanceNote}
              </div>
            )
          )}
        </div>

        {/* LEFT: players and the opening */}
        <div className="space-y-3 xl:col-start-1 xl:row-start-1 xl:min-h-0 xl:overflow-y-auto xl:pr-1">
          <Panel title="Players">
            <PlayerPanel players={players} activeSeat={activeSeat} winChance={winSeries?.[currentTurn]} />
          </Panel>

          {opening && opening.length > 0 && (
            <Panel title="Your opening">
              {opening.map((o) => (
                <button
                  key={o.order}
                  disabled={o.frame === undefined}
                  onClick={() => o.frame !== undefined && onTurnChange(o.frame)}
                  className={`w-full flex items-center justify-between gap-3 p-2.5 rounded-lg border text-left text-xs transition ${
                    o.frame !== undefined && o.frame === currentTurn
                      ? 'border-cyan-500/60 bg-cyan-950/20'
                      : 'border-slate-800 bg-slate-950/50 hover:border-slate-700'
                  }`}
                >
                  <span className="text-slate-200 font-semibold">Settlement {o.order}</span>
                  <span className="flex items-center gap-2">
                    <span className="font-mono text-slate-400">
                      {(o.winProbability * 100).toFixed(0)}% · {formatSignedPercent(o.deltaEV)}
                    </span>
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded border ${GRADE_STYLES[o.grade].badge}`}>
                      {GRADE_STYLES[o.grade].label}
                    </span>
                  </span>
                </button>
              ))}
              <p className="text-[11px] text-slate-500">Click one to see the ranked options on the board.</p>
            </Panel>
          )}
        </div>

        {/* RIGHT: this move, placement options, game log */}
        <div className="flex flex-col gap-3 min-h-0 xl:col-start-3 xl:row-start-1">
          <Panel>
            <div className="flex justify-between items-center gap-2">
              <span className="text-sm font-bold text-white">
                {activeTurn && activeTurn.turnIndex > 0 ? `Turn ${activeTurn.turnIndex}` : 'Setup'}
                <span className="ml-2 text-[11px] font-normal text-slate-500">move {currentTurn} of {turns.length - 1}</span>
              </span>
              {activeTurn?.diceRoll && (
                <span className="text-xs font-mono font-semibold px-2 py-0.5 rounded bg-slate-950 border border-slate-800 text-amber-300 whitespace-nowrap">
                  Rolled {activeTurn.diceRoll[0] + activeTurn.diceRoll[1]}
                </span>
              )}
            </div>
            <p className="text-sm text-slate-200 leading-relaxed">{activeTurn?.actionDescription}</p>
          </Panel>

          {/* On the move a reviewed settlement was decided: the grade and the ranked options */}
          {activeTurn?.evaluation && (
            <Panel>
              <div className="flex items-center gap-2">
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded border ${GRADE_STYLES[activeTurn.evaluation.moveGrade].badge}`}>
                  {GRADE_STYLES[activeTurn.evaluation.moveGrade].label}
                </span>
                <span className="text-xs text-slate-400">
                  Your pick, {formatSignedPercent(activeTurn.evaluation.deltaEV)} vs the top option
                </span>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">{activeTurn.evaluation.adviceSummary}</p>
            </Panel>
          )}
          {candidates && candidates.length > 0 && selectedCandidate && (
            <Panel title="Placement options">
              <div className="flex justify-between items-center gap-2 text-xs">
                <span className="font-bold text-white">
                  #{selectedCandidate.rank} of {candidates.length}
                  {selectedCandidate.chosen && <span className="text-amber-300 font-normal"> · your pick</span>}
                </span>
                <span className="font-mono text-cyan-300">
                  {(selectedCandidate.winProbability * 100).toFixed(1)}% ({formatSignedPercent(selectedCandidate.deltaEV)})
                </span>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">{selectedCandidate.annotation}</p>
              <p className="text-[11px] text-slate-500">Click a ringed corner on the board to compare.</p>
            </Panel>
          )}

          <div className="h-[420px] xl:h-auto xl:flex-1 xl:min-h-0">
            <GameLog turns={turns} current={currentTurn} players={players} onSeek={onTurnChange} />
          </div>

          {notes && notes.length > 0 && (
            <details className="text-xs text-slate-400 px-1">
              <summary className="cursor-pointer select-none">Replay notes ({notes.length})</summary>
              <ul className="mt-2 space-y-1 list-disc pl-4 max-h-40 overflow-y-auto">
                {notes.map((n, i) => (
                  <li key={i}>{n}</li>
                ))}
              </ul>
            </details>
          )}
        </div>
      </div>
    </div>
  );
}
