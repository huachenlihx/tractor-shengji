import type { Card, Combo, Ctx, GameState, Play, Seat, Suit } from './types';
import { SUITS, effSuit, isTrump, key, points, seq, sumPoints } from './cards';
import { checkFollow, describe, groups, pairsOf, tractorsIn, trickWinner } from './rules';
import { chooseTrump, ctxOf, discardKitty, playCards } from './game';

const cost = (c: Card, ctx: Ctx) => (isTrump(c, ctx) ? 40 : 0) + seq(c, ctx) + points(c) * 3;
const sumCost = (cs: Card[], ctx: Ctx) => cs.reduce((a, c) => a + cost(c, ctx), 0);
const byCost = (ctx: Ctx) => (a: Card, b: Card) => cost(a, ctx) - cost(b, ctx);
const bySeq = (ctx: Ctx) => (a: Card, b: Card) => seq(a, ctx) - seq(b, ctx);

export function botTrumpSuit(hand: Card[], trumpRank: number): Suit {
  let best: Suit = 'S';
  let bestScore = -1;
  for (const s of SUITS) {
    let sc = 0;
    for (const c of hand) {
      if (c.suit !== s) continue;
      sc += c.rank === trumpRank ? 3 : c.rank >= 13 ? 2 : 1;
    }
    if (sc > bestScore) {
      bestScore = sc;
      best = s;
    }
  }
  return best;
}

/** Choose 8 cards to bury: short suits and low cards, keep trump, aces and pairs. */
export function botKitty(hand: Card[], ctx: Ctx): Card[] {
  const count: Record<string, number> = {};
  for (const c of hand) count[effSuit(c, ctx)] = (count[effSuit(c, ctx)] ?? 0) + 1;
  const paired = new Set(groups(hand).filter((g) => g.length > 1).map((g) => key(g[0])));
  const score = (c: Card) =>
    (isTrump(c, ctx) ? 200 : 0) +
    seq(c, ctx) +
    (c.rank === 14 && !isTrump(c, ctx) ? 30 : 0) +
    (paired.has(key(c)) ? 15 : 0) +
    count[effSuit(c, ctx)] * 2;
  return [...hand].sort((a, b) => score(a) - score(b)).slice(0, 8);
}

export function botLead(hand: Card[], ctx: Ctx): Card[] {
  const nonTrump = hand.filter((c) => !isTrump(c, ctx));
  const trump = hand.filter((c) => isTrump(c, ctx));
  const ofSuit = (s: Suit) => nonTrump.filter((c) => c.suit === s);

  // 1. Longest tractor in a plain suit
  let best: Card[] | null = null;
  for (const s of SUITS) {
    const cs = ofSuit(s);
    for (let k = Math.floor(cs.length / 2); k >= 2; k--) {
      const t = tractorsIn(cs, k, ctx);
      if (t.length) {
        const pick = t[t.length - 1];
        if (!best || pick.length > best.length) best = pick;
        break;
      }
    }
  }
  if (best) return best;

  // 2. A high pair in a plain suit
  let bestPair: Card[] | null = null;
  for (const s of SUITS)
    for (const p of pairsOf(ofSuit(s))) if (!bestPair || seq(p[0], ctx) > seq(bestPair[0], ctx)) bestPair = p;
  if (bestPair && seq(bestPair[0], ctx) >= 7) return bestPair;

  // 3. A lone ace
  const ace = nonTrump.find((c) => c.rank === 14);
  if (ace) return [ace];

  // 4. Lowest card from the shortest plain suit, avoiding points
  if (nonTrump.length) {
    const len = (c: Card) => ofSuit(c.suit as Suit).length;
    return [[...nonTrump].sort((a, b) => points(a) * 100 + len(a) * 5 + seq(a, ctx) - (points(b) * 100 + len(b) * 5 + seq(b, ctx)))[0]];
  }
  return [[...trump].sort(byCost(ctx))[0]];
}

function followCandidates(hand: Card[], lead: Combo, ctx: Ctx): Card[][] {
  const n = lead.size;
  const S = hand.filter((c) => effSuit(c, ctx) === lead.suit).sort(bySeq(ctx));
  const rest = hand.filter((c) => effSuit(c, ctx) !== lead.suit).sort(byCost(ctx));
  const out: Card[][] = [];

  if (S.length >= n) {
    if (lead.kind === 'single') {
      const seen = new Set<string>();
      for (const c of S) if (!seen.has(key(c))) (seen.add(key(c)), out.push([c]));
      return out;
    }
    if (lead.kind === 'tractor') {
      const tr = tractorsIn(S, lead.pairs, ctx);
      if (tr.length) return tr;
    }
    const prs = pairsOf(S).sort((a, b) => seq(a[0], ctx) - seq(b[0], ctx));
    const need = Math.min(lead.pairs, prs.length);
    const build = (chosen: Card[][]) => {
      const flat = chosen.flat();
      const used = new Set(flat.map((c) => c.id));
      return [...flat, ...S.filter((c) => !used.has(c.id)).slice(0, n - flat.length)];
    };
    out.push(build(prs.slice(0, need)), build(prs.slice(prs.length - need)), S.slice(-n));
    if (lead.kind === 'pair') for (const p of prs) out.push(p);
    return out;
  }

  // Not enough cards in the led suit: play them all, then fill.
  out.push([...S, ...rest.slice(0, n - S.length)]);
  if (S.length === 0 && lead.suit !== 'T') {
    const T = hand.filter((c) => isTrump(c, ctx)).sort(bySeq(ctx));
    if (lead.kind === 'single') {
      const seen = new Set<string>();
      for (const c of T) if (!seen.has(key(c))) (seen.add(key(c)), out.push([c]));
    } else if (lead.kind === 'pair') out.push(...pairsOf(T));
    else out.push(...tractorsIn(T, lead.pairs, ctx));
  }
  return out;
}

export function botFollow(hand: Card[], trick: Play[], seat: Seat, ctx: Ctx): Card[] {
  const lead = describe(trick[0].cards, ctx)!;
  let cands = followCandidates(hand, lead, ctx).filter((c) => checkFollow(hand, c, lead, ctx) === null);
  if (!cands.length) {
    const S = hand.filter((c) => effSuit(c, ctx) === lead.suit);
    const others = hand.filter((c) => effSuit(c, ctx) !== lead.suit);
    cands = [[...S, ...others].slice(0, lead.size)];
  }
  const partner = ((seat + 2) % 4) as Seat;
  const scored = cands.map((cs) => ({
    cs,
    winner: trickWinner([...trick, { seat, cards: cs }], ctx),
    pts: sumPoints(cs),
    cost: sumCost(cs, ctx),
  }));
  const isLast = trick.length === 3;

  if (trickWinner(trick, ctx) === partner) {
    const keep = scored.filter((e) => e.winner === partner);
    const pool = keep.length ? keep : scored;
    pool.sort(isLast ? (a, b) => b.pts - a.pts || a.cost - b.cost : (a, b) => a.cost - b.cost);
    return pool[0].cs;
  }
  const wins = scored.filter((e) => e.winner === seat).sort((a, b) => a.cost - b.cost);
  if (wins.length) return wins[0].cs;
  return scored.sort((a, b) => a.pts - b.pts || a.cost - b.cost)[0].cs;
}

/** Best play for whoever's turn it is (also used for the "Hint" button). */
export function botChoosePlay(s: GameState): Card[] {
  const hand = s.hands[s.turn];
  const ctx = ctxOf(s);
  return s.trick.length === 0 ? botLead(hand, ctx) : botFollow(hand, s.trick, s.turn, ctx);
}

/** Advance the game by one bot action (trump choice, kitty burial or card play). */
export function botStep(s: GameState): GameState {
  if (s.phase === 'trump') return chooseTrump(s, botTrumpSuit(s.hands[s.banker], s.trumpRank));
  if (s.phase === 'kitty') return discardKitty(s, botKitty(s.hands[s.banker], ctxOf(s)).map((c) => c.id));
  if (s.phase === 'play') return playCards(s, s.turn, botChoosePlay(s).map((c) => c.id));
  return s;
}
