// 모든 화면의 글자는 react-native의 Text 대신 이 Text를 쓴다.
// - 시스템 글꼴을 쓰고(fontFamily를 지정하지 않는다), 굵기 차이로 위계를 만든다.
// - 맞춤 설정의 "큰 글씨"가 켜져 있으면 글자 크기와 줄 높이에 1.12를 곱한다. 화면마다 따로 처리할 필요가 없다.
//   떠 있는 바(상단 바, 탭 바)의 글자는 fixed를 줘서 키우지 않는다(바가 화면 폭을 넘지 않게).
import { Text as RNText, StyleSheet, type TextProps as RNTextProps, type TextStyle } from 'react-native';
import { prefsStore } from '@/stores/prefs';
import { BIG_TEXT_SCALE, colors, fontSize, type ColorName } from '@/theme';
import { NIGHT_INK, useNight } from './Night';

export type TextVariant =
  /** 첫 화면의 가장 큰 제목 32/800 */
  | 'hero'
  /** 화면 제목 28/800 */
  | 'title'
  /** 구역 제목 20/700 */
  | 'section'
  /** 버튼·입력 칸·목록의 주된 글자 17 */
  | 'lead'
  /** 본문 15 */
  | 'body'
  /** 라벨·보조 설명 13 */
  | 'label'
  /** 가장 작은 글자 12 */
  | 'caption';

const VARIANT: Record<TextVariant, TextStyle> = {
  hero: { fontSize: fontSize.hero, lineHeight: 40, fontWeight: '800', letterSpacing: -0.7 },
  title: { fontSize: fontSize.title, lineHeight: 36, fontWeight: '800', letterSpacing: -0.6 },
  section: { fontSize: fontSize.section, lineHeight: 26, fontWeight: '700', letterSpacing: -0.4 },
  lead: { fontSize: fontSize.lg, lineHeight: 25 },
  body: { fontSize: fontSize.md, lineHeight: 22.5 },
  label: { fontSize: fontSize.sm, lineHeight: 19 },
  caption: { fontSize: fontSize.xs, lineHeight: 17 },
};

export type TextWeight = 'regular' | 'medium' | 'semibold' | 'bold' | 'heavy';
const WEIGHT: Record<TextWeight, TextStyle['fontWeight']> = { regular: '400', medium: '500', semibold: '600', bold: '700', heavy: '800' };

export interface TextProps extends RNTextProps {
  variant?: TextVariant;
  /** 글자색. theme.ts의 색 이름 */
  color?: ColorName;
  weight?: TextWeight;
  align?: 'left' | 'center' | 'right';
  /** 숫자의 폭을 맞춘다(통계, 표, 점수) */
  tabular?: boolean;
  /** 큰 글씨 설정을 따르지 않는다(떠 있는 바 전용) */
  fixed?: boolean;
}

/** 큰 글씨 설정에 따른 배율(1 또는 1.12). 글자가 아닌 요소(입력 칸의 글자 등)를 함께 키울 때 쓴다. */
export function useTextScale(): number {
  return prefsStore.useValue().bigText ? BIG_TEXT_SCALE : 1;
}

export function Text({ variant = 'body', color = 'ink900', weight, align, tabular, fixed, style, ...rest }: TextProps) {
  const scale = useTextScale();
  const night = useNight();
  const flat = (StyleSheet.flatten([
    VARIANT[variant],
    { color: night ? (NIGHT_INK[color] ?? colors[color]) : colors[color] },
    weight ? { fontWeight: WEIGHT[weight] } : null,
    align ? { textAlign: align } : null,
    tabular ? { fontVariant: ['tabular-nums'] as TextStyle['fontVariant'] } : null,
    style,
  ]) ?? {}) as TextStyle;
  const scaled: TextStyle =
    fixed || scale === 1
      ? flat
      : {
          ...flat,
          fontSize: flat.fontSize ? flat.fontSize * scale : flat.fontSize,
          lineHeight: flat.lineHeight ? flat.lineHeight * scale : flat.lineHeight,
        };
  // 떠 있는 바의 글자는 기기의 글자 크기 설정에도 조금만 반응하게 한다
  return <RNText maxFontSizeMultiplier={fixed ? 1.15 : 1.6} {...rest} style={scaled} />;
}
