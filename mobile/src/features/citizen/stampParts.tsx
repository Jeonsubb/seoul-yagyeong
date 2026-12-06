// 밤 도장판의 작은 부품: 등불 칸(오늘 밤 목표까지 몇 칸 찼는지), 도장 한 줄, 오늘 밤 지나온 길의 한 걸음.
import { TRAIL_GOAL, type Stamp } from '@shared/domain/trail';
import { kstTimeStr } from '@shared/time';
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { Icon, SampleBadge, Text, Day } from '@/components';
import { useT } from '@/i18n';
import { colors, tint } from '@/theme';

/** 등불 칸. 색만으로 알리지 않게 화면 낭독기에는 "도장 n개, 목표 3개"로 읽힌다(옆에 숫자도 함께 적는다). */
export function Lamps({ count, size = 24, dark = false }: { count: number; size?: number; dark?: boolean }) {
  const t = useT();
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={t('stamps.lampsAria', { count, goal: TRAIL_GOAL })} style={styles.lamps}>
      {Array.from({ length: TRAIL_GOAL }, (_, i) => (
        <View key={i} style={[{ width: size, height: size, borderRadius: size / 2 }, i < count ? (dark ? styles.lampGlow : styles.lampOn) : dark ? styles.lampOffDark : styles.lampOff]} />
      ))}
    </View>
  );
}

/** 도장 한 줄. index를 주면 순서 번호를 붙인다(오늘 밤 지나온 길). 누르면 그 콘텐츠로 간다. */
export function StampRow({ stamp, index }: { stamp: Stamp; index?: number }) {
  const t = useT();
  const router = useRouter();
  const sub = `${stamp.placeName} · ${stamp.district} · ${kstTimeStr(new Date(stamp.at))}`;
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={[index != null ? `${index + 1}` : null, stamp.title, stamp.sample ? t('sample.badge') : null, sub].filter(Boolean).join(', ')}
      onPress={() => router.push(`/events/${stamp.slotId}`)}
      style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
    >
      {index != null ? (
        <View style={styles.order}>
          <Day>
            <Text variant="label" weight="bold" tabular>
              {index + 1}
            </Text>
          </Day>
        </View>
      ) : null}
      <View style={styles.rowText}>
        <View style={styles.rowTitle}>
          <Text variant="body" weight="semibold" style={styles.rowTitleText}>
            {stamp.title}
          </Text>
          {stamp.sample ? <SampleBadge label={t('sample.short')} /> : null}
        </View>
        <Text variant="label" color="ink600" tabular>
          {sub}
        </Text>
      </View>
      <Icon name="chevron" size={16} color="ink300" />
    </Pressable>
  );
}

/**
 * 오늘 밤 지나온 길의 한 걸음. 왼쪽에 번호 점과 다음 걸음으로 이어지는 선, 오른쪽에 제목과 장소·시각.
 * pending이면 아직 찍지 않은 다음 도장 자리(점선 테두리의 빈 점)다.
 */
export function TrailStep({ stamp, index, last, pending }: { stamp?: Stamp; index: number; last: boolean; pending?: { title: string; hint: string } }) {
  const t = useT();
  const router = useRouter();
  const dot = (
    <View style={styles.stepLeft}>
      <View style={[styles.stepDot, pending && styles.stepDotNext]}>
        {pending ? (
          <Text variant="label" weight="heavy" color="ink500" tabular>
            {index + 1}
          </Text>
        ) : (
          <Day>
            <Text variant="label" weight="heavy" tabular>
              {index + 1}
            </Text>
          </Day>
        )}
      </View>
      {last ? null : <View style={styles.stepLine} />}
    </View>
  );
  if (!stamp || pending) {
    return (
      <View style={styles.step}>
        {dot}
        <View style={styles.stepText}>
          <Text variant="body" weight="bold" color="ink500">
            {pending?.title}
          </Text>
          <Text variant="label" color="ink600">
            {pending?.hint}
          </Text>
        </View>
      </View>
    );
  }
  const sub = `${stamp.placeName} · ${kstTimeStr(new Date(stamp.at))}`;
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={[`${index + 1}`, stamp.title, stamp.sample ? t('sample.badge') : null, sub].filter(Boolean).join(', ')}
      onPress={() => router.push(`/events/${stamp.slotId}`)}
      style={({ pressed }) => [styles.step, pressed && styles.stepPressed]}
    >
      {dot}
      <View style={styles.stepText}>
        <View style={styles.rowTitle}>
          <Text variant="body" weight="bold" style={styles.rowTitleText}>
            {stamp.title}
          </Text>
          {stamp.sample ? <SampleBadge label={t('sample.short')} /> : null}
        </View>
        <Text variant="label" color="ink600" tabular>
          {sub}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  step: { flexDirection: 'row', gap: 12, minHeight: 58 },
  stepPressed: { opacity: 0.6 },
  stepLeft: { width: 28, alignItems: 'center' },
  stepDot: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.lamp400 },
  stepDotNext: { backgroundColor: 'transparent', borderWidth: 2, borderStyle: 'dashed', borderColor: tint(0.45) },
  stepLine: { flex: 1, width: 2, marginVertical: 3, borderRadius: 1, backgroundColor: tint(0.22) },
  stepText: { flex: 1, gap: 1, paddingTop: 3, paddingBottom: 12 },
  lamps: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  lampOn: { backgroundColor: colors.lamp400, borderWidth: 1, borderColor: colors.lamp500 },
  lampOff: { backgroundColor: tint(0.05), borderWidth: 1, borderColor: tint(0.2) },
  // 남색 카드 위: 켜진 등불은 빛이 번지고, 꺼진 등불은 흰 테두리만
  lampGlow: { backgroundColor: colors.lamp400, borderWidth: 2, borderColor: colors.lamp400, boxShadow: '0 0 14px rgba(255, 210, 63, 0.8)' },
  lampOffDark: { borderWidth: 2, borderColor: 'rgba(255, 255, 255, 0.3)' },
  row: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 10 },
  rowPressed: { backgroundColor: tint(0.04) },
  order: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.lamp400 },
  rowText: { flex: 1, gap: 1 },
  rowTitle: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 },
  rowTitleText: { flexShrink: 1 },
});
