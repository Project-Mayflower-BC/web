import { useEffect, useMemo, useRef, useState } from 'react';
import type { PlayerSummary, ReplayTurn } from '../../types/replay';
import { swatch } from '../../theme/players';

// Only what changes the game. Resource gains, discards, trade offers and replies, bank trades and
// turn markers are left out: they are most of the raw log and drown out what matters.
const SHOWN_KINDS = new Set([
  'roll', 'build', 'buy_dev', 'play_dev', 'monopoly', 'robber', 'trade',
  'longest_road', 'largest_army', 'win',
]);
const PAGE = 60; // turns shown before "show older"
const FOLLOW_SLACK = 24; // px away from the current turn that still counts as "following"

type Item =
  | { type: 'event'; key: string; move: number; text: string; kind: string }
  | { type: 'chat'; key: string; move: number; seat: number | null; text: string };

interface TurnGroup {
  key: string;
  turn: number;
  seat: number | null;
  items: Item[];
}

interface GameLogProps {
  turns: ReplayTurn[];
  current: number;
  players: PlayerSummary[];
  onSeek: (move: number) => void;
}

/**
 * The game so far, in order (turn 1, 2, 3… going down). The current turn is scrolled to the top of
 * the box, so earlier turns are above it: scroll up for history.
 */
export function GameLog({ turns, current, players, onSeek }: GameLogProps) {
  const [chatOnly, setChatOnly] = useState(false);
  const [limit, setLimit] = useState(PAGE);
  const [following, setFollowing] = useState(true);
  const scroller = useRef<HTMLDivElement>(null);
  const currentGroup = useRef<HTMLDivElement>(null);

  // Whose turn each turn number is: the player to move at its first move (a chat or an answer to
  // an offer mid-turn is someone else's move, but not their turn).
  const turnOwner = useMemo(() => {
    const owner = new Map<number, number | null>();
    for (const t of turns) {
      if (!owner.has(t.turnIndex)) owner.set(t.turnIndex, t.playerSummaries.find((p) => p.color === t.activeColor)?.seatId ?? null);
    }
    return owner;
  }, [turns]);

  const groups = useMemo(() => {
    const out: TurnGroup[] = [];
    let open: TurnGroup | null = null;
    for (let i = 0; i <= Math.min(current, turns.length - 1); i++) {
      const t = turns[i];
      const events = t.events ?? (i > 0 ? [{ kind: 'move', text: t.actionDescription }] : []);
      const shown = chatOnly ? [] : events.filter((e) => e.kind === 'move' || SHOWN_KINDS.has(e.kind));
      const items: Item[] = [
        ...shown.map((e, k): Item => ({ type: 'event', key: `e${i}-${k}`, move: i, text: e.text, kind: e.kind })),
        ...(t.chat ?? []).map((c, k): Item => ({ type: 'chat', key: `c${i}-${k}`, move: i, seat: c.seat, text: c.text })),
      ];
      if (!items.length) continue;
      if (!open || open.turn !== t.turnIndex) {
        open = {
          key: `t${i}`,
          turn: t.turnIndex,
          seat: turnOwner.get(t.turnIndex) ?? null,
          items: [],
        };
        out.push(open);
      }
      open.items.push(...items);
    }
    return out;
  }, [turns, current, chatOnly, turnOwner]);

  const visible = groups.slice(Math.max(0, groups.length - limit)); // the newest turns

  // Where the current turn starts, in the scroller's coordinates.
  const currentTop = () => {
    const el = scroller.current;
    const g = currentGroup.current;
    return el && g ? g.offsetTop - el.offsetTop - 8 : 0;
  };

  // Keep the current turn at the top, unless the reader has scrolled up into history.
  useEffect(() => {
    if (following && scroller.current) scroller.current.scrollTop = currentTop();
  }, [current, chatOnly, following, groups.length]);

  const onScroll = () => {
    const el = scroller.current;
    if (el) setFollowing(el.scrollTop >= currentTop() - FOLLOW_SLACK);
  };
  const backToCurrent = () => {
    scroller.current?.scrollTo({ top: currentTop(), behavior: 'smooth' });
    setFollowing(true);
  };

  const player = (seat: number | null) => (seat === null ? undefined : players.find((p) => p.seatId === seat));
  const hasChat = turns.some((t) => (t.chat?.length ?? 0) > 0);

  return (
    <div className="relative flex flex-col min-h-0 h-full bg-slate-900/60 border border-slate-800 rounded-xl">
      <div className="flex items-center justify-between gap-2 px-3 py-2 border-b border-slate-800">
        <span className="text-xs font-semibold uppercase tracking-wider text-slate-300">Game log</span>
        <div className="flex items-center gap-1 text-[11px]">
          {(['All', 'Chat'] as const).map((label) => {
            const on = (label === 'Chat') === chatOnly;
            return (
              <button
                key={label}
                onClick={() => setChatOnly(label === 'Chat')}
                aria-pressed={on}
                className={`px-2 py-0.5 rounded ${on ? 'bg-slate-700 text-white' : 'text-slate-400 hover:text-white'}`}
              >
                {label}
              </button>
            );
          })}
        </div>
      </div>

      <div ref={scroller} onScroll={onScroll} className="flex-1 min-h-0 overflow-y-auto px-3 py-2 text-xs" aria-live="polite">
        {groups.length > visible.length && (
          <button onClick={() => setLimit((l) => l + PAGE)} className="w-full text-center text-[11px] text-cyan-400 hover:text-cyan-300 py-2">
            Show older turns ({groups.length - visible.length})
          </button>
        )}
        {visible.length === 0 && (
          <p className="text-slate-500 italic py-2">
            {chatOnly ? (hasChat ? 'No chat yet at this point in the game.' : 'Nobody chatted in this game.') : 'Nothing has happened yet.'}
          </p>
        )}

        {visible.map((g, gi) => {
          const p = player(g.seat);
          const isLast = gi === visible.length - 1;
          const isNow = isLast && g.turn === turns[current]?.turnIndex;
          return (
            <div
              key={g.key}
              ref={isLast ? currentGroup : undefined}
              className={`pb-2 ${gi > 0 ? 'pt-2 border-t border-slate-800/70' : ''}`}
            >
              <div className={`flex items-center gap-2 pb-1 text-[10px] font-semibold uppercase tracking-wider ${isNow ? 'text-cyan-300' : 'text-slate-500'}`}>
                {p && <span className="w-2 h-2 rounded-full" style={swatch(p.color)} />}
                {g.turn > 0 ? `Turn ${g.turn}` : 'Setup'}
                {p && g.turn > 0 && <span className="normal-case tracking-normal font-normal">· {p.name}</span>}
              </div>
              <div className="space-y-0.5">
                {g.items.map((item) => {
                  const isCurrent = item.move === current;
                  if (item.type === 'chat') {
                    const cp = player(item.seat);
                    return (
                      <button
                        key={item.key}
                        onClick={() => onSeek(item.move)}
                        className={`w-full text-left px-2 py-1 rounded-lg bg-slate-800/60 border border-slate-700/60 hover:border-slate-600 ${isCurrent ? 'ring-1 ring-cyan-500/50' : ''}`}
                      >
                        <span className="inline-flex items-center gap-1.5 font-semibold text-slate-200 mr-1.5">
                          {cp && <span className="w-2 h-2 rounded-full" style={swatch(cp.color)} />}
                          {cp?.name ?? 'Someone'}:
                        </span>
                        <span className="text-slate-300">{item.text}</span>
                      </button>
                    );
                  }
                  return (
                    <button
                      key={item.key}
                      onClick={() => onSeek(item.move)}
                      className={`w-full text-left px-2 py-0.5 rounded hover:bg-slate-800/60 ${
                        isCurrent ? 'bg-cyan-950/50 text-white' : item.kind === 'roll' ? 'text-slate-500' : 'text-slate-300'
                      }`}
                    >
                      {item.text}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}

          {/* Room below the current turn, so it can sit at the top of the box */}
        <div aria-hidden="true" style={{ height: '100%' }} />
      </div>

      {!following && (
        <button
          onClick={backToCurrent}
          className="absolute bottom-3 left-1/2 -translate-x-1/2 px-3 py-1 rounded-full bg-cyan-600 hover:bg-cyan-500 text-white text-[11px] font-semibold shadow-lg"
        >
          ↓ Back to current
        </button>
      )}
    </div>
  );
}
