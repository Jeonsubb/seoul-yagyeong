// 카드: 흰 바탕 위의 흰 면. 옅은 남색 테두리와 부드러운 남색 그림자로 구분한다. 안쪽 여백은 20이다.
// 카드 안에 카드를 넣지 않는다. 유리 효과를 쓰지 않는다. onPress를 주면 누를 수 있는 카드가 된다.
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import { colors, radius, shadow, tint } from '@/theme';
import { NIGHT, useNight } from './Night';

export interface CardProps extends Omit<PressableProps, 'style' | 'children'> {
  children?: ReactNode;
  /** 안쪽 여백을 없앤다(줄 목록처럼 안에서 여백을 직접 잡을 때) */
  flush?: boolean;
  style?: StyleProp<ViewStyle>;
}

export function Card({ children, flush = false, style, onPress, ...rest }: CardProps) {
  const night = useNight();
  const base = [styles.card, night && styles.cardNight, flush && styles.flush, style];
  if (!onPress) return <View style={base}>{children}</View>;
  return (
    <Pressable accessibilityRole="button" onPress={onPress} {...rest} style={({ pressed }) => [base, pressed && styles.pressed]}>
      {children}
    </Pressable>
  );
}

/** 카드 안의 줄 사이에 긋는 옅은 선 */
export function Divider({ inset = 0 }: { inset?: number }) {
  const night = useNight();
  return <View style={[styles.divider, night && styles.dividerNight, { marginLeft: inset }]} />;
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: tint(0.09),
    padding: 20,
    boxShadow: shadow.card,
  },
  cardNight: { backgroundColor: NIGHT.surface, borderColor: NIGHT.line },
  flush: { padding: 0 },
  pressed: { backgroundColor: '#F1F2FB', transform: [{ scale: 0.99 }] },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: tint(0.14) },
  dividerNight: { backgroundColor: NIGHT.line },
});
