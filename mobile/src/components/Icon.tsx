// 내비게이션·상태 표시에 쓰는 단순 선 아이콘(웹의 src/components/ui/icons.tsx를 react-native-svg로 옮겼다).
// 모두 장식용이라 화면 낭독기에는 읽히지 않는다. 뜻은 옆의 글자나 누르는 요소의 accessibilityLabel이 전한다.
import Svg, { Path } from 'react-native-svg';
import { colors, type ColorName } from '@/theme';
import { NIGHT_INK, useNight } from './Night';

const PATHS = {
  moon: 'M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z',
  search: 'M4.5 11a6.5 6.5 0 1 0 13 0a6.5 6.5 0 1 0-13 0zM20 20l-4.2-4.2',
  rain: 'M7.5 16a4 4 0 0 1-.6-7.96 5.5 5.5 0 0 1 10.5 1.1A3.5 3.5 0 0 1 17 16M8.5 19.5v1.5M12 18.5v3M15.5 19.5v1.5',
  chart: 'M4 20V10M10 20V4M16 20v-7M21 20H3',
  heart: 'M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.6-7 10-7 10z',
  user: 'M8.4 8a3.6 3.6 0 1 0 7.2 0a3.6 3.6 0 1 0-7.2 0zM5 20c.8-3.6 3.5-5.5 7-5.5s6.2 1.9 7 5.5',
  bell: 'M6 16.5V11a6 6 0 1 1 12 0v5.5l1.5 1.5h-15zM10 20a2 2 0 0 0 4 0',
  pin: 'M12 21s6.5-5.8 6.5-11a6.5 6.5 0 1 0-13 0C5.5 15.2 12 21 12 21zM9.7 10a2.3 2.3 0 1 0 4.6 0a2.3 2.3 0 1 0-4.6 0z',
  clock: 'M3.5 12a8.5 8.5 0 1 0 17 0a8.5 8.5 0 1 0-17 0zM12 7.5V12l3 2',
  share: 'M12 15V4M8 7.5 12 4l4 3.5M5 12v7h14v-7',
  list: 'M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01',
  map: 'M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14',
  bolt: 'M13 3 5 13.5h6L10 21l8-10.5h-6z',
  flag: 'M5 21V4M5 5h11l-2 3.5 2 3.5H5',
  /** 오른쪽 갈매기표(목록의 줄 끝) */
  chevron: 'M9 5l7 7-7 7',
  /** 왼쪽 갈매기표(뒤로 가기) */
  back: 'M15 5l-7 7 7 7',
  close: 'M6 6l12 12M18 6L6 18',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  /** 맞춤 설정(조절 막대) */
  settings: 'M4 7h9M17 7h3M13 7a2 2 0 1 0 4 0a2 2 0 1 0-4 0zM4 17h3M11 17h9M7 17a2 2 0 1 0 4 0a2 2 0 1 0-4 0z',
  /** QR 찍기 */
  qr: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 14h2M14 18h2M18 18h2v2',
  /** 홈(셀러·호스트의 첫 탭) */
  home: 'M4 10.5 12 4l8 6.5V20h-5v-5.5h-6V20H4z',
  /** 도장(밤 도장판): 손잡이, 몸통, 찍는 면, 찍힌 자국 */
  stamp: 'M9.5 6a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0-5 0zM10.7 8.3 10 13M13.3 8.3 14 13M5 13h14v3.5H5zM7 20h10',
  /** 원화(매출·정산) */
  won: 'M4 6l3.5 12L12 8l4.5 10L20 6M3 11h18M3 14h18',
  /** 별(리뷰) */
  star: 'M12 4l2.4 5 5.4.6-4 3.7 1.1 5.4L12 16l-4.9 2.7 1.1-5.4-4-3.7 5.4-.6z',
  /** 펜(기록) */
  pen: 'M4 20l1-4.5L16.5 4l3.5 3.5L8.5 19zM14 6.5l3.5 3.5',
  /** 사람 둘(지원자) */
  people: 'M5.5 8a3.5 3.5 0 1 0 7 0a3.5 3.5 0 1 0-7 0zM2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 7M18 14a6.5 6.5 0 0 1 3.5 6',
  /** 더하기 */
  plus: 'M12 5v14M5 12h14',
  /** 더보기(점 세 개) */
  more: 'M4.5 12a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0-3 0zM10.5 12a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0-3 0zM16.5 12a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0-3 0z',
} as const;

export type IconName = keyof typeof PATHS;

export interface IconProps {
  name: IconName;
  size?: number;
  color?: ColorName;
  strokeWidth?: number;
  /** 안을 채운다(찜한 하트) */
  filled?: boolean;
}

export function Icon({ name, size = 22, color = 'ink900', strokeWidth = 1.9, filled = false }: IconProps) {
  const night = useNight();
  const c = night ? (NIGHT_INK[color] ?? colors[color]) : colors[color];
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Path d={PATHS[name]} stroke={c} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" fill={filled ? c : 'none'} />
    </Svg>
  );
}
