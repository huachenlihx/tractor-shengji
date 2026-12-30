'use client';
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Cookies from 'js-cookie';
import { locales, fallbackLocale, type Locale } from '@/lib/types';
import { COOKIE_NAME } from './LocaleSync';

/**
 * Used on the English root page only: if the visitor previously chose another language,
 * send them to it. (Child effects run before LocaleSync's effect in the parent layout,
 * so the saved cookie is still intact when this reads it.)
 */
export default function LocaleRedirect() {
  const router = useRouter();
  useEffect(() => {
    const saved = Cookies.get(COOKIE_NAME) as Locale | undefined;
    if (saved && saved !== fallbackLocale && locales.includes(saved)) router.replace(`/${saved}`);
  }, [router]);
  return null;
}
