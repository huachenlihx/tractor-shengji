'use client';
import { usePathname, useRouter } from 'next/navigation';
import Cookies from 'js-cookie';
import { locales, fallbackLocale, localeLabels, type Locale } from '@/lib/types';
import { getLocaleFromPathname } from '@/lib/locale-utils';
import { useT } from '@/lib/useT';
import { COOKIE_NAME, COOKIE_EXPIRES_DAYS } from './LocaleSync';

export default function LanguageSwitcher() {
  const pathname = usePathname();
  const router = useRouter();
  const t = useT();
  const current = getLocaleFromPathname(pathname);

  function change(next: Locale) {
    Cookies.set(COOKIE_NAME, next, { expires: COOKIE_EXPIRES_DAYS, path: '/' });
    const first = pathname.split('/')[1];
    const stripped = locales.some((l) => l === first) ? pathname.slice(first.length + 1) || '/' : pathname;
    router.push(next === fallbackLocale ? stripped : `/${next}${stripped === '/' ? '' : stripped}`);
  }

  return (
    <select
      aria-label={t('Language.label')}
      value={current}
      onChange={(e) => change(e.target.value as Locale)}
      className="min-h-8 cursor-pointer rounded border border-white/35 bg-jade px-2 py-1 text-sm text-ivory focus-visible:outline-3 focus-visible:outline-white"
    >
      {locales.map((l) => (
        <option key={l} value={l}>{localeLabels[l]}</option>
      ))}
    </select>
  );
}
