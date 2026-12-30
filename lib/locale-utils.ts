import { locales, fallbackLocale, type Locale } from '@/lib/types';

/** '/zh-Hans-CN' -> 'zh-Hans-CN'; '/' -> 'en' (default, no prefix); unknown segment -> 'en'. */
export function getLocaleFromPathname(pathname: string): Locale {
  const segment = pathname.split('/')[1];
  return locales.includes(segment as Locale) ? (segment as Locale) : fallbackLocale;
}
