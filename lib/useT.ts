'use client';
import { useCallback } from 'react';
import { usePathname } from 'next/navigation';
import { locales, fallbackLocale, type Locale } from '@/lib/types';
import { getLocaleFromPathname } from '@/lib/locale-utils';
import { translate, type Vars } from '@/i18n/messages';

export { locales, fallbackLocale, type Locale };

/**
 * useT() returns t(key, vars?):
 *  - dot-separated keys into the current locale's JSON file ("Status.play")
 *  - falls back to English, then to the key itself (visible while developing)
 *  - {placeholder} interpolation: t('Levels.yourTeam', { rank: 'A' })
 */
export function useT() {
  const locale = getLocaleFromPathname(usePathname());
  return useCallback((key: string, vars?: Vars) => translate(locale, key, vars), [locale]);
}

/** Prefixes an internal path with the current locale (English has no prefix). */
export function useLocalePath() {
  const locale = getLocaleFromPathname(usePathname());
  return useCallback((path: string) => (locale === fallbackLocale ? path : `/${locale}${path}`), [locale]);
}
