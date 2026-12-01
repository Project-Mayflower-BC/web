import { useState, useRef, type DragEvent, type ChangeEvent } from 'react';
import { parseColonistExport } from '../utils/colonistAdapter';
import type { ParsedReplaySession } from '../types/replay'

interface HomeViewProps {
  onNavigate: (tab: 'board' | 'review') => void;
  onMatchLoaded: (session: ParsedReplaySession) => void;
}

export function HomeView({ onNavigate, onMatchLoaded }: HomeViewProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const processFile = async (file: File) => {
    setErrorMessage(null);

    if (!file.name.endsWith('.json')) {
      setErrorMessage('Please upload a valid .json recording file.');
      return;
    }

    try {
      const text = await file.text();
      const rawJson = JSON.parse(text);
      const session = parseColonistExport(rawJson);

      if (!session.turns || session.turns.length === 0) {
        throw new Error('No turns could be extracted from this recording.');
      }

      onMatchLoaded(session);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to parse match JSON';
      setErrorMessage(message);
    }
  };

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  };

  const handleDragLeave = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = async (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);

    const file = e.dataTransfer.files?.[0];
    if (file) {
      await processFile(file);
    }
  };

  const handleFileInputChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      await processFile(file);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Strip */}
      <div className="border-b border-slate-800 pb-4">
        <h2 className="text-2xl font-bold text-white">Demo Hub and Match Selector</h2>
        <p className="text-sm text-slate-400 mt-1">
          Explore post-game strategy diagnostics and board state replays.
        </p>
      </div>

      {/* Previews / Quick Launch Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div 
          onClick={() => onNavigate('board')}
          className="p-6 bg-slate-900/60 border border-slate-800 hover:border-cyan-500/50 rounded-xl cursor-pointer transition shadow-lg group"
        >
          <span className="text-xs font-semibold uppercase tracking-wider text-cyan-400">UI-03 Preview</span>
          <h3 className="text-lg font-bold text-white mt-1 group-hover:text-cyan-300 transition">
            Interactive Board Viewer
          </h3>
          <p className="text-xs text-slate-300 mt-2">
            View 2D board geometry, player piece distribution, and turn snapshots.
          </p>
          <button className="mt-4 px-3 py-1.5 bg-cyan-600 hover:bg-cyan-500 text-xs font-semibold rounded text-white transition">
            Launch Board &rarr;
          </button>
        </div>

        <div 
          onClick={() => onNavigate('review')}
          className="p-6 bg-slate-900/60 border border-slate-800 hover:border-emerald-500/50 rounded-xl cursor-pointer transition shadow-lg group"
        >
          <span className="text-xs font-semibold uppercase tracking-wider text-emerald-400">UI-04 / UI-05 Preview</span>
          <h3 className="text-lg font-bold text-white mt-1 group-hover:text-emerald-300 transition">
            Game Review and Diagnostics
          </h3>
          <p className="text-xs text-slate-300 mt-2">
            Inspect turn-zero opening EV analysis, blunder flags, and candidate rankings.
          </p>
          <button className="mt-4 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold rounded text-white transition">
            Launch Review &rarr;
          </button>
        </div>
      </div>

      {/* UI-02 Upload Dropzone Card */}
      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={() => fileInputRef.current?.click()}
        className={`p-8 border-2 border-dashed rounded-xl text-center cursor-pointer transition ${
          isDragging
            ? 'border-cyan-400 bg-cyan-950/30'
            : 'border-slate-700 hover:border-cyan-500/60 bg-slate-900/40'
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept=".json"
          onChange={handleFileInputChange}
          className="hidden"
        />

        <div className="space-y-2">
          <p className="text-sm font-semibold text-white">
            Upload Session JSON Dropzone
          </p>
          <p className="text-xs text-slate-400">
            Drag and drop a Colonist recording here, or <span className="text-cyan-400 underline">browse files</span>
          </p>
          <span className="inline-block mt-2 px-2.5 py-1 text-[11px] font-semibold bg-slate-800 text-cyan-400 rounded-full border border-cyan-500/30">
            colonist-session-collector/v1 (.json)
          </span>
        </div>
      </div>

      {/* Error Feedback Alert */}
      {errorMessage && (
        <div className="p-3.5 bg-rose-950/40 border border-rose-500/50 rounded-xl flex items-center justify-between text-xs text-rose-300">
          <span>{errorMessage}</span>
          <button
            onClick={() => setErrorMessage(null)}
            className="text-rose-400 hover:text-rose-200 font-bold ml-4"
          >
            ✕
          </button>
        </div>
      )}

      {/* Evaluator Bypass Section */}
      <div className="flex items-center justify-between p-4 bg-slate-900/40 border border-slate-800 rounded-xl text-xs">
        <span className="text-slate-400">
          Testing without a match export file?
        </span>
        <button
          onClick={() => onNavigate('board')}
          className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 font-medium rounded-lg border border-slate-700 transition"
        >
          Explore Sample Match &rarr;
        </button>
      </div>
    </div>
  );
}