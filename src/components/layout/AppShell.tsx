import React from 'react';

export type ViewTab = 'home' | 'game';

interface AppShellProps {
  activeTab: ViewTab;
  onSelectTab: (tab: ViewTab) => void;
  /** Whether a game (uploaded or the sample) is open, so the Game tab has something to show. */
  hasGame: boolean;
  children: React.ReactNode;
}

export function AppShell({ activeTab, onSelectTab, hasGame, children }: AppShellProps) {
  const tab = (id: ViewTab, label: string) => (
    <button
      onClick={() => onSelectTab(id)}
      aria-current={activeTab === id ? 'page' : undefined}
      className={`px-3 py-1.5 rounded-md text-xs font-semibold transition ${
        activeTab === id ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-white'
      }`}
    >
      {label}
    </button>
  );

  return (
    <div className={`min-h-screen flex flex-col bg-slate-950 text-slate-100 ${activeTab === 'game' ? 'xl:h-screen' : ''}`}>
      <header className="flex items-center justify-between px-6 py-3 bg-slate-900 border-b border-slate-800">
        <button onClick={() => onSelectTab('home')} className="flex items-baseline gap-3">
          <span className="text-base font-extrabold tracking-wider text-amber-500 uppercase">Mayflower</span>
          <span className="text-sm font-medium text-slate-400">Catan game review</span>
        </button>

        <div className="flex items-center gap-3">
          <nav className="flex gap-1.5 bg-slate-950 p-1 rounded-lg border border-slate-800">
            {tab('home', 'Home')}
            {hasGame && tab('game', 'Game')}
          </nav>

          {/* Placeholder for accounts (saved replays per user, settings). Does nothing yet. */}
          <button
            type="button"
            aria-label="Profile (coming soon)"
            title="Profiles are coming soon"
            className="w-9 h-9 flex items-center justify-center rounded-full bg-slate-800 border border-slate-700 text-slate-300 hover:text-white hover:border-slate-500 transition"
          >
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <circle cx="12" cy="8" r="4" />
              <path d="M4 21c0-4 3.6-7 8-7s8 3 8 7" />
            </svg>
          </button>
        </div>
      </header>

      <main className={`flex-1 w-full mx-auto ${activeTab === 'game' ? 'max-w-[2200px] p-4 xl:min-h-0 xl:py-3' : 'max-w-6xl p-4 sm:p-6'}`}>{children}</main>
    </div>
  );
}
