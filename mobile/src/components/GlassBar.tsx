// 떠 있는 유리 면. 스크롤되는 내용 위에 떠 있는 조작 계층(상단 바, 탭 바)에만 쓴다. 본문 카드에는 쓰지 않는다.
// - iOS 26 이상: 시스템의 실제 유리(Liquid Glass, expo-glass-effect의 GlassView)
// - 그보다 낮은 iOS: 흐림(expo-blur) 위에 반투명 흰 면
// - Android: 반투명 흰 면(흐림 없음). 글자 대비가 기기마다 달라지지 않게 거의 불투명하게 둔다
// - "투명도 줄이기"가 켜져 있으면 어느 기기에서나 불투명한 흰 면
import { BlurView } from 'expo-blur';
import { GlassView, isGlassEffectAPIAvailable, isLiquidGlassAvailable } from 'expo-glass-effect';
import { useEffect, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Platform, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { shadow } from '@/theme';

/** 이 기기에서 시스템 유리를 쓸 수 있는가 (iOS 26 이상에서만 true) */
export const HAS_LIQUID_GLASS = Platform.OS === 'ios' && isLiquidGlassAvailable() && isGlassEffectAPIAvailable();

function useReduceTransparency(): boolean {
  const [on, setOn] = useState(false);
  useEffect(() => {
    if (Platform.OS !== 'ios') return;
    let alive = true;
    AccessibilityInfo.isReduceTransparencyEnabled().then((v) => {
      if (alive) setOn(v);
    });
    const sub = AccessibilityInfo.addEventListener('reduceTransparencyChanged', setOn);
    return () => {
      alive = false;
      sub.remove();
    };
  }, []);
  return on;
}

export interface GlassBarProps {
  /** 모서리 반지름. 알약 모양이면 높이의 절반을 준다 */
  radius: number;
  style?: StyleProp<ViewStyle>;
  /** 밤 화면 위의 바: 어두운 유리 */
  dark?: boolean;
  children?: ReactNode;
}

export function GlassBar({ radius, style, dark = false, children }: GlassBarProps) {
  const reduce = useReduceTransparency();
  const shape = { borderRadius: radius };

  if (reduce) {
    return <View style={[styles.base, styles.opaque, shape, style]}>{children}</View>;
  }

  if (HAS_LIQUID_GLASS) {
    return (
      <GlassView glassEffectStyle="regular" colorScheme={dark ? 'dark' : 'light'} style={[styles.base, shape, style]}>
        {children}
      </GlassView>
    );
  }

  if (Platform.OS === 'ios') {
    return (
      <View style={[styles.base, styles.shadow, shape, style]}>
        <BlurView intensity={50} tint={dark ? 'dark' : 'light'} style={[StyleSheet.absoluteFill, styles.clip, shape]} />
        <View style={[StyleSheet.absoluteFill, styles.frost, dark && styles.frostDark, shape]} />
        {children}
      </View>
    );
  }

  return <View style={[styles.base, styles.android, shape, style]}>{children}</View>;
}

const styles = StyleSheet.create({
  base: { overflow: 'visible' },
  clip: { overflow: 'hidden' },
  shadow: { boxShadow: shadow.glass },
  frost: { backgroundColor: 'rgba(255, 255, 255, 0.66)', borderWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(255, 255, 255, 0.7)' },
  frostDark: { backgroundColor: 'rgba(30, 33, 87, 0.55)' },
  android: {
    backgroundColor: 'rgba(255, 255, 255, 0.94)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(52, 58, 140, 0.1)',
    boxShadow: shadow.glass,
  },
  opaque: { backgroundColor: '#FFFFFF', borderWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(52, 58, 140, 0.14)', boxShadow: shadow.glass },
});
