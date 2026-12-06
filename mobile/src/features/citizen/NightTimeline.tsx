// 오늘 밤 시간표: 18시부터 다음 날 6시까지의 띠 위에, 오늘 밤 콘텐츠가 열리는 시간대와 지금 시각을 그린다.
// 장식이 아니라 실제 일정이다. 값은 화면에 이미 있는 콘텐츠의 시작·종료 시각뿐이다(웹의 NightTimeline과 같은 계산).
import { addDaysKst, fromKst, kstDateStr, kstTimeStr, nightDayStr } from '@shared/time';
import { StyleSheet, View } from 'react-native';
import { Card, NIGHT, Text, useNight } from '@/components';
import { useT } from '@/i18n';
import { colors } from '@/theme';

const TICKS = ['18', '21', '24', '03', '06'];
const COMPACT_TICKS = ['18', '24', '06'];

/**
 * compact는 카드 없이 한 줄로 그린다(첫 화면의 야경 카드 바로 아래): 왼쪽에 "지금 21:30", 오른쪽에 띠와 18·24·06 눈금.
 */
export function NightTimeline({ events, now, compact = false }: { events: { startAt: string; endAt: string; bucket: 'NOW' | 'SOON' | 'WEEK' | null }[]; now: Date; compact?: boolean }) {
  const t = useT();
  const night = useNight();
  const tonight = events.filter((e) => e.bucket === 'NOW' || e.bucket === 'SOON');

  // 시간표의 구간: 그 밤의 18시부터 다음 날 6시까지.
  // 새벽(6시 전)에는 지난밤 구간을 쓰되, 그 구간에 걸친 콘텐츠가 없으면 오늘 저녁 구간을 미리 보여 준다.
  const windowOf = (day: string) => ({ from: fromKst(day, '18:00')!.getTime(), to: fromKst(addDaysKst(day, 1), '06:00')!.getTime() });
  const barsIn = (w: { from: number; to: number }) => {
    const pos = (ms: number) => Math.max(0, Math.min(100, ((ms - w.from) / (w.to - w.from)) * 100));
    return tonight
      .map((e) => ({ left: pos(Date.parse(e.startAt)), right: pos(Date.parse(e.endAt)) }))
      .filter((b) => b.right > b.left)
      .sort((a, b) => a.left - b.left);
  };
  let win = windowOf(nightDayStr(now));
  let bars = barsIn(win);
  if (bars.length === 0 && kstDateStr(now) !== nightDayStr(now)) {
    win = windowOf(kstDateStr(now));
    bars = barsIn(win);
  }
  // 겹치는 시간대는 하나의 띠로 합친다
  const merged: { left: number; right: number }[] = [];
  for (const b of bars) {
    const last = merged[merged.length - 1];
    if (last && b.left <= last.right) last.right = Math.max(last.right, b.right);
    else merged.push({ ...b });
  }
  const nowIn = now.getTime() >= win.from && now.getTime() <= win.to;
  const nowPct = ((now.getTime() - win.from) / (win.to - win.from)) * 100;
  const status = nowIn ? t('timeline.nowAt', { time: kstTimeStr(now) }) : t('timeline.beforeNight');

  const track = (
    <View style={[styles.trackWrap, compact && styles.trackCompact]}>
      <View style={[styles.track, night && { backgroundColor: NIGHT.fill }]}>
        {merged.map((b, i) => (
          <View key={i} style={[styles.band, night && { backgroundColor: '#B9C2FF' }, { left: `${b.left}%`, width: `${Math.max(1.5, b.right - b.left)}%` }]} />
        ))}
      </View>
      {nowIn ? <View style={[styles.now, { left: `${nowPct}%` }]} /> : null}
    </View>
  );
  const aria = `${t('timeline.title')}. ${status} ${t('timeline.count', { n: tonight.length })}`;

  if (compact) {
    return (
      <View accessible accessibilityRole="image" accessibilityLabel={aria} style={styles.strip}>
        <Text variant="label" weight="bold" color="ink800" tabular style={styles.stripLabel}>
          {status}
        </Text>
        <View style={styles.stripTrack}>
          {track}
          <View style={styles.ticks}>
            {COMPACT_TICKS.map((h) => (
              <Text key={h} variant="caption" weight="medium" color="ink600" tabular style={styles.tick}>
                {h}
              </Text>
            ))}
          </View>
        </View>
      </View>
    );
  }

  return (
    <Card style={styles.card}>
      <View accessible accessibilityRole="image" accessibilityLabel={aria}>
        <View style={styles.head}>
          <Text variant="label" weight="semibold" color="ink800">
            {t('timeline.title')}
          </Text>
          <Text variant="caption" color="ink600" tabular>
            {status}
          </Text>
        </View>
        {track}
        <View style={styles.ticks}>
          {TICKS.map((h) => (
            <Text key={h} variant="caption" weight="medium" color="ink600" tabular style={styles.tick}>
              {h}
            </Text>
          ))}
        </View>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { marginTop: 12, paddingVertical: 14 },
  strip: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, marginTop: 16, paddingHorizontal: 4 },
  stripLabel: { marginTop: 0, minWidth: 70 },
  stripTrack: { flex: 1 },
  trackCompact: { marginTop: 1.5 },
  head: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 8 },
  trackWrap: { marginTop: 14, height: 16, justifyContent: 'center' },
  track: { height: 10, borderRadius: 5, backgroundColor: colors.night100, overflow: 'hidden' },
  band: { position: 'absolute', top: 0, bottom: 0, borderRadius: 5, backgroundColor: colors.night700 },
  // "지금" 표시: 2026년 서울색 모닝옐로우. 흰 테두리로 띠와 구분한다
  now: { position: 'absolute', top: 0, width: 16, height: 16, marginLeft: -8, borderRadius: 8, borderWidth: 3, borderColor: colors.surface, backgroundColor: colors.morning, boxShadow: '0 0 0 1px rgba(30, 33, 87, 0.12)' },
  ticks: { marginTop: 4, flexDirection: 'row', justifyContent: 'space-between' },
  tick: { fontSize: 11, lineHeight: 14 },
});
