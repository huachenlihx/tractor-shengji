'use client';

import { useEffect, useRef, useState } from 'react';
import type { Card, Ctx, GameState, RoundResult, Seat, Suit } from '@/lib/types';
import { SUITS, SUIT_SYMBOL, effSuit, isTrump, rankLabel, sortHand } from '@/lib/cards';
import { checkFollow, describe } from '@/lib/rules';
import { chooseTrump, ctxOf, discardKitty, newGame, nextRound, playCards } from '@/lib/game';
import { botChoosePlay } from '@/lib/ai';
import { useT } from '@/lib/useT';
import { useGame } from './GameProvider';
import LanguageSwitcher from './LanguageSwitcher';
import { CardView, CardBack } from './CardView';
import ContactModal from './ContactModal';

const SEAT_KEYS = ['you', 'west', 'partner', 'east'] as const;

const btnBase =
  'min-h-10 cursor-pointer rounded-lg border px-3.5 py-2 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-white disabled:cursor-default disabled:opacity-45';
const btn = `${btnBase} border-white/35`;
const btnPrimary = `${btnBase} border-gold bg-gold font-bold text-ink`;
const panel = 'rounded-[10px] bg-jade px-3 py-2.5';

/**
 * Prefer breaking the hand between trump/suit groups, but don't create a very
 * uneven second row just to preserve a group. Rows retain the sorted order.
 */
function splitHandIntoRows(cards: Card[], ctx: Ctx, availableWidth: number): Card[][] {
  const compact = availableWidth < 620;
  const cardWidth = compact ? 42 : 46;
  const naturalStep = compact ? 18 : 24; // Width exposed by each overlapped card.
  const singleRowWidth = cardWidth + Math.max(0, cards.length - 1) * naturalStep;

  if (singleRowWidth <= availableWidth || cards.length < 2) return [cards];

  const middle = cards.length / 2;
  let bestIndex = Math.ceil(middle);
  let bestScore = Number.POSITIVE_INFINITY;

  for (let i = 1; i < cards.length; i++) {
    const difference = Math.abs(cards.length - 2 * i);
    const crossesGroup = effSuit(cards[i - 1], ctx) === effSuit(cards[i], ctx);
    // Keep groups together where practical, without allowing lopsided rows.
    const score = difference + (crossesGroup ? 6 : 0);
    if (score < bestScore) {
      bestScore = score;
      bestIndex = i;
    }
  }

  return [cards.slice(0, bestIndex), cards.slice(bestIndex)];
}

/** Fit every row in the available space, even on narrow mobile screens. */
function rowStep(cardCount: number, availableWidth: number): number {
  const compact = availableWidth < 620;
  const cardWidth = compact ? 42 : 46;
  const naturalStep = compact ? 18 : 24;
  if (cardCount <= 1) return naturalStep;
  return Math.min(naturalStep, Math.max(8, (availableWidth - cardWidth) / (cardCount - 1)));
}

/**
 * Kitty cards keep their original CardView appearance (rank above suit).
 * Keep the original inline label + eight cards whenever they fit; otherwise
 * show two centered rows, preferring breaks between effective-suit groups.
 */
function KittyCards({ cards, ctx, label }: { cards: Card[]; ctx: Ctx; label: string }) {
  const areaRef = useRef<HTMLDivElement>(null);
  const labelRef = useRef<HTMLSpanElement>(null);
  const [sizes, setSizes] = useState({ area: 0, label: 0 });

  useEffect(() => {
    const area = areaRef.current;
    const labelElement = labelRef.current;
    if (!area || !labelElement) return;

    const measure = () => {
      const next = {
        area: area.clientWidth,
        label: labelElement.getBoundingClientRect().width,
      };
      setSizes((old) => old.area === next.area && old.label === next.label ? old : next);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(area);
    observer.observe(labelElement);
    return () => observer.disconnect();
  }, [label]);

  const sorted = sortHand(cards, ctx);
  // CardView's small variant is 36px wide; gap-2 contributes 8px.
  const cardWidth = 36;
  const gap = 8;
  const oneRowWidth = sizes.label + sorted.length * cardWidth + sorted.length * gap;
  // Render the original inline layout while measuring, then use the real width.
  const inline = sizes.area === 0 || oneRowWidth <= sizes.area;

  let rows: Card[][] = [sorted];
  if (!inline && sorted.length > 1) {
    const capacity = Math.max(1, Math.floor((sizes.area + gap) / (cardWidth + gap)));
    let bestIndex = -1;
    let bestScore = Number.POSITIVE_INFINITY;

    for (let i = 1; i < sorted.length; i++) {
      if (i > capacity || sorted.length - i > capacity) continue;
      const splitsGroup = effSuit(sorted[i - 1], ctx) === effSuit(sorted[i], ctx);
      // Prefer keeping a suit/trump group whole without creating a very lopsided split.
      const score = Math.abs(sorted.length - 2 * i) + (splitsGroup ? 5 : 0);
      if (score < bestScore) {
        bestScore = score;
        bestIndex = i;
      }
    }

    if (bestIndex > 0) {
      rows = [sorted.slice(0, bestIndex), sorted.slice(bestIndex)];
    } else {
      // Extremely narrow viewports may require ordinary wrapping.
      const midpoint = Math.ceil(sorted.length / 2);
      rows = [sorted.slice(0, midpoint), sorted.slice(midpoint)];
    }
  }

  return (
    <div ref={areaRef} className="mb-2.5 min-w-0">
      {inline ? (
        <div className="flex flex-wrap items-center gap-2">
          <span ref={labelRef} className="whitespace-nowrap">{label}</span>
          {sorted.map((card) => (
            <CardView key={card.id} card={card} small trump={isTrump(card, ctx)} />
          ))}
        </div>
      ) : (
        <div className="space-y-2.5">
          <span ref={labelRef} className="block w-fit whitespace-nowrap">{label}</span>
          <div className="flex flex-col items-center gap-2.5">
            {rows.map((row, index) => (
              <div key={index} className="flex max-w-full flex-wrap justify-center gap-2">
                {row.map((card) => (
                  <CardView key={card.id} card={card} small trump={isTrump(card, ctx)} />
                ))}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export default function Game() {
  const t = useT();
  const { s, setS, sel, setSel } = useGame();
  const [msg, setMsg] = useState('');
  const handAreaRef = useRef<HTMLElement>(null);
  const [handAreaWidth, setHandAreaWidth] = useState(0);

  useEffect(() => {
    const element = handAreaRef.current;
    if (!element) return;
    const updateWidth = () => setHandAreaWidth(element.clientWidth);
    updateWidth();
    const observer = new ResizeObserver(updateWidth);
    observer.observe(element);
    return () => observer.disconnect();
  }, [!!s]);

  if (!s) return <p className="px-4 py-16 text-center">{t('App.loading')}</p>;

  const ctx = ctxOf(s);
  const hand = sortHand(s.hands[0], ctx);
  // Use a stable first render; ResizeObserver supplies the real width on mount.
  const availableHandWidth = Math.max(1, handAreaWidth || 700);
  const handRows = splitHandIntoRows(hand, ctx, availableHandWidth);
  const myTurn = s.phase === 'play' && s.turn === 0 && s.trick.length < 4;
  const burying = s.phase === 'kitty' && s.banker === 0;
  const canSelect = myTurn || burying;
  const lead = s.trick.length ? describe(s.trick[0].cards, ctx) : null;
  const name = (seat: Seat) => t(`Seats.${SEAT_KEYS[seat]}`);

  const toggle = (id: number) => {
    if (!canSelect) return;
    setMsg('');
    setSel((p) => (p.includes(id) ? p.filter((x) => x !== id) : burying && p.length >= 8 ? p : [...p, id]));
  };

  const play = () => {
    const cards = hand.filter((c) => sel.includes(c.id));
    if (!cards.length) return setMsg(t('Errors.selectFirst'));
    if (!lead) {
      if (!describe(cards, ctx)) return setMsg(t('Errors.badLead'));
    } else {
      const err = checkFollow(s.hands[0], cards, lead, ctx);
      if (err) return setMsg(t(`Errors.${err}`, { n: lead.size }));
    }
    setS(playCards(s, 0, sel));
    setSel([]);
    setMsg('');
  };

  const bury = () => {
    setS(discardKitty(s, sel));
    setSel([]);
    setMsg('');
  };

  const isRed = (x: Suit | null) => x === 'H' || x === 'D';
  const leadText = lead
    ? t('Lead.desc', { kind: t(`Lead.kind.${lead.kind}`, { n: lead.pairs }), suit: t(`Suits.${lead.suit}`) })
    : '';
  const bankerTeam = s.banker % 2;

  const resultText = (r: RoundResult) => {
    const team = (x: number) => t(x === 0 ? 'Team.yours' : 'Team.opp');
    let outcome: string;
    if (r.attackersWin) {
      const aTeam = 1 - r.bankerTeam;
      outcome = r.attackerGain
        ? t(r.attackerGain > 1 ? 'Result.takeOverAdvanceMany' : 'Result.takeOverAdvanceOne', { team: team(aTeam), n: r.attackerGain })
        : t('Result.takeOver', { team: team(aTeam) });
    } else {
      outcome = t(r.bankerGain > 1 ? 'Result.advanceMany' : 'Result.advanceOne', { team: team(r.bankerTeam), n: r.bankerGain });
    }
    const bonus = r.kittyBonus ? t('Result.bonus', { kitty: r.kittyBonus }) : '';
    return t('Result.summary', { points: r.attackerPoints, bonus, outcome });
  };

  const seatBox = (seat: Seat) => {
    const active = s.turn === seat && s.phase === 'play' && s.trick.length < 4;
    return (
      <div className={`rounded-lg border p-1 text-center text-[.8rem] ${active ? 'border-gold bg-white/10' : 'border-transparent'}`}>
        <b>{name(seat)}</b>
        {s.banker === seat && (
          <span className="mx-auto my-0.5 block w-fit rounded-[3px] bg-gold px-1 text-[.65rem] text-ink">{t('Banker')}</span>
        )}
        <div className="mt-0.5 flex items-center justify-center gap-1">
          <CardBack />
          <span>×{s.hands[seat].length}</span>
        </div>
      </div>
    );
  };

  const slotPos: Record<Seat, string> = {
    2: 'col-start-2 row-start-1 justify-center',
    1: 'col-start-1 row-start-2 justify-start',
    3: 'col-start-3 row-start-2 justify-end',
    0: 'col-start-2 row-start-3 justify-center',
  };
  const slot = (seat: Seat) => {
    const p = s.trick.find((x) => x.seat === seat);
    return (
      <div
        key={seat}
        className={`flex items-center rounded-md [&>*+*]:-ml-3.5 ${slotPos[seat]} ${s.trickWinner === seat ? 'bg-gold/15 outline-2 outline-gold' : ''}`}
      >
        {p && sortHand(p.cards, ctx).map((c) => <CardView key={c.id} card={c} small trump={isTrump(c, ctx)} />)}
      </div>
    );
  };

  let status: React.ReactNode;
  if (s.phase === 'trump') {
    status =
      s.banker === 0 ? (
        <>
          <p className="mb-2">{t('Status.chooseTrump', { rank: rankLabel(s.trumpRank) })}</p>
          <div className="flex flex-wrap items-center gap-2">
            {SUITS.map((x) => (
              <button
                key={x}
                aria-label={t(`Suits.${x}`)}
                className={`${btn} min-w-[52px] bg-ivory text-2xl ${isRed(x) ? 'text-lacquer' : 'text-ink'}`}
                onClick={() => setS(chooseTrump(s, x))}
              >
                {SUIT_SYMBOL[x]}
              </button>
            ))}
            <button className={btn} onClick={() => setS(chooseTrump(s, null))}>{t('Status.noSuit')}</button>
          </div>
        </>
      ) : (
        <p>{t('Status.otherChoosing', { name: name(s.banker) })}</p>
      );
  } else if (s.phase === 'kitty') {
    status =
      s.banker === 0 ? (
        <>
          <p className="mb-2">{t('Status.buryPrompt', { count: sel.length })}</p>
          <button className={btnPrimary} disabled={sel.length !== 8} onClick={bury}>{t('Status.buryButton')}</button>
        </>
      ) : (
        <p>{t('Status.otherBurying', { name: name(s.banker) })}</p>
      );
  } else if (s.phase === 'play') {
    status = myTurn ? (
      <>
        <p className="mb-2">{lead ? t('Status.yourTurnFollow', { lead: leadText }) : t('Status.yourLead')}</p>
        <div className="flex flex-wrap items-center gap-2">
          <button className={btnPrimary} onClick={play}>{t('Status.play')}</button>
          <button className={btn} onClick={() => setSel(botChoosePlay(s).map((c: Card) => c.id))}>{t('Status.hint')}</button>
          <button className={btn} onClick={() => setSel([])}>{t('Status.clear')}</button>
        </div>
      </>
    ) : s.trick.length === 4 ? (
      <p>{t('Status.trickWon', { name: name(s.trickWinner!) })}</p>
    ) : (
      <p>{t('Status.thinking', { name: name(s.turn) })}</p>
    );
  } else {
    status = (
      <>
        <p className="mb-2">{s.result && resultText(s.result)}</p>
        {s.phase === 'gameOver' ? (
          <>
            <p className="mb-2 text-lg text-gold">{t(s.winnerTeam === 0 ? 'Status.youWin' : 'Status.oppWin')}</p>
            <button className={btnPrimary} onClick={() => { setS(newGame()); setSel([]); }}>{t('Status.newGame')}</button>
          </>
        ) : (
          <>
            <KittyCards cards={s.kitty} ctx={ctx} label={t('Status.kitty')} />
            <button className={btnPrimary} onClick={() => { setS(nextRound(s)); setSel([]); }}>{t('Status.nextRound')}</button>
          </>
        )}
      </>
    );
  }

  const chip = (on: boolean) => `rounded border px-2 py-0.5 ${on ? 'border-gold text-gold' : 'border-white/20'}`;
  // Trump suit icon: same red as the playing cards, on a white background.
  const trumpIcon = `inline-flex min-w-6 items-center justify-center rounded bg-white px-1.5 ${isRed(s.trumpSuit) ? 'text-lacquer' : 'text-ink'}`;

  return (
    <main className="mx-auto flex max-w-[720px] flex-col gap-2.5 px-2.5 pt-2.5 pb-10">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="m-0 text-2xl tracking-wide">
          {t('App.title')} <span className="ml-1 text-gold">{t('App.subtitle')}</span>
        </h1>
        <div className="flex items-center gap-2">
          <button
            className="min-h-8 cursor-pointer rounded border border-white/35 px-2 py-1 text-sm focus-visible:outline-3 focus-visible:outline-white"
            onClick={() => {
              if (window.confirm(t('Status.confirmNewGame'))) {
                setS(newGame());
                setSel([]);
                setMsg('');
              }
            }}
          >
            {t('Status.newGame')}
          </button>
          <LanguageSwitcher />
        </div>
      </header>
      <div className="flex flex-wrap gap-1.5 text-sm">
        <span className={chip(bankerTeam === 0)}>{t('Levels.yourTeam', { rank: rankLabel(s.levels[0]) })}</span>
        <span className={chip(bankerTeam === 1)}>{t('Levels.opponents', { rank: rankLabel(s.levels[1]) })}</span>
      </div>

      <section className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-md bg-jade px-2.5 py-1.5 text-[.9rem]">
        <span className="inline-flex items-center gap-1.5">
          {t('Info.trumpSuit')}
          <b className={trumpIcon}>
            {s.phase === 'trump' ? '?' : s.trumpSuit ? SUIT_SYMBOL[s.trumpSuit] : t('Info.none')}
          </b>
        </span>
        <span>{t('Info.trumpRank')} <b>{rankLabel(s.trumpRank)}</b></span>
        <span>{t('Info.attackers')} <b>{s.attackerPoints}</b>/80</span>
      </section>

      <section className="grid grid-cols-[74px_1fr_74px] items-center gap-1.5 rounded-[14px] border-2 border-white/15 bg-jade p-2">
        <div className="col-start-2 row-start-1 justify-self-center">{seatBox(2)}</div>
        <div className="col-start-1 row-start-2">{seatBox(1)}</div>
        <div className="col-start-2 row-start-2 grid min-h-[210px] grid-cols-3 grid-rows-[66px_66px_66px] gap-0.5">
          {([2, 1, 3, 0] as Seat[]).map(slot)}
        </div>
        <div className="col-start-3 row-start-2">{seatBox(3)}</div>
      </section>

      <section className={`${panel} min-h-[84px]`}>
        {status}
        {msg && <p className="mt-2 text-red-300" role="alert">{msg}</p>}
      </section>

      <section ref={handAreaRef} className="flex flex-col gap-4 pt-4" aria-label="Your hand">
        {handRows.map((cards, rowIndex) => {
          const cardWidth = availableHandWidth < 620 ? 42 : 46;
          const step = rowStep(cards.length, availableHandWidth);
          return (
            <div key={rowIndex} className="flex w-full justify-center">
              <div className="flex max-w-full" style={{ width: cardWidth + (cards.length - 1) * step }}>
                {cards.map((c, i) => (
                  // Higher z-index ensures the card on the right overlays its left neighbor.
                  <div
                    key={c.id}
                    className="relative shrink-0"
                    style={{
                      zIndex: i,
                      marginRight: i === cards.length - 1 ? 0 : step - cardWidth,
                    }}
                  >
                    <CardView
                      card={c}
                      trump={isTrump(c, ctx)}
                      selected={sel.includes(c.id)}
                      onClick={canSelect ? () => toggle(c.id) : undefined}
                    />
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </section>

      <details className={`${panel} text-[.85rem]`}>
        <summary className="cursor-pointer">{t('Help.title')}</summary>
        <ul className="my-2 list-disc space-y-1.5 pl-5">
          {(['i1', 'i2', 'i3', 'i4', 'i5', 'i6', 'i7'] as const).map((k) => (
            <li key={k}>{t(`Help.${k}`)}</li>
          ))}
        </ul>
        <p>{t('Help.note')}</p>
      </details>

      <footer className="mt-5 flex flex-wrap items-center justify-center gap-1.5 border-t border-white/10 pt-4 text-xs text-ivory/55">
        <span>Game Development by</span>
        <ContactModal />
      </footer>
    </main>
  );
}
