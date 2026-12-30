import type { Card, Ctx, Suit } from './types';

export const SUITS: Suit[] = ['S', 'H', 'C', 'D'];
export const SUIT_SYMBOL: Record<Suit, string> = { S: '♠', H: '♥', C: '♣', D: '♦', J: '★' };

/** Two full decks with jokers = 108 cards. */
export function makeDeck(): Card[] {
  const cards: Card[] = [];
  let id = 0;
  for (let d = 0; d < 2; d++) {
    for (const suit of SUITS) for (let rank = 2; rank <= 14; rank++) cards.push({ id: id++, suit, rank });
    cards.push({ id: id++, suit: 'J', rank: 15 }, { id: id++, suit: 'J', rank: 16 });
  }
  return cards;
}

export function shuffle<T>(a: T[]): T[] {
  const r = [...a];
  for (let i = r.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [r[i], r[j]] = [r[j], r[i]];
  }
  return r;
}

export const points = (c: Card): number => (c.rank === 5 ? 5 : c.rank === 10 || c.rank === 13 ? 10 : 0);
export const sumPoints = (cs: Card[]): number => cs.reduce((a, c) => a + points(c), 0);
export const key = (c: Card): string => `${c.suit}${c.rank}`;

export const isTrump = (c: Card, ctx: Ctx): boolean =>
  c.suit === 'J' || c.rank === ctx.trumpRank || c.suit === ctx.trumpSuit;

export const effSuit = (c: Card, ctx: Ctx): Suit | 'T' => (isTrump(c, ctx) ? 'T' : c.suit);

/**
 * Strength inside one effective suit. Consecutive values form tractors.
 * Trump order (low -> high): trump-suit cards, off-suit trump rank, trump rank in trump suit, small joker, big joker.
 */
export function seq(c: Card, ctx: Ctx): number {
  if (c.rank === 16) return 15;
  if (c.rank === 15) return 14;
  if (c.rank === ctx.trumpRank) return ctx.trumpSuit === null || c.suit === ctx.trumpSuit ? 13 : 12;
  return c.rank - 2 - (c.rank > ctx.trumpRank ? 1 : 0);
}

export function rankLabel(r: number): string {
  if (r === 14) return 'A';
  if (r === 13) return 'K';
  if (r === 12) return 'Q';
  if (r === 11) return 'J';
  if (r === 15) return 'SJ';
  if (r === 16) return 'BJ';
  return String(r);
}

export function sortHand(cards: Card[], ctx: Ctx): Card[] {
  const order = (c: Card) => {
    const e = effSuit(c, ctx);
    return e === 'T' ? 0 : 1 + SUITS.indexOf(e);
  };
  return [...cards].sort(
    (a, b) => order(a) - order(b) || seq(b, ctx) - seq(a, ctx) || (a.suit < b.suit ? -1 : a.suit > b.suit ? 1 : 0),
  );
}
