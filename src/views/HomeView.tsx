import { useState, useRef, type DragEvent, type ChangeEvent } from 'react';
import { ApiError, uploadMatch } from '../api/client';
import { loadRecentGames, type RecentGame } from '../api/recent';
import type { AnalysisMode, Match } from '../api/types';
import { precheckRecording } from '../api/precheck';

interface HomeViewProps {
  /** A game was uploaded (queued). */
  onOpenMatch: (match: Match) => void;
  /** A game from this browser's recent list. */
  onOpenRecent: (id: string) => void;
  onOpenSample: () => void;
}

const MODES: { mode: AnalysisMode; label: string; hint: string }[] = [
  { mode: 'full', label: 'Full analysis', hint: 'Replay, win chances for every move, and your opening graded.' },
  { mode: 'replay', label: 'Replay only', hint: 'Just step through the game.' },
];

export function HomeView({ onOpenMatch, onOpenRecent, onOpenSample }: HomeViewProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [recent] = useState<RecentGame[]>(loadRecentGames);
  const [analysis, setAnalysis] = useState<AnalysisMode>('full');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const processFile = async (file: File) => {
    setErrorMessage(null);
    const problem = await precheckRecording(file);
    if (problem) {
      setErrorMessage(problem);
      return;
    }
    setIsUploading(true);
    try {
      onOpenMatch(await uploadMatch(file, { analysis }));
    } catch (err) {
      setErrorMessage(err instanceof ApiError ? err.message : 'The upload failed.');
    } finally {
      setIsUploading(false);
    }
  };

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = async (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) await processFile(file);
  };

  const handleFileInputChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ''; // so picking the same file again still triggers a change
    if (file) await processFile(file);
  };

  const hint = MODES.find((m) => m.mode === analysis)?.hint;

  return (
    <div className="max-w-2xl mx-auto space-y-8 pt-6">
      <div className="text-center space-y-2">
        <h1 className="text-3xl font-bold text-white">Review a Catan game</h1>
        <p className="text-sm text-slate-400">
          Upload a game recorded with the Colonist Collector. You'll get a move-by-move replay with each player's chance of winning.
        </p>
      </div>

      <div className="space-y-3">
        <div
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          onClick={() => !isUploading && fileInputRef.current?.click()}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && fileInputRef.current?.click()}
          className={`px-8 py-12 border-2 border-dashed rounded-2xl text-center cursor-pointer transition outline-none focus-visible:border-cyan-400 ${
            isDragging ? 'border-cyan-400 bg-cyan-950/30' : 'border-slate-700 hover:border-cyan-500/60 bg-slate-900/40'
          }`}
        >
          <input ref={fileInputRef} type="file" accept=".json" onChange={handleFileInputChange} className="hidden" />
          <p className="text-base font-semibold text-white">
            {isUploading ? 'Uploading…' : 'Drop a game file here'}
          </p>
          <p className="text-sm text-slate-400 mt-1">
            or <span className="text-cyan-400 underline">browse</span> for the .json file
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3 text-xs">
          <div role="radiogroup" aria-label="Analysis" className="flex gap-1 bg-slate-950 p-1 rounded-lg border border-slate-800">
            {MODES.map(({ mode, label }) => (
              <button
                key={mode}
                role="radio"
                aria-checked={analysis === mode}
                onClick={() => setAnalysis(mode)}
                className={`px-3 py-1.5 rounded-md font-semibold transition ${
                  analysis === mode ? 'bg-cyan-600 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <span className="text-slate-500">{hint}</span>
        </div>

        {errorMessage && (
          <div className="p-3.5 bg-rose-950/40 border border-rose-500/50 rounded-xl flex items-center justify-between text-xs text-rose-300">
            <span>{errorMessage}</span>
            <button onClick={() => setErrorMessage(null)} className="text-rose-400 hover:text-rose-200 font-bold ml-4" aria-label="Dismiss">
              ✕
            </button>
          </div>
        )}
      </div>

      {recent.length > 0 && (
        <div className="space-y-2">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">Recent games</h2>
            <span className="text-[11px] text-slate-500">Uploaded from this browser · only you can see them</span>
          </div>
          <div className="divide-y divide-slate-800 border border-slate-800 rounded-xl overflow-hidden">
            {recent.map((g) => (
              <button
                key={g.id}
                onClick={() => onOpenRecent(g.id)}
                className="w-full flex items-center justify-between gap-3 px-4 py-2.5 bg-slate-900/40 hover:bg-slate-800/60 text-left text-xs transition"
              >
                <span className="text-slate-200 min-w-0 truncate">{g.label}</span>
                <span className="text-slate-500 flex-shrink-0">{new Date(g.createdAt).toLocaleString()}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      <p className="text-center text-xs text-slate-500">
        No game file handy?{' '}
        <button onClick={onOpenSample} className="text-cyan-400 hover:text-cyan-300 underline">
          Look around a sample game
        </button>
      </p>
    </div>
  );
}
