import type { Card, Ctx, GameState, Seat, Suit } from './types';
import { makeDeck, shuffle, sumPoints } from './cards';
import { describe, trickWinner } from './rules';

const clone = <T,>(x: T): T => structuredClone(x);
const team = (seat: number) => seat % 2;

export const ctxOf = (s: GameState): Ctx => ({ trumpRank: s.trumpRank, trumpSuit: s.trumpSuit });

export function dealRound(round: number, banker: Seat, levels: [number, number]): GameState {
  const deck = shuffle(makeDeck());
  const trumpRank = levels[team(banker)];
  return {
    phase: 'trump',
    round,
    hands: [0, 1, 2, 3].map((i) => deck.slice(i * 25, i * 25 + 25)),
    kitty: deck.slice(100),
    banker,
    levels: [levels[0], levels[1]],
    trumpRank,
    trumpSuit: null,
    leader: banker,
    turn: banker,
    trick: [],
    trickWinner: null,
    lastWinCombo: null,
    attackerPoints: 0,
    result: null,
    winnerTeam: null,
  };
}

export function newGame(): GameState {
  return dealRound(1, Math.floor(Math.random() * 4) as Seat, [2, 2]);
}

export function nextRound(s: GameState): GameState {
  return dealRound(s.round + 1, s.result!.nextBanker, s.levels);
}

/** The banker names the trump suit (or none), then picks up the kitty. */
export function chooseTrump(s: GameState, suit: Suit | null): GameState {
  const n = clone(s);
  n.trumpSuit = suit;
  n.hands[n.banker].push(...n.kitty);
  n.kitty = [];
  n.phase = 'kitty';
  return n;
}

/** The banker buries 8 cards as the new kitty and leads the first trick. */
export function discardKitty(s: GameState, ids: number[]): GameState {
  const n = clone(s);
  const set = new Set(ids);
  n.kitty = n.hands[n.banker].filter((c) => set.has(c.id));
  n.hands[n.banker] = n.hands[n.banker].filter((c) => !set.has(c.id));
  n.phase = 'play';
  n.leader = n.turn = n.banker;
  return n;
}

export function playCards(s: GameState, seat: Seat, ids: number[]): GameState {
  const n = clone(s);
  const set = new Set(ids);
  const cards: Card[] = n.hands[seat].filter((c) => set.has(c.id));
  n.hands[seat] = n.hands[seat].filter((c) => !set.has(c.id));
  n.trick.push({ seat, cards });
  if (n.trick.length === 4) n.trickWinner = trickWinner(n.trick, ctxOf(n));
  else n.turn = ((seat + 1) % 4) as Seat;
  return n;
}

export function collectTrick(s: GameState): GameState {
  const n = clone(s);
  const w = n.trickWinner!;
  const pts = sumPoints(n.trick.flatMap((p) => p.cards));
  if (team(w) !== team(n.banker)) n.attackerPoints += pts;
  n.lastWinCombo = describe(n.trick.find((p) => p.seat === w)!.cards, ctxOf(n));
  n.trick = [];
  n.trickWinner = null;
  n.leader = n.turn = w;
  return n.hands[0].length === 0 ? finishRound(n, w) : n;
}

function finishRound(n: GameState, lastWinner: Seat): GameState {
  const bTeam = team(n.banker);
  const aTeam = 1 - bTeam;
  let kittyBonus = 0;
  if (team(lastWinner) === aTeam) {
    const mult = n.lastWinCombo && n.lastWinCombo.kind !== 'single' ? 4 : 2;
    kittyBonus = sumPoints(n.kitty) * mult;
    n.attackerPoints += kittyBonus;
  }
  const pts = n.attackerPoints;
  let bankerGain = 0;
  let attackerGain = 0;
  if (pts === 0) bankerGain = 3;
  else if (pts < 40) bankerGain = 2;
  else if (pts < 80) bankerGain = 1;
  else if (pts < 120) attackerGain = 0;
  else if (pts < 160) attackerGain = 1;
  else if (pts < 200) attackerGain = 2;
  else attackerGain = 3;

  const attackersWin = pts >= 80;
  const nextBanker = (attackersWin ? (n.banker + 1) % 4 : (n.banker + 2) % 4) as Seat;
  const lv: [number, number] = [n.levels[0], n.levels[1]];
  lv[bTeam] += bankerGain;
  lv[aTeam] += attackerGain;
  for (const t of [0, 1] as const) {
    if (lv[t] > 14) {
      n.winnerTeam = t;
      lv[t] = 14;
    }
  }
  n.levels = lv;

  n.result = { attackerPoints: pts, kittyBonus, nextBanker, attackersWin, bankerTeam: bTeam as 0 | 1, bankerGain, attackerGain };
  n.phase = n.winnerTeam !== null ? 'gameOver' : 'roundEnd';
  return n;
}
