// 완료 축하: 야치(celebrate)가 통통 뛰고, 잠깐 뒤에 다음 화면으로 넘어간다. 가운데 정렬은 축하 화면에만 쓴다(DESIGN.md).
// "동작 줄이기"가 켜져 있으면 뛰지 않는다.
import * as Haptics from 'expo-haptics';
import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Text, Yachi } from '@/components';
import { colors, layout } from '@/theme';

export interface CelebrationProps {
  title: string;
  body?: string;
  /** 넘어갈 곳의 버튼 이름 */
  actionLabel: string;
  onDone: () => void;
  /** 버튼을 누르지 않아도 이만큼 뒤에 넘어간다(ms). 0이면 기다리지 않는다 */
  autoMs?: number;
}

export function Celebration({ title, body, actionLabel, onDone, autoMs = 2400 }: CelebrationProps) {
  const insets = useSafeAreaInsets();
  const [jump] = useState(() => new Animated.Value(0));
  const [fade] = useState(() => new Animated.Value(0));
  const latest = useRef({ title, body, autoMs, onDone });
  const fired = useRef(false);

  useEffect(() => {
    latest.current = { title, body, autoMs, onDone };
  });

  const finish = () => {
    if (fired.current) return;
    fired.current = true;
    latest.current.onDone();
  };

  // 처음 나타날 때 한 번만 돈다
  useEffect(() => {
    const first = latest.current;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
    AccessibilityInfo.announceForAccessibility(`${first.title}${first.body ? ` ${first.body}` : ''}`);
    let loop: Animated.CompositeAnimation | null = null;
    let alive = true;
    Animated.timing(fade, { toValue: 1, duration: 220, easing: Easing.out(Easing.quad), useNativeDriver: true }).start();
    AccessibilityInfo.isReduceMotionEnabled()
      .then((reduce) => {
        if (!alive || reduce) return;
        loop = Animated.loop(
          Animated.sequence([
            Animated.timing(jump, { toValue: 1, duration: 260, easing: Easing.out(Easing.quad), useNativeDriver: true }),
            Animated.timing(jump, { toValue: 0, duration: 260, easing: Easing.in(Easing.quad), useNativeDriver: true }),
            Animated.delay(120),
          ]),
          { iterations: 3 },
        );
        loop.start();
      })
      .catch(() => undefined);
    const timer =
      first.autoMs > 0
        ? setTimeout(() => {
            if (fired.current) return;
            fired.current = true;
            latest.current.onDone();
          }, first.autoMs)
        : null;
    return () => {
      alive = false;
      loop?.stop();
      if (timer) clearTimeout(timer);
    };
  }, [jump, fade]);

  return (
    <View style={[styles.root, { paddingTop: insets.top + 24, paddingBottom: Math.max(insets.bottom, 12) }]}>
      <Animated.View style={[styles.center, { opacity: fade }]}>
        <Animated.View style={{ transform: [{ translateY: jump.interpolate({ inputRange: [0, 1], outputRange: [0, -18] }) }] }}>
          <Yachi expression="celebrate" size={176} label="축하하는 야치" />
        </Animated.View>
        <Text variant="title" align="center" accessibilityRole="header" style={styles.title}>
          {title}
        </Text>
        {body ? (
          <Text variant="lead" color="ink600" align="center">
            {body}
          </Text>
        ) : null}
      </Animated.View>
      <Button title={actionLabel} onPress={finish} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.paper, paddingHorizontal: layout.gutter },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8, paddingBottom: 40 },
  title: { marginTop: 16 },
});
