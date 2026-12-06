// 콘텐츠 유형 아이콘(직접 그린 선 아이콘, 웹의 src/components/TypeIcon.tsx와 같은 그림). 이모지 대신 쓴다.
// 장식이라 화면 낭독기에는 읽히지 않고, 옆의 글자가 뜻을 전한다. 이름은 t(`contentType.${type}`)로 적는다.
import type { ContentTypeKey } from '@shared/domain/content-types';
import Svg, { Path } from 'react-native-svg';
import { colors, type ColorName } from '@/theme';
import { NIGHT_INK, useNight } from './Night';

const PATHS: Record<ContentTypeKey | 'ALL', string> = {
  // 전체: 네 칸
  ALL: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
  // 마켓·팝업: 장바구니 가방
  GOODS: 'M5 8h14l-1.2 12H6.2zM9 8V6a3 3 0 0 1 6 0v2',
  // 음식: 그릇과 김
  FOOD: 'M3 12h18a9 9 0 0 1-18 0zM9 4c1 1.3-1 2.3 0 3.6M14 4c1 1.3-1 2.3 0 3.6',
  // 클래스: 연필
  CLASS: 'M4 20l1-4.5L16.5 4l3.5 3.5L8.5 19zM14 6.5l3.5 3.5',
  // 체험: 반짝임
  EXPERIENCE: 'M12 3l2.2 6.8L21 12l-6.8 2.2L12 21l-2.2-6.8L3 12l6.8-2.2z',
  // 투어·모임: 길과 핀
  TOUR: 'M6 21c0-4 6-3 6-7s-6-3-6-7M17 3a3 3 0 0 0-3 3c0 2.4 3 5 3 5s3-2.6 3-5a3 3 0 0 0-3-3z',
  // 공연: 마이크
  PERFORMANCE: 'M12 3a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM6 11a6 6 0 0 0 12 0M12 17v4',
  // 전시: 액자
  EXHIBITION: 'M4 5h16v14H4zM4 15l4.5-4 4 3.5L16 11l4 4',
};

export type TypeIconKey = ContentTypeKey | 'ALL';

export function TypeIcon({ type, size = 22, color = 'ink900' }: { type: TypeIconKey; size?: number; color?: ColorName }) {
  const night = useNight();
  const stroke = night ? (NIGHT_INK[color] ?? colors[color]) : colors[color];
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Path d={PATHS[type]} stroke={stroke} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}
