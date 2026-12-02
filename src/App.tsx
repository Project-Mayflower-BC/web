import { useState, useEffect, useMemo } from 'react';
import { AppShell } from './components/layout/AppShell';
import type { ViewTab } from './components/layout/AppShell';
import { HomeView } from './views/HomeView';
import { BoardView, HEX_SIZE, type OpeningSummary } from './views/BoardView';
import { SAMPLE_MATCH_TURNS } from './fixtures/sampleMatch';
import { STANDARD_BOARD_HEXES } from './fixtures/boardTopology';
import { useMatch } from './api/useMatch';
import { forgetGame, rememberGame } from './api/recent';
import type { Match } from './api/types';
import { decisionFrames, toGeometry, toHexes, toTurns } from './adapters/engineMatch';

const SAMPLE_STEP_MS = 1500;
const MATCH_STEP_MS = 400; // a real game has one frame per move, so play it faster

function matchIdFromUrl(): string | null {
  return new URLSearchParams(window.location.search).get('match');
}

function setMatchIdInUrl(id: string | null) {
  const url = new URL(window.location.href);
  if (id) url.searchParams.set('match', id);
  else url.searchParams.delete('match');
  window.history.replaceState(null, '', url);
}

function winChanceNote(match: Match | null): string | undefined {
  if (!match) return undefined;
  if (match.options.analysis === 'replay') return 'Replay only. Upload the game again with Full analysis to see win chances.';
  if (match.status === 'failed') return 'The analysis failed, so there are no win chances for this game.';
  if (match.status === 'complete' && !match.review?.winModel) {
    return 'This game was analysed before win chances were added. Upload it again with Full analysis to see them.';
  }
  return 'Win chances will appear here when the analysis finishes.';
}

/** Progress or failure, above the board. Nothing once the game is ready. */
function StatusBanner({ match }: { match: Match }) {
  if (match.status === 'complete') return null;
  if (match.status === 'failed') {
    return (
      <div className="p-3 bg-rose-950/40 border border-rose-500/50 rounded-xl text-xs text-rose-200">
        The {match.error?.stage === 'replay' ? 'replay' : 'analysis'} failed: {match.error?.message}
      </div>
    );
  }
  const text =
    match.status === 'queued'
      ? `Waiting to start${match.queuePosition && match.queuePosition > 1 ? ` (${match.queuePosition - 1} ahead)` : ''}…`
      : match.status === 'replaying'
        ? 'Replaying the game…'
        : 'Analysing the game. Win chances and your opening grades will appear when it finishes.';
  return (
    <div className="p-3 bg-cyan-950/30 border border-cyan-500/40 rounded-xl text-xs text-cyan-200 flex items-center gap-2.5">
      <span className="w-2.5 h-2.5 rounded-full bg-cyan-400 animate-pulse" />
      {text}
    </div>
  );
}

export default function App() {
  const [activeTab, setActiveTab] = useState<ViewTab>(() => (matchIdFromUrl() ? 'game' : 'home'));
  const [currentTurn, setCurrentTurn] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [matchId, setMatchId] = useState<string | null>(matchIdFromUrl);
  const [openedMatch, setOpenedMatch] = useState<Match | null>(null);
  const [sampleOpen, setSampleOpen] = useState(false);

  const { match, frames, error } = useMatch(matchId, openedMatch);

  // Everything the game page draws, from the API when a game is open, else the sample.
  const view = useMemo(() => {
    if (!match?.board || !frames) return null;
    const decisions = decisionFrames(match, frames);
    const frameOf = new Map([...decisions].map(([frame, p]) => [p.order, frame]));
    const opening: OpeningSummary[] = (match.review?.openingReview ?? []).map((p) => ({
      order: p.order,
      grade: p.evaluation.moveGrade,
      winProbability: p.evaluation.winProbability,
      deltaEV: p.evaluation.deltaEV,
      frame: frameOf.get(p.order),
    }));
    const notes = [
      ...(match.replay?.notes ?? []),
      ...(match.review?.notes ?? []),
      ...(match.replay?.issues ?? []).map((i) => (i.frame !== null ? `Move ${i.frame}: ${i.text}` : i.text)),
    ];
    return {
      hexes: toHexes(match.board),
      geometry: toGeometry(match.board, HEX_SIZE),
      turns: toTurns(match, frames),
      opening,
      notes,
    };
  }, [match, frames]);

  // Remember games opened in this browser (the only list of games there is, until profiles).
  useEffect(() => {
    if (!match) return;
    rememberGame({
      id: match.id,
      label: match.players.map((p) => p.name).join(', ') || match.source,
      createdAt: match.createdAt,
    });
  }, [match?.id, match?.players.length]); // eslint-disable-line react-hooks/exhaustive-deps

  // A remembered game the server no longer has: drop it from the list.
  useEffect(() => {
    if (matchId && error?.status === 404) forgetGame(matchId);
  }, [matchId, error]);

  const turns = view?.turns ?? SAMPLE_MATCH_TURNS;
  const turn = Math.min(currentTurn, turns.length - 1);

  // Global playback timer
  useEffect(() => {
    if (!isPlaying) return;
    const interval = setInterval(() => {
      setCurrentTurn((prev) => {
        if (prev >= turns.length - 1) {
          setIsPlaying(false);
          return prev;
        }
        return prev + 1;
      });
    }, view ? MATCH_STEP_MS : SAMPLE_STEP_MS);
    return () => clearInterval(interval);
  }, [isPlaying, turns.length, view]);

  const openMatch = (m: Match) => {
    setIsPlaying(false);
    setCurrentTurn(0);
    setOpenedMatch(m);
    setMatchId(m.id);
    setMatchIdInUrl(m.id);
    setSampleOpen(false);
    setActiveTab('game');
  };

  const openRecent = (id: string) => {
    setIsPlaying(false);
    setCurrentTurn(0);
    setOpenedMatch(null);
    setMatchId(id);
    setMatchIdInUrl(id);
    setSampleOpen(false);
    setActiveTab('game');
  };

  const openSample = () => {
    setIsPlaying(false);
    setCurrentTurn(0);
    setOpenedMatch(null);
    setMatchId(null);
    setMatchIdInUrl(null);
    setSampleOpen(true);
    setActiveTab('game');
  };

  const closeGame = () => {
    setIsPlaying(false);
    setCurrentTurn(0);
    setOpenedMatch(null);
    setMatchId(null);
    setMatchIdInUrl(null);
    setSampleOpen(false);
    setActiveTab('home');
  };

  const gameContent = () => {
    if (matchId && !view) {
      // A game is open but its replay isn't here yet.
      return (
        <div className="max-w-2xl mx-auto space-y-4 pt-6">
          {match && <StatusBanner match={match} />}
          {error && (
            <div className="p-3 bg-rose-950/40 border border-rose-500/50 rounded-xl text-xs text-rose-200">{error.message}</div>
          )}
          {!match && !error && <p className="text-sm text-slate-400">Loading the game…</p>}
          <button onClick={closeGame} className="px-3 py-1 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold rounded-lg border border-slate-700">
            Back to home
          </button>
        </div>
      );
    }
    return (
      <BoardView
        turns={turns}
        hexes={view?.hexes ?? STANDARD_BOARD_HEXES}
        geometry={view?.geometry}
        title={match ? match.players.map((p) => p.name).join(' · ') || match.source : undefined}
        subtitle={match ? `${new Date(match.createdAt).toLocaleString()} · ${match.source}` : 'Built-in example: upload your own game from Home'}
        banner={match ? <StatusBanner match={match} /> : undefined}
        winChanceNote={winChanceNote(match)}
        focusSeat={match?.review?.seat ?? match?.recordingSeat}
        opening={view?.opening}
        notes={view?.notes}
        currentTurn={turn}
        isPlaying={isPlaying}
        onTurnChange={(move) => {
          setIsPlaying(false); // a jump takes over from autoplay
          setCurrentTurn(move);
        }}
        onTogglePlay={() => setIsPlaying((prev) => !prev)}
        onResetToHome={closeGame}
      />
    );
  };

  return (
    <AppShell activeTab={activeTab} onSelectTab={setActiveTab} hasGame={Boolean(matchId) || sampleOpen}>
      {activeTab === 'home' && <HomeView onOpenMatch={openMatch} onOpenRecent={openRecent} onOpenSample={openSample} />}
      {activeTab === 'game' && gameContent()}
    </AppShell>
  );
}
