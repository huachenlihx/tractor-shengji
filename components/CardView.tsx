'use client';

import type { Card } from '@/lib/types';
import { SUIT_SYMBOL, rankLabel } from '@/lib/cards';
import { useT } from '@/lib/useT';

interface Props {
  card: Card;
  selected?: boolean;
  small?: boolean;
  trump?: boolean;
  onClick?: () => void;
}

const base =
  'inline-flex flex-none select-none flex-col items-start justify-start rounded-md pl-1 pt-1 border border-black/25 bg-ivory font-bold leading-none shadow-[0_1px_2px_#0006] motion-safe:transition-transform';

export function CardView({ card, selected, small, trump, onClick }: Props) {
  const t = useT();
  const red = card.suit === 'H' || card.suit === 'D' || card.rank === 16;
  const cls = [
    base,
    small ? 'h-[52px] w-9' : 'h-[62px] w-[42px] sm:h-[66px] sm:w-[46px]',
    red ? 'text-lacquer' : 'text-ink',
    trump && 'shadow-[inset_0_-3px_0_var(--color-gold),0_1px_2px_#0006]',
    selected && '-translate-y-3 outline-2 outline-gold',
    onClick && 'cursor-pointer focus-visible:outline-3 focus-visible:outline-white',
  ]
    .filter(Boolean)
    .join(' ');
  return (
    <div className={cls} onClick={onClick} role={onClick ? 'button' : undefined} aria-pressed={onClick ? !!selected : undefined}>
      <span className={small || card.rank >= 15 ? 'text-sm' : 'text-base'}>{card.rank >= 15 ? t(`Cards.joker${card.rank}`) : rankLabel(card.rank)}</span>
      <span className={small ? 'text-[15px]' : 'text-xl'}>{SUIT_SYMBOL[card.suit]}</span>
    </div>
  );
}

export function CardBack() {
  return (
    <div className="h-8 w-[22px] flex-none rounded-[5px] border-2 border-ivory bg-[repeating-linear-gradient(45deg,var(--color-lacquer)_0_4px,#8a1c23_4px_8px)]" />
  );
}
