// Games uploaded from this browser, kept in localStorage. The API has no "list all games" endpoint:
// without accounts, a game is private to whoever has its id. Profiles will replace this list.

const KEY = 'mayflower.recentGames';
const MAX = 10;

export interface RecentGame {
  id: string;
  /** Player names once the replay is done, else the file name. */
  label: string;
  createdAt: string;
}

export function loadRecentGames(): RecentGame[] {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(raw) ? raw.filter((g) => g && typeof g.id === 'string').slice(0, MAX) : [];
  } catch {
    return [];
  }
}

/** Add or update a game, newest first. */
export function rememberGame(game: RecentGame): void {
  try {
    const rest = loadRecentGames().filter((g) => g.id !== game.id);
    localStorage.setItem(KEY, JSON.stringify([game, ...rest].slice(0, MAX)));
  } catch {
    // storage full or disabled: the list is a convenience, not required
  }
}

export function forgetGame(id: string): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(loadRecentGames().filter((g) => g.id !== id)));
  } catch {
    // ignore
  }
}
