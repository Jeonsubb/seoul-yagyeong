// 밤 도장판의 작은 부품: 등불 칸(오늘 밤 목표까지 몇 칸 찼는지), 첫 화면의 도장판 입구, 도장 한 줄.
import { tonightTrail, TRAIL_GOAL, type Stamp } from '@shared/domain/trail';
import { kstTimeStr } from '@shared/time';
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { Card, Icon, SampleBadge, Text } from '@/components';
import { useT } from '@/i18n';
import { useStamps } from '@/stores';
import { colors, tint } from '@/theme';

/** 등불 칸. 색만으로 알리지 않게 화면 낭독기에는 "도장 n개, 목표 3개"로 읽힌다(옆에 숫자도 함께 적는다). */
export function Lamps({ count, size = 24 }: { count: number; size?: number }) {
  const t = useT();
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={t('stamps.lampsAria', { count, goal: TRAIL_GOAL })} style={styles.lamps}>
      {Array.from({ length: TRAIL_GOAL }, (_, i) => (
        <View key={i} style={[{ width: size, height: size, borderRadius: size / 2 }, i < count ? styles.lampOn : styles.lampOff]} />
      ))}
    </View>
  );
}

/** 첫 화면의 도장판 입구: 오늘 밤 몇 곳을 이었는지 한 줄로 보여 준다. 누르면 도장판 탭으로 옮긴다. */
export function StampEntry({ now }: { now: Date }) {
  const t = useT();
  const router = useRouter();
  const { stamps } = useStamps();
  const count = tonightTrail(stamps, now).length;
  const sub = count > 0 ? t('stamps.entry.active', { n: count }) : t('stamps.entry.idle');
  return (
    <Card flush style={styles.entry} accessibilityRole="link" accessibilityLabel={`${t('stamps.title')}, ${sub}`} onPress={() => router.navigate('/(citizen)/stamps')}>
      <View style={styles.entryRow}>
        <Lamps count={Math.min(count, TRAIL_GOAL)} size={14} />
        <View style={styles.entryText}>
          <Text variant="body" weight="semibold">
            {t('stamps.title')}
          </Text>
          <Text variant="label" color="ink600">
            {sub}
          </Text>
        </View>
        <Icon name="chevron" size={18} color="ink300" />
      </View>
    </Card>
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
          <Text variant="label" weight="bold" tabular>
            {index + 1}
          </Text>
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

const styles = StyleSheet.create({
  lamps: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  lampOn: { backgroundColor: colors.lamp400, borderWidth: 1, borderColor: colors.lamp500 },
  lampOff: { backgroundColor: tint(0.05), borderWidth: 1, borderColor: tint(0.2) },
  entry: { marginTop: 12 },
  entryRow: { minHeight: 60, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20, paddingVertical: 12 },
  entryText: { flex: 1, gap: 1 },
  row: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 10 },
  rowPressed: { backgroundColor: tint(0.04) },
  order: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.lamp400 },
  rowText: { flex: 1, gap: 1 },
  rowTitle: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 },
  rowTitleText: { flexShrink: 1 },
});
