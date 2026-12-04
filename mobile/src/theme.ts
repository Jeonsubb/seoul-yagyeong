// 디자인 토큰. 웹의 src/app/globals.css(@theme)와 DESIGN.md의 값을 그대로 옮겼다. 값을 바꿀 때는 두 곳을 함께 바꾼다.
// - 회색을 쓰지 않는다. 바탕과 카드는 흰색, 글자와 옅은 면·선·그림자는 밤하늘 남색의 색조다.
// - 강조색은 등불 노랑 하나이고 주요 버튼의 바탕으로만 쓴다.
// - 밝은 테마만 있다.

export const colors = {
  paper: '#FFFFFF',
  surface: '#FFFFFF',

  // 글자: 남색 색조. 가장 흐린 글자(ink500)도 흰 바탕에서 5.4:1이다
  ink900: '#15173B',
  ink800: '#252857',
  ink700: '#383C6E',
  ink600: '#50548A',
  ink500: '#62669A',
  ink300: '#B4B7D6',
  ink200: '#DDDFF0',

  lamp200: '#FFF3C2',
  lamp300: '#FFE58A',
  lamp400: '#FFD23F',
  lamp500: '#F0B400',
  lamp700: '#7A4E00',
  accent: '#7A4E00',

  // 밤하늘 남색: 검정 대신 쓰는 진한 면
  night900: '#1E2157',
  night700: '#343A8C',
  night100: '#E6E8FA',
  // 2026년 서울색 모닝옐로우. 일러스트의 해와 "지금" 표시에만 쓴다. 글자색으로는 쓰지 않는다
  morning: '#FE9C00',

  coral400: '#FF9D8A',
  coral500: '#E5533A',
  danger: '#B3261E',
  mint400: '#8FDCB8',
  mint600: '#17683F',
  dusk400: '#B9B0FF',
} as const;

export type ColorName = keyof typeof colors;

/** 옅은 면과 선: 남색(#343A8C)을 4~20% 투명도로 깐다. 예: tint(0.14) */
export function tint(alpha: number): string {
  return `rgba(52, 58, 140, ${alpha})`;
}

/** 위험색의 옅은 면 */
export function dangerTint(alpha: number): string {
  return `rgba(179, 38, 30, ${alpha})`;
}

/** 간격: 4px 단위 */
export const space = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  section: 32,
} as const;

/** 모서리: 바깥 요소일수록 크게 잡는다 */
export const radius = {
  sm: 8,
  md: 12, // 작은 버튼, 오목한 영역
  input: 14,
  lg: 16, // 버튼
  xl: 22, // 카드
  xxl: 26, // 상단 바
  sheet: 34,
  pill: 999,
} as const;

/** 글자 크기 단계 */
export const fontSize = {
  xs: 12,
  sm: 13,
  md: 15,
  lg: 17, // 버튼, 입력 칸
  section: 20,
  xl: 22,
  title: 28, // 화면 제목
  hero: 32,
} as const;

/** 그림자: 남색 색조 (React Native의 boxShadow 문자열) */
export const shadow = {
  card: '0 1px 2px rgba(30, 33, 87, 0.04), 0 10px 28px -16px rgba(30, 33, 87, 0.2)',
  float: '0 1px 2px rgba(30, 33, 87, 0.05), 0 12px 36px -10px rgba(30, 33, 87, 0.22)',
  glass: '0 0 0 0.5px rgba(30, 33, 87, 0.06), 0 8px 28px -10px rgba(30, 33, 87, 0.18)',
  segment: '0 1px 3px rgba(30, 33, 87, 0.12)',
} as const;

/** 화면 배치에 쓰는 고정 치수 */
export const layout = {
  /** 화면 좌우 여백 */
  gutter: 20,
  /** 큰 버튼과 입력 칸의 높이 */
  controlHeight: 54,
  /** 작은 버튼의 높이(터치 영역 하한 44) */
  controlHeightSm: 44,
  /** 떠 있는 상단 바 */
  topBarHeight: 52,
  /** 떠 있는 탭 바 */
  tabBarHeight: 64,
  /** 떠 있는 바와 화면 가장자리 사이 */
  barInset: 12,
  /** 태블릿·가로 화면에서 본문 최대 폭 */
  maxWidth: 520,
} as const;

/** 큰 글씨 설정이 켜졌을 때 모든 글자에 곱하는 배율(웹의 html.bigtext zoom과 같다) */
export const BIG_TEXT_SCALE = 1.12;

/** 눌림 100ms, 상태 변화 150ms, 화면 전환 220ms, 시트 300ms */
export const motion = { press: 100, state: 150, page: 220, sheet: 300 } as const;
