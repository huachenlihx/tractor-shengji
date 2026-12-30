import Game from '@/components/Game';
import LocaleRedirect from '@/components/LocaleRedirect';

// English lives at the root (no prefix); other languages live under /[locale].
export default function Home() {
  return (
    <>
      <LocaleRedirect />
      <Game />
    </>
  );
}
