import type { Metadata, Viewport } from 'next';
import './globals.css';
import HtmlWrapper from '@/components/HtmlWrapper';
import LocaleSync from '@/components/LocaleSync';
import GameProvider from '@/components/GameProvider';
import { translate } from '@/i18n/messages';

export const metadata: Metadata = {
  title: translate('en', 'Meta.title'),
  description: translate('en', 'Meta.description'),
};

export const viewport: Viewport = { width: 'device-width', initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <HtmlWrapper>
      <body>
        <LocaleSync />
        <GameProvider>{children}</GameProvider>
      </body>
    </HtmlWrapper>
  );
}
