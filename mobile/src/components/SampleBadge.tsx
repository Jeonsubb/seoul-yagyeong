// "예시 데이터" 표시: 점선 테두리의 알약 배지. 실제 운영 정보가 아닌 시연용 데이터(isSample)에는 반드시 붙인다.
// 점선은 이 표시에만 쓴다. 눈에 띄되 색으로 경쟁하지 않는다. 글을 줄일 때도 이 표시는 빼지 않는다(DESIGN.md).
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useT } from '@/i18n';
import { radius, tint } from '@/theme';
import { useNight } from './Night';
import { Text } from './Text';

export interface SampleBadgeProps {
  /** 기본은 "예시 데이터". 짧게 쓸 때는 t('sample.short'), 계정이면 t('m.login.demo.badge') */
  label?: string;
  /** 남색 카드 위에 놓을 때: 흰 점선과 흰 글자 */
  dark?: boolean;
  style?: StyleProp<ViewStyle>;
}

export function SampleBadge({ label, dark = false, style }: SampleBadgeProps) {
  const t = useT();
  const night = useNight();
  return (
    <View accessible accessibilityLabel={label ?? t('sample.badge')} accessibilityHint={t('sample.title')} style={[styles.badge, (dark || night) && styles.badgeDark, style]}>
      <Text variant="caption" weight="semibold" color={dark ? 'surface' : 'ink600'} style={styles.text}>
        {label ?? t('sample.badge')}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignSelf: 'flex-start',
    borderRadius: radius.pill,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: tint(0.4),
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  badgeDark: { borderColor: 'rgba(255, 255, 255, 0.6)' },
  text: { fontSize: 11, lineHeight: 14 },
});
