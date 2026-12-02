import type { MoveGrade } from '../types/game';

// Grades always show their word as well as their colour.
export const GRADE_STYLES: Record<MoveGrade, { badge: string; label: string }> = {
  best: { badge: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40', label: 'Best' },
  good: { badge: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40', label: 'Good' },
  inaccuracy: { badge: 'bg-amber-500/20 text-amber-300 border-amber-500/40', label: 'Inaccuracy' },
  mistake: { badge: 'bg-orange-500/20 text-orange-300 border-orange-500/40', label: 'Mistake' },
  blunder: { badge: 'bg-rose-500/20 text-rose-300 border-rose-500/40', label: 'Blunder' },
};
