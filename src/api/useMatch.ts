import { useEffect, useState } from 'react';
import { ApiError, getFrames, getMatch } from './client';
import type { Match, MatchFrames } from './types';

const LONG_POLL_SECONDS = 25;
const RETRY_MS = 3000;

export interface MatchState {
  match: Match | null;
  frames: MatchFrames | null;
  /** A problem talking to the API (not a failed job: that is match.status === 'failed'). */
  error: ApiError | null;
}

export function isDone(match: Match | null): boolean {
  return match?.status === 'complete' || match?.status === 'failed';
}

/**
 * Follows a match until it is complete or failed, with long polls: each request waits on the
 * server until the match changes, so a whole analysis takes a handful of requests.
 * Fetches the frames once they're ready, and again when a full analysis adds win chances.
 */
export function useMatch(matchId: string | null, initial: Match | null = null): MatchState {
  const [state, setState] = useState<MatchState>({ match: initial, frames: null, error: null });
  const [trackedId, setTrackedId] = useState(matchId);

  // Reset during render when the id changes (React's recommended pattern; no stale frame flashes).
  if (trackedId !== matchId) {
    setTrackedId(matchId);
    setState({ match: initial?.id === matchId ? initial : null, frames: null, error: null });
  }

  useEffect(() => {
    if (!matchId) return;
    const abort = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    let revision: number | undefined; // undefined: ask for the match as it is now
    let framesFor: string | null = null; // the status the loaded frames reflect

    const loop = async () => {
      try {
        const match = await getMatch(matchId, { after: revision, waitSeconds: LONG_POLL_SECONDS, signal: abort.signal });
        if (abort.signal.aborted) return;
        revision = match.revision;
        setState((s) => ({ ...s, match, error: null }));

        // Frames arrive with the replay; a full analysis rewrites them with win chances when it completes.
        const wantFrames = match.framesReady && (framesFor === null || (match.status === 'complete' && framesFor !== 'complete'));
        if (wantFrames) {
          const frames = await getFrames(matchId, abort.signal);
          if (abort.signal.aborted) return;
          framesFor = match.status;
          setState((s) => ({ ...s, frames }));
        }
        if (isDone(match)) return;
        loop(); // the next request waits on the server, so no delay here
      } catch (err) {
        if (abort.signal.aborted) return;
        const error = err instanceof ApiError ? err : new ApiError(0, 'unknown', String(err));
        setState((s) => ({ ...s, error }));
        if (error.status === 404) return; // the match is gone; asking again won't bring it back
        timer = setTimeout(loop, RETRY_MS);
      }
    };

    loop();
    return () => {
      abort.abort();
      clearTimeout(timer);
    };
  }, [matchId]);

  return matchId ? state : { match: null, frames: null, error: null };
}
