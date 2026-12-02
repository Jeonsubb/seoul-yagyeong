// 콘텐츠 유형 아이콘(직접 그린 선 아이콘). 이모지 대신 쓴다. 장식이라 화면 낭독기에는 읽히지 않고, 옆의 글자가 뜻을 전한다.
import type { ContentTypeKey } from '@/lib/domain/content-types';

const PATHS: Record<ContentTypeKey | 'ALL', string> = {
  // 전체: 네 칸
  ALL: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
  // 마켓·팝업: 장바구니 가방
  GOODS: 'M5 8h14l-1.200 12H6.200zM9 8V6a3 3 0 0 1 6 0v2',
  // 음식: 그릇과 김
  FOOD: 'M3 12h18a9 9 0 0 1-18 0zM9 4c1 1.300-1 2.300 0 3.600M14 4c1 1.300-1 2.300 0 3.600',
  // 클래스: 연필
  CLASS: 'M4 20l1-4.500L16.500 4l3.500 3.500L8.500 19zM14 6.500l3.500 3.500',
  // 체험: 반짝임
  EXPERIENCE: 'M12 3l2.200 6.800L21 12l-6.800 2.200L12 21l-2.200-6.800L3 12l6.800-2.200z',
  // 투어·모임: 길과 핀
  TOUR: 'M6 21c0-4 6-3 6-7s-6-3-6-7M17 3a3 3 0 0 0-3 3c0 2.400 3 5 3 5s3-2.600 3-5a3 3 0 0 0-3-3z',
  // 공연: 마이크
  PERFORMANCE: 'M12 3a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM6 11a6 6 0 0 0 12 0M12 17v4',
  // 전시: 액자
  EXHIBITION: 'M4 5h16v14H4zM4 15l4.500-4 4 3.500L16 11l4 4',
};

export function TypeIcon({ type, size = 22 }: { type: ContentTypeKey | 'ALL'; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.800" strokeLinecap="round" strokeLinejoin="round" aria-hidden focusable="false">
      <path d={PATHS[type]} />
    </svg>
  );
}
