import type { Card, Combo, Ctx, Play, Seat } from './types';
import { effSuit, key, seq } from './cards';

export function groups(cards: Card[]): Card[][] {
  const m = new Map<string, Card[]>();
  for (const c of cards) {
    const k = key(c);
    const g = m.get(k);
    if (g) g.push(c);
    else m.set(k, [c]);
  }
  return [...m.values()];
}

/** Distinct pairs (two identical cards: same suit and rank). */
export const pairsOf = (cards: Card[]): Card[][] =>
  groups(cards)
    .filter((g) => g.length >= 2)
    .map((g) => g.slice(0, 2));

/** Describe a set of cards as a single, pair or tractor of ONE effective suit. Null if it's none of these. */
export function describe(cards: Card[], ctx: Ctx): Combo | null {
  if (cards.length === 0) return null;
  const suit = effSuit(cards[0], ctx);
  if (cards.some((c) => effSuit(c, ctx) !== suit)) return null;
  if (cards.length === 1) return { kind: 'single', suit, size: 1, pairs: 0, top: seq(cards[0], ctx) };
  if (cards.length % 2) return null;
  const gs = groups(cards);
  if (gs.some((g) => g.length !== 2)) return null;
  const seqs = gs.map((g) => seq(g[0], ctx)).sort((a, b) => a - b);
  for (let i = 1; i < seqs.length; i++) if (seqs[i] - seqs[i - 1] !== 1) return null;
  return {
    kind: gs.length === 1 ? 'pair' : 'tractor',
    suit,
    size: cards.length,
    pairs: gs.length,
    top: seqs[seqs.length - 1],
  };
}

/** All tractors of exactly k pairs inside cards (cards must share one effective suit). */
export function tractorsIn(cards: Card[], k: number, ctx: Ctx): Card[][] {
  const bySeq = new Map<number, Card[]>();
  for (const p of pairsOf(cards)) {
    const s = seq(p[0], ctx);
    if (!bySeq.has(s)) bySeq.set(s, p);
  }
  const out: Card[][] = [];
  for (const s of [...bySeq.keys()].sort((a, b) => a - b)) {
    let ok = true;
    for (let i = 1; i < k; i++) if (!bySeq.has(s + i)) ok = false;
    if (!ok) continue;
    const cs: Card[] = [];
    for (let i = 0; i < k; i++) cs.push(...bySeq.get(s + i)!);
    out.push(cs);
  }
  return out;
}

export type FollowError = 'count' | 'followSuit' | 'followTrump' | 'needTractor' | 'needPairs';

/** Returns an error code if `played` is not a legal follow, otherwise null. (The UI translates the code.) */
export function checkFollow(hand: Card[], played: Card[], lead: Combo, ctx: Ctx): FollowError | null {
  const n = lead.size;
  if (played.length !== n) return 'count';
  const suitCards = hand.filter((c) => effSuit(c, ctx) === lead.suit);
  const inSuit = played.filter((c) => effSuit(c, ctx) === lead.suit);
  if (inSuit.length !== Math.min(n, suitCards.length)) {
    return lead.suit === 'T' ? 'followTrump' : 'followSuit';
  }
  if (lead.kind === 'single') return null;
  if (lead.kind === 'tractor' && tractorsIn(suitCards, lead.pairs, ctx).length > 0) {
    const d = describe(played, ctx);
    return d && d.kind === 'tractor' && d.pairs === lead.pairs ? null : 'needTractor';
  }
  const need = Math.min(lead.pairs, pairsOf(suitCards).length);
  if (pairsOf(inSuit).length < need) return 'needPairs';
  return null;
}

function strength(p: Play, lead: Combo, ctx: Ctx): number {
  const d = describe(p.cards, ctx);
  if (!d || d.kind !== lead.kind || d.pairs !== lead.pairs) return -1;
  if (d.suit === lead.suit) return d.top;
  if (d.suit === 'T') return 100 + d.top; // ruff
  return -1;
}

/** Winner among the plays so far (first play is the lead). Ties go to the earlier play. */
export function trickWinner(plays: Play[], ctx: Ctx): Seat {
  const lead = describe(plays[0].cards, ctx)!;
  let best = plays[0];
  let bestS = strength(best, lead, ctx);
  for (const p of plays.slice(1)) {
    const s = strength(p, lead, ctx);
    if (s > bestS) {
      best = p;
      bestS = s;
    }
  }
  return best.seat;
}
