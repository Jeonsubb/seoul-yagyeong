// 안내 상자.
// - info: 옅은 남색 면(일반 안내)
// - warn: 위험색(오류, 주의). 색만으로 뜻을 전하지 않게 문구를 함께 쓴다
// - sample: 점선 테두리(예시 데이터 안내). 점선은 예시 표시에만 쓴다
import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { dangerTint, radius, tint } from '@/theme';
import { NIGHT, useNight } from './Night';
import { Text } from './Text';

export interface NoticeProps {
  tone?: 'info' | 'warn' | 'sample';
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}

export function Notice({ tone = 'info', children, style }: NoticeProps) {
  const night = useNight();
  return (
    <View accessibilityRole={tone === 'warn' ? 'alert' : undefined} style={[styles.base, styles[tone], night && tone === 'info' && { backgroundColor: NIGHT.fill }, night && tone === 'sample' && { borderColor: 'rgba(255, 255, 255, 0.4)' }, style]}>
      {typeof children === 'string' ? (
        <Text variant="body" color={tone === 'warn' ? 'danger' : tone === 'sample' ? 'ink700' : 'ink800'}>
          {children}
        </Text>
      ) : (
        children
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  base: { borderRadius: radius.lg, borderWidth: 1, paddingHorizontal: 16, paddingVertical: 12 },
  info: { borderColor: 'transparent', backgroundColor: tint(0.08) },
  warn: { borderColor: dangerTint(0.25), backgroundColor: dangerTint(0.05) },
  sample: { borderColor: tint(0.3), borderStyle: 'dashed', backgroundColor: 'transparent' },
});
