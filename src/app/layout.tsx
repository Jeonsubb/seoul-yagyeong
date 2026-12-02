import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { BottomNav } from '@/components/BottomNav';
import { SiteFooter, SiteHeader } from '@/components/SiteChrome';
import { SkipLink } from '@/components/SkipLink';
import { SwRegister } from '@/components/SwRegister';
import { env } from '@/lib/env';
import { getLocale, getMessages, t, type Locale } from '@/lib/i18n';
import { PrefsApply } from '@/components/prefs/PrefsApply';
import { LocaleProvider } from '@/lib/i18n/LocaleProvider';
import './globals.css';

// 모든 화면이 로그인 상태와 DB 값을 쓰므로 요청 시점에 렌더링한다(빌드 시 DB 접속 불필요).
export const dynamic = 'force-dynamic';

const OG_LOCALE: Record<Locale, string> = { ko: 'ko_KR', en: 'en_US', ja: 'ja_JP' };

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  const brand = t(locale, 'brand');
  const description = t(locale, 'meta.description');
  return {
    metadataBase: new URL(env.appUrl),
    title: { default: t(locale, 'meta.title'), template: `%s · ${brand}` },
    description,
    applicationName: brand,
    manifest: '/manifest.webmanifest',
    icons: {
      icon: [
        { url: '/icon.svg', type: 'image/svg+xml' },
        { url: '/icons/favicon-32.png', sizes: '32x32', type: 'image/png' },
      ],
      apple: '/icons/apple-touch-icon.png',
    },
    appleWebApp: { capable: true, title: brand, statusBarStyle: 'default' },
    openGraph: {
      type: 'website',
      siteName: brand,
      title: t(locale, 'meta.title'),
      description,
      locale: OG_LOCALE[locale],
      images: [{ url: '/og.png', width: 1200, height: 630, alt: t(locale, 'meta.ogAlt') }],
    },
    twitter: { card: 'summary_large_image', title: brand, description, images: ['/og.png'] },
    formatDetection: { telephone: false },
  };
}

export const viewport: Viewport = {
  themeColor: '#ffffff',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  // 화면 언어는 bamjari_lang 쿠키로 정한다(없으면 한국어). 클라이언트 컴포넌트에는 그 언어의 문구만 내려보낸다.
  const locale = await getLocale();
  return (
    <html lang={locale}>
      <body>
        <LocaleProvider locale={locale} messages={getMessages(locale)}>
          <PrefsApply />
          <SkipLink />
          <SiteHeader />
          <main id="main" tabIndex={-1} className="app-shell mx-auto min-h-[70vh] max-w-[520px] px-4 pt-[calc(max(env(safe-area-inset-top),8px)+68px)] outline-none">
            {children}
          </main>
          <SiteFooter />
          <BottomNav />
          <SwRegister />
        </LocaleProvider>
      </body>
    </html>
  );
}
