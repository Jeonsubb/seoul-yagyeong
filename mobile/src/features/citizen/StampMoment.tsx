// 도장 찍는 순간: 방문 확인을 마치면 화면 전체가 밤하늘로 바뀌고 야치의 초롱이 켜진다.
// 몇 번째 도장인지(도장 모양의 숫자), 오늘 밤 등불 칸, 연속으로 나온 밤 수, 걸어갈 수 있는 다음 자리를 한 번에 보여 준다.
// 동작 줄이기를 켠 기기에서는 움직임 없이 같은 내용을 보여 준다.
import type { ContentTypeKey } from '@shared/domain/content-types';
import { TRAIL_GOAL } from '@shared/domain/trail';
import { useEffect, useState } from 'react';
import { Animated, Easing, Modal, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Icon, NightArt, Text } from '@/components';
import { useT } from '@/i18n';
import { colors } from '@/theme';
import { Lamps } from './stampParts';
import { MovingYachi, useReduceMotion } from './ui';

export interface StampMomentProps {
  visible: boolean;
  onClose: () => void;
  /** 오늘 밤 몇 번째 도장인지 */
  count: number;
  /** 야치의 한마디(첫 문장) */
  title: string;
  /** 방금 다녀온 곳 */
  sub: string;
  /** 연속으로 나온 밤 수. 2 이상일 때만 보인다 */
  streak: number;
  next?: { title: string; typeKey: ContentTypeKey; line: string; onPress: () => void } | null;
  /** 근처 참여 상점의 쿠폰을 받을 수 있으면 그 화면을 여는 함수 */
  onCoupon?: (() => void) | null;
}

export function StampMoment({ visible, onClose, count, title, sub, streak, next, onCoupon }: StampMomentProps) {
  const t = useT();
  const insets = useSafeAreaInsets();
  const still = useReduceMotion();
  const [seal] = useState(() => new Animated.Value(0));
  const [halo] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (!visible) return undefined;
    if (still) {
      seal.setValue(1);
      return undefined;
    }
    seal.setValue(0);
    Animated.spring(seal, { toValue: 1, friction: 4, tension: 120, delay: 250, useNativeDriver: true }).start();
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(halo, { toValue: 1, duration: 1100, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
        Animated.timing(halo, { toValue: 0, duration: 1100, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [visible, still, seal, halo]);

  return (
    <Modal visible={visible} animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <View style={styles.root} accessibilityViewIsModal>
        <Pressable accessibilityRole="button" accessibilityLabel={t('m.common.close')} onPress={onClose} hitSlop={8} style={[styles.close, { top: insets.top + 8 }]}>
          <Icon name="close" size={20} color="surface" strokeWidth={2.2} />
        </Pressable>

        <View style={styles.stage}>
          <Animated.View pointerEvents="none" style={[styles.halo, { opacity: halo.interpolate({ inputRange: [0, 1], outputRange: [0.75, 1] }), transform: [{ scale: halo.interpolate({ inputRange: [0, 1], outputRange: [0.92, 1.08] }) }] }]} />
          <MovingYachi expression="celebrate" glow={3} motion={still ? 'none' : 'bounce'} size={220} label={t('pamini.celebrating')} />
          <Animated.View style={[styles.seal, { transform: [{ scale: seal }, { rotate: '-12deg' }] }]}>
            <Text weight="heavy" tabular style={styles.sealText}>
              {count}
            </Text>
          </Animated.View>
        </View>

        <Text variant="hero" color="surface" accessibilityRole="header" accessibilityLiveRegion="polite" style={styles.title}>
          {title}
        </Text>
        <Text variant="body" style={styles.sub} numberOfLines={2}>
          {sub}
        </Text>
        <View style={styles.lamps}>
          <Lamps count={Math.min(count, TRAIL_GOAL)} size={34} dark />
        </View>
        {streak >= 2 ? (
          <View style={styles.streak}>
            <Text variant="label" weight="bold" color="lamp300">
              {t('m.stamps.streak', { n: streak })}
            </Text>
          </View>
        ) : null}

        <View style={[styles.bottom, { paddingBottom: Math.max(insets.bottom, 16) + 8 }]}>
          {next ? (
            <Pressable accessibilityRole="link" accessibilityLabel={`${next.line}, ${next.title}`} onPress={next.onPress} style={({ pressed }) => [styles.next, pressed && styles.pressed]}>
              <NightArt type={next.typeKey} style={styles.nextArt} />
              <View style={styles.nextText}>
                <Text variant="label" style={styles.nextLine} numberOfLines={1}>
                  {next.line}
                </Text>
                <Text variant="lead" weight="bold" color="surface" numberOfLines={1}>
                  {next.title}
                </Text>
              </View>
            </Pressable>
          ) : null}
          {/* 도장을 쿠폰으로 바꿀 수 있으면 그것이 이 화면의 주 버튼이다. 다음 자리는 위의 카드로 연다 */}
          {onCoupon ? <Button title={t('m.coupon.get')} onPress={onCoupon} /> : <Button title={next ? t('m.stamps.nextGo') : t('m.stamps.ok')} onPress={next ? next.onPress : onClose} />}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, alignItems: 'center', backgroundImage: 'radial-gradient(120% 80% at 50% 30%, #343A8C 0%, #1E2157 45%, #11132F 100%)' },
  close: { position: 'absolute', right: 20, width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255, 255, 255, 0.14)', zIndex: 2 },
  stage: { marginTop: '34%', width: 300, height: 250, alignItems: 'center', justifyContent: 'center' },
  halo: { position: 'absolute', width: 300, height: 300, borderRadius: 150, backgroundImage: 'radial-gradient(circle, rgba(255, 210, 63, 0.55) 0%, rgba(255, 210, 63, 0) 68%)' },
  // 도장: 노란 동그라미에 오늘 밤 몇 번째인지
  seal: { position: 'absolute', right: 6, top: 0, width: 74, height: 74, borderRadius: 37, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.lamp400, boxShadow: '0 0 0 6px rgba(255, 210, 63, 0.25)' },
  sealText: { fontSize: 30, lineHeight: 36 },
  title: { marginTop: 18, paddingHorizontal: 24, textAlign: 'center' },
  sub: { marginTop: 6, paddingHorizontal: 32, textAlign: 'center', color: '#C7CFFC' },
  lamps: { marginTop: 22 },
  streak: { marginTop: 18, height: 32, justifyContent: 'center', borderRadius: 16, backgroundColor: 'rgba(255, 255, 255, 0.12)', paddingHorizontal: 14 },
  bottom: { position: 'absolute', left: 16, right: 16, bottom: 0, gap: 12 },
  next: { flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 24, padding: 12, backgroundColor: 'rgba(255, 255, 255, 0.12)', borderWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(255, 255, 255, 0.2)' },
  nextArt: { width: 64, height: 64, borderRadius: 16 },
  nextText: { flex: 1, minWidth: 0, gap: 1 },
  nextLine: { color: '#C7CFFC' },
  pressed: { opacity: 0.7 },
});
