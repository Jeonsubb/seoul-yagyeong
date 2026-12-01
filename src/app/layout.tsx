import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { BottomNav } from '@/components/BottomNav';
import { SiteFooter, SiteHeader } from '@/components/SiteChrome';
import { SkipLink } from '@/components/SkipLink';
import { SwRegister } from '@/components/SwRegister';
import { env } from '@/lib/env';
import './globals.css';

// 모든 화면이 로그인 상태와 DB 값을 쓰므로 요청 시점에 렌더링한다(빌드 시 DB 접속 불필요).
export const dynamic = 'force-dynamic';

const description = '서울의 밤에 비어 있는 자리와, 그 자리를 채울 청년 운영자를 데이터로 연결하는 야간 콘텐츠 매칭 플랫폼';

export function generateMetadata(): Metadata {
  return {
    metadataBase: new URL(env.appUrl),
    title: { default: '밤자리 · 오늘 밤 서울의 자리', template: '%s · 밤자리' },
    description,
    applicationName: '밤자리',
    manifest: '/manifest.webmanifest',
    icons: {
      icon: [
        { url: '/icon.svg', type: 'image/svg+xml' },
        { url: '/icons/favicon-32.png', sizes: '32x32', type: 'image/png' },
      ],
      apple: '/icons/apple-touch-icon.png',
    },
    appleWebApp: { capable: true, title: '밤자리', statusBarStyle: 'default' },
    openGraph: {
      type: 'website',
      siteName: '밤자리',
      title: '밤자리 · 오늘 밤 서울의 자리',
      description,
      locale: 'ko_KR',
      images: [{ url: '/og.png', width: 1200, height: 630, alt: '밤자리와 길잡이 캐릭터 파민이' }],
    },
    twitter: { card: 'summary_large_image', title: '밤자리', description, images: ['/og.png'] },
    formatDetection: { telephone: false },
  };
}

export const viewport: Viewport = {
  themeColor: '#faf8f3',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ko">
      <body>
        <SkipLink />
        <SiteHeader />
        <main id="main" tabIndex={-1} className="app-shell mx-auto min-h-[70vh] max-w-[520px] px-4 pt-5 outline-none">
          {children}
        </main>
        <SiteFooter />
        <BottomNav />
        <SwRegister />
      </body>
    </html>
  );
}
