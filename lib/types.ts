export type Suit = 'S' | 'H' | 'C' | 'D' | 'J';
export type Seat = 0 | 1 | 2 | 3; // 0 = you, 1 = West, 2 = partner, 3 = East
export type Phase = 'trump' | 'kitty' | 'play' | 'roundEnd' | 'gameOver';

/** rank: 2-14 (14 = Ace), 15 = small joker, 16 = big joker. */
export interface Card {
  id: number;
  suit: Suit;
  rank: number;
}

export interface Ctx {
  trumpRank: number;
  trumpSuit: Suit | null; // null = no trump suit
}

export interface Combo {
  kind: 'single' | 'pair' | 'tractor';
  suit: Suit | 'T'; // 'T' = trump
  size: number; // number of cards
  pairs: number; // number of pairs (0 for single)
  top: number; // strength of the highest card
}

export interface Play {
  seat: Seat;
  cards: Card[];
}

export interface RoundResult {
  attackerPoints: number;
  kittyBonus: number;
  nextBanker: Seat;
  attackersWin: boolean;
  bankerTeam: 0 | 1;
  bankerGain: number;
  attackerGain: number;
}

export interface GameState {
  phase: Phase;
  round: number;
  hands: Card[][];
  kitty: Card[];
  banker: Seat;
  levels: [number, number]; // team 0 = you + partner, team 1 = West + East
  trumpRank: number;
  trumpSuit: Suit | null;
  leader: Seat;
  turn: Seat;
  trick: Play[];
  trickWinner: Seat | null;
  lastWinCombo: Combo | null;
  attackerPoints: number;
  result: RoundResult | null;
  winnerTeam: 0 | 1 | null;
}

// ─── Locales: single source of truth ─────────────────────────────────────────
export const locales = ['en', 'zh-Hans-CN', 'zh-Hant-TW'] as const;
export type Locale = (typeof locales)[number]; // 'en'|'zh-Hans-CN', 'zh-Hant-TW'
export const fallbackLocale: Locale = 'en';

export const localeLabels: Record<Locale, string> = {
  en: 'English',
  'zh-Hans-CN': '简体中文',
  'zh-Hant-TW': '繁體中文',
};
