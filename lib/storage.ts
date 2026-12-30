import type { GameState } from './types';

const KEY = 'tractor-shengji:game:v1';

export interface SavedGame {
  game: GameState;
  sel: number[]; // cards the player currently has selected
}

/** Returns the saved game, or null if there is none or it is unreadable. */
export function loadGame(): SavedGame | null {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    const g = raw?.game;
    if (!g || !Array.isArray(g.hands) || g.hands.length !== 4 || typeof g.phase !== 'string') return null;
    const ids = new Set<number>(g.hands[0].map((c: { id: number }) => c.id));
    const sel = Array.isArray(raw.sel) ? raw.sel.filter((id: number) => ids.has(id)) : [];
    return { game: g as GameState, sel };
  } catch {
    return null;
  }
}

export function saveGame(game: GameState, sel: number[]): void {
  try {
    localStorage.setItem(KEY, JSON.stringify({ game, sel }));
  } catch {
    /* storage full or blocked: the game still runs, it just can't be resumed after a reload */
  }
}
