import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: '서울야경 · 오늘 밤 서울의 자리',
    short_name: '서울야경',
    description: '서울의 밤에 비어 있는 자리와 청년 운영자를 데이터로 연결하는 야간 콘텐츠 매칭 플랫폼',
    lang: 'ko',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    orientation: 'portrait',
    background_color: '#ffffff',
    theme_color: '#ffffff',
    categories: ['lifestyle', 'entertainment'],
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
    shortcuts: [
      { name: '오늘 밤', url: '/' },
      { name: '자리 찾기', url: '/slots' },
      { name: '입지 점수', url: '/score' },
    ],
  };
}
