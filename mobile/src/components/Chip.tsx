// 칩: 알약 모양.
// - onPress가 없으면 정보 표시용 작은 칩(12px, 옅은 남색 면).
// - onPress가 있으면 고르는 칩(높이 44). 고른 칩은 밤하늘 남색 면에 흰 글자다.
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { colors, radius, tint } from '@/theme';
import { Day, NIGHT, useNight } from './Night';
import { Text } from './Text';

export interface ChipProps {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  /** 글자 앞에 놓는 아이콘 */
  icon?: ReactNode;
  /** 표시용 칩의 색: 기본(옅은 남색), night(진한 남색), lamp(노랑), success, danger */
  tone?: 'default' | 'night' | 'lamp' | 'success' | 'danger';
  style?: StyleProp<ViewStyle>;
}

const TONE_BG = { default: tint(0.12), night: colors.night900, lamp: colors.lamp400, success: 'rgba(23, 104, 63, 0.12)', danger: 'rgba(179, 38, 30, 0.1)' } as const;
const TONE_FG = { default: 'ink700', night: 'surface', lamp: 'ink900', success: 'mint600', danger: 'danger' } as const;

export function Chip({ label, selected = false, onPress, icon, tone = 'default', style }: ChipProps) {
  const night = useNight();
  if (!onPress) {
    const text = (
      <Text variant="caption" weight="semibold" color={TONE_FG[tone]} style={styles.badgeText}>
        {label}
      </Text>
    );
    return (
      <View style={[styles.badge, { backgroundColor: night && tone === 'default' ? NIGHT.fill : night && tone === 'night' ? '#343A8C' : TONE_BG[tone] }, style]}>
        {icon}
        {tone === 'lamp' ? <Day>{text}</Day> : text}
      </View>
    );
  }
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => [styles.choice, selected ? (night ? styles.choiceOnNight : styles.choiceOn) : night ? styles.choiceOffNight : styles.choiceOff, pressed && styles.pressed, style]}
    >
      {icon}
      {selected && night ? (
        // 밤 화면에서 고른 칩은 노란 면에 남색 글자
        <Day>
          <Text variant="body" weight="semibold">
            {label}
          </Text>
        </Day>
      ) : (
        <Text variant="body" weight="semibold" color={selected ? 'surface' : 'ink800'}>
          {label}
        </Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  badge: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 4, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 4 },
  badgeText: { lineHeight: 16 },
  choice: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: radius.pill, paddingHorizontal: 16, paddingVertical: 8 },
  choiceOff: { backgroundColor: tint(0.1) },
  choiceOn: { backgroundColor: colors.night900 },
  choiceOffNight: { backgroundColor: NIGHT.fill },
  choiceOnNight: { backgroundColor: colors.lamp400 },
  pressed: { opacity: 0.8 },
});
