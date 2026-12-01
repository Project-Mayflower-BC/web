import { useState, useEffect } from 'react';
import { AppShell } from './components/layout/AppShell';
import type { ViewTab } from './components/layout/AppShell';
import { HomeView } from './views/HomeView';
import { BoardView } from './views/BoardView';
import { ReviewView } from './views/ReviewView';
import { SAMPLE_MATCH_TURNS } from './fixtures/sampleMatch';
import { STANDARD_BOARD_HEXES } from './fixtures/boardTopology';
import type { ReplayTurn, ParsedReplaySession } from './types/replay';
import type { HexDefinition } from './types/game';

export default function App() {
  const [activeTab, setActiveTab] = useState<ViewTab>('hub');
  const [currentTurn, setCurrentTurn] = useState<number>(0);
  const [turns, setTurns] = useState<ReplayTurn[]>(SAMPLE_MATCH_TURNS);
  const [hexes, setHexes] = useState<HexDefinition[]>(STANDARD_BOARD_HEXES);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);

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
    }, 1500);

    return () => clearInterval(interval);
  }, [isPlaying, turns.length]);

  const handleMatchLoaded = (session: ParsedReplaySession) => {
    setIsPlaying(false);
    setTurns(session.turns);
    if (session.hexes && session.hexes.length > 0) {
      setHexes(session.hexes);
    }
    setCurrentTurn(0);
    setActiveTab('board');
  };

  const handleTurnChange = (turn: number) => {
    setCurrentTurn(turn);
  };

  const handleTogglePlay = () => {
    setIsPlaying((prev) => !prev);
  };

  return (
    <AppShell activeTab={activeTab} onSelectTab={setActiveTab}>
      {activeTab === 'hub' && (
        <HomeView
          onNavigate={setActiveTab}
          onMatchLoaded={handleMatchLoaded}
        />
      )}
      {activeTab === 'board' && (
        <BoardView
          turns={turns}
          hexes={hexes}
          currentTurn={currentTurn}
          isPlaying={isPlaying}
          onTurnChange={handleTurnChange}
          onTogglePlay={handleTogglePlay}
          onOpenReview={() => setActiveTab('review')}
          onResetToHome={() => {
            setIsPlaying(false);
            setTurns(SAMPLE_MATCH_TURNS);
            setHexes(STANDARD_BOARD_HEXES);
            setActiveTab('hub');
          }}
        />
      )}
      {activeTab === 'review' && (
        <ReviewView
          currentTurn={currentTurn}
          onTurnChange={handleTurnChange}
          onInspectBoard={() => setActiveTab('board')}
        />
      )}
    </AppShell>
  );
}