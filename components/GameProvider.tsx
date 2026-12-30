'use client';

import { createContext, useContext, useEffect, useState, type Dispatch, type ReactNode, type SetStateAction } from 'react';
import type { GameState } from '@/lib/types';
import { collectTrick, newGame } from '@/lib/game';
import { botStep } from '@/lib/ai';
import { loadGame, saveGame } from '@/lib/storage';

interface GameContextValue {
  s: GameState | null;
  setS: Dispatch<SetStateAction<GameState | null>>;
  sel: number[];
  setSel: Dispatch<SetStateAction<number[]>>;
}

const GameContext = createContext<GameContextValue | null>(null);

export function useGame(): GameContextValue {
  const ctx = useContext(GameContext);
  if (!ctx) throw new Error('useGame must be used inside <GameProvider>');
  return ctx;
}

/**
 * Owns the game state. It lives in the root layout, which stays mounted when the language
 * (and therefore the route) changes, so switching language never touches the game.
 * The state is also saved to localStorage so a reload or a later visit can continue it.
 */
export default function GameProvider({ children }: { children: ReactNode }) {
  const [s, setS] = useState<GameState | null>(null);
  const [sel, setSel] = useState<number[]>([]);

  // Deal / restore on the client only, so the static export doesn't hydrate a random hand.
  useEffect(() => {
    const saved = loadGame();
    if (saved) {
      setS(saved.game);
      setSel(saved.sel);
    } else setS(newGame());
  }, []);

  useEffect(() => {
    if (s) saveGame(s, sel);
  }, [s, sel]);

  // Drive the three bots.
  useEffect(() => {
    if (!s) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const step = (fn: (x: GameState) => GameState, ms: number) => {
      timer = setTimeout(() => setS((x) => (x ? fn(x) : x)), ms);
    };
    if ((s.phase === 'trump' || s.phase === 'kitty') && s.banker !== 0) step(botStep, 900);
    else if (s.phase === 'play') {
      if (s.trick.length === 4) step(collectTrick, 1500);
      else if (s.turn !== 0) step(botStep, 800);
    }
    return () => clearTimeout(timer);
  }, [s]);

  return <GameContext.Provider value={{ s, setS, sel, setSel }}>{children}</GameContext.Provider>;
}
