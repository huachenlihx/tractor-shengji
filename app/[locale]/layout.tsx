// Server component. Owns generateStaticParams for the [locale] segment; unknown locales 404.
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { locales, type Locale } from '@/lib/types';
import { translate } from '@/i18n/messages';

export const dynamicParams = false;

export function generateStaticParams() {
  // English is served from the root, so it is excluded here.
  return locales.filter((l) => l !== 'en').map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  if (!locales.includes(locale as Locale)) return {};
  return { title: translate(locale as Locale, 'Meta.title'), description: translate(locale as Locale, 'Meta.description') };
}

export default async function LocaleLayout({ children, params }: { children: React.ReactNode; params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!locales.includes(locale as Locale)) notFound();
  return children;
}
