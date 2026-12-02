import type { PlayerColor } from '../types/game';

// One colour per seat colour, used by board pieces and charts alike, so a player looks the same everywhere.
// Checked with the dataviz palette validator against the dark surface (#0f172a): red and orange are stepped
// apart (red 600 / orange 400) because the 500 steps were too close to tell apart. White's low saturation is
// inherent to a white piece, so charts always label players by name as well as colour.
export const PLAYER_FILL: Record<PlayerColor, string> = {
  red: '#dc2626',
  blue: '#3b82f6',
  orange: '#fb923c',
  white: '#f1f5f9',
  black: '#18181b',
};

/**
 * Outline for a mark in the player's colour. Black would vanish on the dark page and board edges,
 * so it gets a light rim; everything else gets the usual dark rim.
 */
export const PLAYER_EDGE: Record<PlayerColor, string> = {
  red: '#0f172a',
  blue: '#0f172a',
  orange: '#0f172a',
  white: '#0f172a',
  black: '#cbd5e1',
};

/** Style for a small colour swatch (legend dot, name dot): black gets a light ring. */
export function swatch(color: PlayerColor): { background: string; boxShadow?: string } {
  return color === 'black' ? { background: PLAYER_FILL.black, boxShadow: `0 0 0 1.5px ${PLAYER_EDGE.black}` } : { background: PLAYER_FILL[color] };
}

/** Text that sits on a block of the player's colour. */
export const PLAYER_INK: Record<PlayerColor, string> = {
  red: '#ffffff',
  blue: '#ffffff',
  orange: '#0f172a',
  white: '#0f172a',
  black: '#ffffff',
};
