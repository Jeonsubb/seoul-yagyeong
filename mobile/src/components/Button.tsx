// 버튼: 큼직한 둥근 사각형(높이 54, 모서리 16). small은 높이 44, 모서리 12.
// - primary: 등불 노랑. 화면마다 하나만 둔다.
// - secondary: 테두리 없는 옅은 남색 면. danger: 위험한 동작(취소, 삭제). ghost: 글자만.
// 누르면 살짝 줄어든다. loading이면 누를 수 없고 글자 대신 돌아가는 표시가 보인다.
import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import { colors, dangerTint, layout, radius, tint, type ColorName } from '@/theme';
import { Day, NIGHT, useNight } from './Night';
import { Text } from './Text';

export type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'ghost';

export interface ButtonProps extends Omit<PressableProps, 'children' | 'style'> {
  title: string;
  variant?: ButtonVariant;
  small?: boolean;
  loading?: boolean;
  /** 글자 앞에 놓는 아이콘 */
  icon?: ReactNode;
  /** 기본은 가로를 채운다. false면 내용 폭만큼만 차지한다 */
  block?: boolean;
  style?: StyleProp<ViewStyle>;
}

const BG: Record<ButtonVariant, string> = {
  primary: colors.lamp400,
  secondary: tint(0.14),
  danger: dangerTint(0.1),
  ghost: 'transparent',
};
const FG: Record<ButtonVariant, ColorName> = { primary: 'ink900', secondary: 'ink900', danger: 'danger', ghost: 'ink700' };

export function Button({ title, variant = 'primary', small = false, loading = false, disabled, icon, block = true, style, ...rest }: ButtonProps) {
  const off = disabled || loading;
  const night = useNight();
  // 밤 화면: 노란 버튼의 글자는 남색 그대로, 보조 버튼은 흰 기운의 면에 흰 글자
  const label = (
    <Text variant={small ? 'body' : 'lead'} weight="semibold" color={FG[variant]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85} style={styles.label}>
      {title}
    </Text>
  );
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!off, busy: loading }}
      disabled={off}
      {...rest}
      style={({ pressed }) => [
        styles.base,
        small ? styles.small : styles.large,
        { backgroundColor: night && variant === 'secondary' ? NIGHT.fill : BG[variant] },
        !block && styles.inline,
        off && !loading && styles.disabled,
        pressed && styles.pressed,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={colors[FG[variant]]} />
      ) : (
        <View style={styles.row}>
          {variant === 'primary' ? (
            <Day>
              {icon}
              {label}
            </Day>
          ) : (
            <>
              {icon}
              {label}
            </>
          )}
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: { alignItems: 'center', justifyContent: 'center', alignSelf: 'stretch' },
  large: { minHeight: layout.controlHeight, borderRadius: radius.lg, paddingHorizontal: 20, paddingVertical: 10 },
  small: { minHeight: layout.controlHeightSm, borderRadius: radius.md, paddingHorizontal: 14, paddingVertical: 6 },
  inline: { alignSelf: 'flex-start' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 6, maxWidth: '100%' },
  label: { flexShrink: 1 },
  disabled: { opacity: 0.4 },
  pressed: { opacity: 0.85, transform: [{ scale: 0.97 }] },
});
