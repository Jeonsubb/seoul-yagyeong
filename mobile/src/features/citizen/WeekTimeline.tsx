// 이번 주 타임라인: 위에서 날짜(오늘부터 7일)를 고르고, 그날의 일정을 시각 기둥과 함께 보여 준다.
// 일정이 있는 날은 점으로 표시한다. 진행 중인 일정은 노란 테두리로 구분한다.
import { addDaysKst, formatKstDate, fromKst, kstDateStr, kstTimeStr } from '@shared/time';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Day, NIGHT, NightArt, SampleBadge, Text, useNight } from '@/components';
import { useLocale, useT } from '@/i18n';
import { relativeDay } from '@/lib/dates';
import { colors, layout, shadow, tint } from '@/theme';
import type { EventItem } from './api';

const LOCALE_TAG = { ko: 'ko-KR', en: 'en-US', ja: 'ja-JP' } as const;

export function WeekTimeline({ events, now, skipToday = false }: { events: EventItem[]; now: Date; skipToday?: boolean }) {
  const t = useT();
  const locale = useLocale();
  const router = useRouter();
  const night = useNight();
  const today = kstDateStr(now);
  const days = Array.from({ length: 7 }, (_, i) => addDaysKst(today, i));

  // 날짜별로 묶는다. 어젯밤에 시작해 아직 진행 중인 일정은 오늘에 넣는다
  const byDay = new Map<string, EventItem[]>();
  for (const e of events) {
    if (!e.bucket) continue;
    const d = kstDateStr(new Date(e.startAt));
    const key = d < today ? today : d;
    const list = byDay.get(key);
    if (list) list.push(e);
    else byDay.set(key, [e]);
  }
  for (const list of byDay.values()) list.sort((a, b) => Date.parse(a.startAt) - Date.parse(b.startAt));

  // 처음에는 일정이 있는 가장 가까운 날을 고른다. 오늘 밤 일정을 위에서 큰 카드로 보여 줬으면 내일부터 찾는다
  const firstWith = days.find((d) => byDay.has(d) && !(skipToday && d === today)) ?? days.find((d) => byDay.has(d)) ?? today;
  const [picked, setPicked] = useState<string | null>(null);
  const day = picked && days.includes(picked) ? picked : firstWith;
  const list = byDay.get(day) ?? [];
  const date = fromKst(day, '12:00')!;
  const weekday = new Intl.DateTimeFormat(LOCALE_TAG[locale], { weekday: 'short', timeZone: 'Asia/Seoul' });

  return (
    <View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.bleed} contentContainerStyle={styles.days} accessibilityRole="tablist">
        {days.map((d) => {
          const on = d === day;
          const n = byDay.get(d)?.length ?? 0;
          const dd = fromKst(d, '12:00')!;
          return (
            <Pressable
              key={d}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
              accessibilityLabel={`${formatKstDate(dd, locale)}, ${t('m.week.count', { n })}`}
              onPress={() => setPicked(d)}
              style={({ pressed }) => [styles.day, night && styles.dayNight, on && (night ? styles.dayOnNight : styles.dayOn), pressed && styles.pressed]}
            >
              {on && night ? (
                // 밤 화면에서 고른 날은 노란 면에 남색 글자
                <Day>
                  <Text variant="caption" weight="semibold" color="ink700">
                    {weekday.format(dd)}
                  </Text>
                  <Text weight="heavy" tabular style={styles.dayNum}>
                    {Number(d.slice(8))}
                  </Text>
                </Day>
              ) : (
                <>
                  <Text variant="caption" weight="semibold" color={on ? 'night100' : 'ink600'}>
                    {weekday.format(dd)}
                  </Text>
                  <Text weight="heavy" tabular color={on ? 'surface' : 'ink900'} style={styles.dayNum}>
                    {Number(d.slice(8))}
                  </Text>
                </>
              )}
              <View style={[styles.dot, n > 0 && styles.dotOn]} />
            </Pressable>
          );
        })}
      </ScrollView>

      <View style={styles.group}>
        <Text variant="body" weight="heavy">
          {relativeDay(now, date, locale)}
        </Text>
        <Text variant="label" weight="semibold" color="ink500" tabular>
          {formatKstDate(date, locale)} · {t('m.week.count', { n: list.length })}
        </Text>
        <View style={styles.rule} />
      </View>

      {list.length === 0 ? (
        <Text variant="label" color="ink600" style={styles.none}>
          {t('m.week.none')}
        </Text>
      ) : (
        list.map((e) => {
          const live = e.bucket === 'NOW';
          const start = kstTimeStr(new Date(e.startAt));
          const end = kstTimeStr(new Date(e.endAt));
          return (
            <Pressable
              key={e.id}
              accessibilityRole="button"
              accessibilityLabel={[live ? t('event.nowShort') : start, e.title, `${e.place.name} · ${e.place.district}`, e.sample ? t('sample.badge') : null].filter(Boolean).join(', ')}
              onPress={() => router.push(`/events/${e.id}`)}
              style={({ pressed }) => [styles.row, pressed && styles.pressed]}
            >
              <View style={styles.time}>
                <Text variant="label" weight="heavy" color={live ? 'lamp700' : 'night700'} tabular numberOfLines={1} adjustsFontSizeToFit>
                  {live ? t('event.nowShort') : start}
                </Text>
                <Text variant="caption" weight="semibold" color="ink500" tabular style={styles.timeEnd}>
                  ~{end}
                </Text>
              </View>
              <View style={[styles.card, night && styles.cardNight, live && styles.cardLive]}>
                <NightArt type={e.typeKey} style={styles.thumb} />
                <View style={styles.text}>
                  <Text variant="body" weight="bold" numberOfLines={1}>
                    {e.title}
                  </Text>
                  <View style={styles.meta}>
                    <Text variant="label" color="ink600" numberOfLines={1} style={styles.shrink}>
                      {e.place.name} · {e.place.district}
                    </Text>
                    {e.sample ? <SampleBadge label={t('sample.short')} /> : null}
                  </View>
                </View>
              </View>
            </Pressable>
          );
        })
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  shrink: { flexShrink: 1 },
  pressed: { opacity: 0.7 },
  bleed: { marginHorizontal: -layout.gutter, flexGrow: 0 },
  days: { paddingHorizontal: layout.gutter, gap: 8 },
  day: { width: 52, height: 68, alignItems: 'center', justifyContent: 'center', gap: 1, borderRadius: 18, backgroundColor: tint(0.07) },
  dayOn: { backgroundColor: colors.night900 },
  dayNight: { backgroundColor: NIGHT.fill },
  dayOnNight: { backgroundColor: colors.lamp400 },
  cardNight: { backgroundColor: NIGHT.surface, borderColor: NIGHT.line },
  dayNum: { fontSize: 19, lineHeight: 23 },
  dot: { width: 5, height: 5, borderRadius: 3, marginTop: 2 },
  dotOn: { backgroundColor: colors.morning },
  group: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 20, marginBottom: 2 },
  rule: { flex: 1, height: StyleSheet.hairlineWidth, backgroundColor: tint(0.2) },
  none: { marginTop: 12 },
  row: { flexDirection: 'row', gap: 12, marginTop: 12 },
  time: { width: 46, alignItems: 'flex-end', paddingTop: 6 },
  timeEnd: { fontSize: 11, lineHeight: 14 },
  card: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, padding: 10, borderRadius: 18, borderWidth: 1, borderColor: tint(0.09), backgroundColor: colors.surface, boxShadow: shadow.card },
  cardLive: { borderWidth: 1.5, borderColor: colors.lamp400 },
  thumb: { width: 58, height: 58, borderRadius: 14 },
  text: { flex: 1, minWidth: 0, gap: 1 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 6 },
});
