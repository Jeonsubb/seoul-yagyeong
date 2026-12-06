// 입력 칸: 테두리 없이 옅은 남색으로 채운 면(높이 54, 모서리 14). 초점을 받으면 흰색으로 바뀌고 남색 테두리가 생긴다.
// 도움말(hint)은 형식이 필요할 때만 한 구절로 쓴다. error를 주면 도움말 대신 오류를 보여 준다.
import { useState } from 'react';
import { StyleSheet, TextInput, View, type StyleProp, type TextInputProps, type ViewStyle } from 'react-native';
import { colors, fontSize, layout, radius, tint } from '@/theme';
import { NIGHT, useNight } from './Night';
import { Text, useTextScale } from './Text';

export interface TextFieldProps extends TextInputProps {
  label?: string;
  hint?: string;
  /** 이 칸의 오류 문구(ApiError.fieldErrors의 값) */
  error?: string | null;
  containerStyle?: StyleProp<ViewStyle>;
}

export function TextField({ label, hint, error, containerStyle, style, onFocus, onBlur, multiline, ...rest }: TextFieldProps) {
  const [focused, setFocused] = useState(false);
  const night = useNight();
  const scale = useTextScale();
  return (
    <View style={containerStyle}>
      {label ? (
        <Text variant="label" weight="semibold" color="ink700" style={styles.label}>
          {label}
        </Text>
      ) : null}
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={night ? '#9197CC' : colors.ink500}
        selectionColor={colors.night700}
        cursorColor={colors.night700}
        multiline={multiline}
        {...rest}
        onFocus={(e) => {
          setFocused(true);
          onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          onBlur?.(e);
        }}
        style={[
          styles.input,
          { fontSize: fontSize.lg * scale },
          multiline && styles.multiline,
          night && styles.inputNight,
          focused && (night ? styles.focusedNight : styles.focused),
          !!error && styles.invalid,
          style,
        ]}
      />
      {error ? (
        <Text variant="label" weight="semibold" color="danger" style={styles.below} accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : hint ? (
        <Text variant="label" color="ink600" style={styles.below}>
          {hint}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  label: { marginBottom: 8 },
  input: {
    minHeight: layout.controlHeight,
    borderRadius: radius.input,
    borderWidth: 1.5,
    borderColor: 'transparent',
    backgroundColor: tint(0.06),
    paddingHorizontal: 16,
    paddingVertical: 12,
    color: colors.ink900,
  },
  multiline: { minHeight: 120, textAlignVertical: 'top' },
  focused: { backgroundColor: colors.surface, borderColor: colors.night700 },
  inputNight: { backgroundColor: NIGHT.fill, color: '#FFFFFF' },
  focusedNight: { backgroundColor: NIGHT.raised, borderColor: '#B9C2FF' },
  invalid: { borderColor: colors.danger },
  below: { marginTop: 6 },
});
