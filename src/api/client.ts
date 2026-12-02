// HTTP client for the Mayflower API. In dev, Vite proxies /api to the API (vite.config.ts);
// set VITE_API_URL to call an API on another origin instead.

import type { AnalysisMode, Match, MatchFrames } from './types';

const BASE = (import.meta.env.VITE_API_URL ?? '').replace(/\/$/, '');

export class ApiError extends Error {
  readonly code: string;
  readonly status: number;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${BASE}${path}`, init);
  } catch {
    throw new ApiError(0, 'unreachable', 'Could not reach the Mayflower API. Is it running on port 8000?');
  }
  if (!res.ok) {
    const body = await res.json().catch(() => null);
    if (body && typeof body.code === 'string') throw new ApiError(res.status, body.code, body.message);
    if (res.status === 502 || res.status === 504) {
      throw new ApiError(res.status, 'unreachable', 'Could not reach the Mayflower API. Is it running on port 8000?');
    }
    throw new ApiError(res.status, 'http_error', `The API answered ${res.status}.`);
  }
  return res.json() as Promise<T>;
}

export interface UploadOptions {
  analysis?: AnalysisMode;
  seat?: number;
  budget?: number;
  candidates?: number;
}

/** Upload a recording. Resolves once it is queued (202); poll getMatch for progress. */
export function uploadMatch(file: File, options: UploadOptions = {}): Promise<Match> {
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(options)) if (v !== undefined) params.set(k, String(v));
  const form = new FormData();
  form.append('file', file);
  const qs = params.toString();
  return request<Match>(`/api/v1/matches${qs ? `?${qs}` : ''}`, { method: 'POST', body: form });
}

/**
 * The match now, or with `after` (a revision you already have): the server holds the request
 * until something changes or `waitSeconds` pass (long poll), so there is no busy polling.
 */
export function getMatch(id: string, opts: { after?: number; waitSeconds?: number; signal?: AbortSignal } = {}): Promise<Match> {
  const qs = opts.after === undefined ? '' : `?after=${opts.after}&wait=${opts.waitSeconds ?? 25}`;
  return request<Match>(`/api/v1/matches/${encodeURIComponent(id)}${qs}`, { signal: opts.signal });
}

export function getFrames(id: string, signal?: AbortSignal): Promise<MatchFrames> {
  return request<MatchFrames>(`/api/v1/matches/${encodeURIComponent(id)}/frames`, { signal });
}

