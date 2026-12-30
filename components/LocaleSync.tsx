'use client';
import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import Cookies from 'js-cookie';
import { getLocaleFromPathname } from '@/lib/locale-utils';

export const COOKIE_NAME = 'USER_LOCALE';
export const COOKIE_EXPIRES_DAYS = 365;

/** Keeps the USER_LOCALE cookie in sync with the URL (covers users who type a URL by hand). */
export default function LocaleSync() {
  const locale = getLocaleFromPathname(usePathname());
  useEffect(() => {
    if (Cookies.get(COOKIE_NAME) !== locale) Cookies.set(COOKIE_NAME, locale, { expires: COOKIE_EXPIRES_DAYS, path: '/' });
  }, [locale]);
  return null;
}
