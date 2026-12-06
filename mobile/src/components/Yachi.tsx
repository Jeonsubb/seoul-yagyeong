// 야치: 서울야경의 길잡이 캐릭터(까치). 그림은 웹과 같은 생성 함수(src/components/pamini/svg.ts)가 만든 SVG 문자열을 그대로 그린다.
// 표정과 불빛의 쓰임은 docs/character.md를 따른다: default(일반), excited(추천), guide(안내), sleepy(빈 화면), surprised(오류), celebrate(완료·축하).
import { paminiSvg, type PaminiExpression, type PaminiGlow } from '@pamini/svg';
import { useMemo, type ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { colors, radius } from '@/theme';
import { Day } from './Night';
import { Text } from './Text';

export type YachiExpression = PaminiExpression;
export type YachiGlow = PaminiGlow;

export interface YachiProps {
  expression?: YachiExpression;
  /** 등불 밝기 0(꺼짐)~3. 비우면 표정별 기본 밝기 */
  glow?: YachiGlow;
  size?: number;
  /** 24px 이하에서 쓰는 단순형. 비우면 크기에 따라 정한다 */
  simple?: boolean;
  /** 대체 텍스트. 비우면 장식으로 처리한다 */
  label?: string;
  style?: StyleProp<ViewStyle>;
}

export function Yachi({ expression = 'default', glow, size = 96, simple, label, style }: YachiProps) {
  const isSimple = simple ?? size <= 24;
  const xml = useMemo(() => paminiSvg({ expression, glow, simple: isSimple }), [expression, glow, isSimple]);
  return (
    <View
      style={[{ width: size, height: size }, style]}
      accessible={!!label}
      accessibilityRole={label ? 'image' : undefined}
      accessibilityLabel={label}
      accessibilityElementsHidden={!label}
      importantForAccessibility={label ? 'yes' : 'no-hide-descendants'}
    >
      <SvgXml xml={xml} width={size} height={size} />
    </View>
  );
}

/** 야치와 말풍선. 말투는 짧고 친근한 반말 한두 문장으로 쓴다. */
export function YachiSays({
  expression = 'guide',
  glow,
  size = 72,
  children,
  style,
}: {
  expression?: YachiExpression;
  glow?: YachiGlow;
  size?: number;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[styles.says, style]}>
      <Yachi expression={expression} glow={glow} size={size} />
      <View style={styles.bubbleWrap}>
        <View style={styles.tail} />
        <View style={styles.bubble}>
          <Day>{typeof children === 'string' ? <Text variant="lead">{children}</Text> : children}</Day>
        </View>
      </View>
    </View>
  );
}

/** 빈 화면과 오류에 쓰는 가운데 정렬 묶음: 야치, 제목, 한 줄 설명. */
export function YachiNote({
  expression = 'sleepy',
  title,
  body,
  label,
  children,
}: {
  expression?: YachiExpression;
  title: string;
  body?: string;
  label?: string;
  children?: ReactNode;
}) {
  return (
    <View style={styles.note}>
      <Yachi expression={expression} size={104} label={label} />
      <Text variant="lead" weight="semibold" align="center">
        {title}
      </Text>
      {body ? (
        <Text variant="body" color="ink600" align="center">
          {body}
        </Text>
      ) : null}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  says: { flexDirection: 'row', alignItems: 'flex-end', gap: 2 },
  bubbleWrap: { flexShrink: 1, flexDirection: 'row', alignItems: 'flex-end', marginBottom: 12 },
  // 말풍선 꼬리: 왼쪽 아래로 뻗는 작은 세모
  tail: {
    width: 0,
    height: 0,
    marginBottom: 9,
    borderTopWidth: 12,
    borderTopColor: 'transparent',
    borderRightWidth: 8,
    borderRightColor: colors.lamp200,
  },
  bubble: {
    flexShrink: 1,
    backgroundColor: colors.lamp200,
    borderRadius: radius.md,
    borderBottomLeftRadius: 4,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  note: { alignItems: 'center', gap: 8, paddingVertical: 24, paddingHorizontal: 8 },
});
