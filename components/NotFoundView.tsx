"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { translate } from "@/i18n/messages";
import { getLocaleFromPathname } from "@/lib/locale-utils";
import { fallbackLocale, type Locale } from "@/lib/types";

export default function NotFoundView() {
  // The static 404.html is built once, in English, and served for every unknown URL.
  // Start in English so the first client render matches it, then switch to the language in the URL.
  const [locale, setLocale] = useState<Locale>(fallbackLocale);
  useEffect(
    () => setLocale(getLocaleFromPathname(window.location.pathname)),
    [],
  );

  const t = (key: string) => translate(locale, key);
  const home = locale === fallbackLocale ? "/" : `/${locale}`;

  return (
    <main className="mx-auto flex min-h-[70vh] max-w-[720px] flex-col items-center justify-center gap-4 px-4 text-center">
      <p className="text-7xl font-bold text-gold">404</p>
      <h1 className="text-2xl">{t("NotFound.title")}</h1>
      <p className="text-ivory/80">{t("NotFound.message")}</p>
      <Link
        href={home}
        className="min-h-10 rounded-lg border border-gold bg-gold px-4 py-2 font-bold text-ink focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-white"
      >
        {t("NotFound.home")}
      </Link>
    </main>
  );
}
