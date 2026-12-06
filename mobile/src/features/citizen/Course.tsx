// 오늘 밤 코스: 걸어서 이을 수 있는 자리를 두세 곳 묶어 보여 준다.
// 서울시 문화행사(공공데이터)가 가까이 있으면 거기서 시작해 골목의 서울야경 자리로 이어지게 한다(대회 주제 "골목 연결").
// 묶는 규칙(buildCourses): 오늘 밤 열리는 서울야경 자리를 기준으로, 앞뒤 자리 사이가 MAX_HOP_M(직선거리) 안인 곳을 가까운 순으로 잇는다.
// 걷는 시간은 직선거리로 어림한 값이다.
import { walkMinutes } from '@shared/domain/trail';
import { haversineM } from '@shared/geo';
import { kstTimeStr } from '@shared/time';
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { Button, Day, NIGHT, NightArt, SampleBadge, Text, useNight, type NightArtKind } from '@/components';
import { useT, type AppTranslate } from '@/i18n';
import { colors, radius, shadow, tint } from '@/theme';
import type { EventItem, OutsideItem } from './api';
import { outsideArt } from './outside';

/** 코스에서 앞뒤 자리 사이의 최대 거리(직선, 미터) */
export const MAX_HOP_M = 1200;
const MAX_STOPS = 3;

export type Stop = { kind: 'event'; e: EventItem; lat: number; lng: number } | { kind: 'outside'; o: OutsideItem; lat: number; lng: number };
export interface Course {
  area: string;
  stops: Stop[];
  /** 자리 사이를 걷는 시간(분). 길이는 stops.length - 1 */
  walks: number[];
}

const dist = (a: { lat: number; lng: number }, b: { lat: number; lng: number }) => haversineM(a.lat, a.lng, b.lat, b.lng);

/**
 * 오늘 밤 열리는 서울야경 자리(events)와 오늘 밤의 서울시 문화행사(outsideEvents)로 코스를 만든다. 두 곳 이상 이어질 때만 코스가 된다.
 * 야경 명소는 넣지 않는다(휴관일과 운영 시간을 원문 글로만 알 수 있어서, 닫힌 곳을 권할 수 있다).
 */
export function buildCourses(events: EventItem[], outsideEvents: OutsideItem[], max = 2): Course[] {
  const used = new Set<string>();
  const courses: Course[] = [];
  const evStop = (e: EventItem): Stop => ({ kind: 'event', e, lat: e.place.lat, lng: e.place.lng });
  const outStop = (o: OutsideItem): Stop => ({ kind: 'outside', o, lat: o.lat, lng: o.lng });
  const nearest = <T extends { lat: number; lng: number }>(from: { lat: number; lng: number }, list: T[]): T | undefined =>
    list.map((x) => ({ x, m: dist(from, x) })).filter((v) => v.m <= MAX_HOP_M).sort((a, b) => a.m - b.m)[0]?.x;

  for (const seed of events) {
    if (used.has(seed.id)) continue;
    const stops: Stop[] = [];
    // 가까운 문화행사가 있으면 거기서 시작한다
    const lead = nearest(evStop(seed), outsideEvents);
    if (lead) stops.push(outStop(lead));
    stops.push(evStop(seed));
    const mine = new Set([seed.id]);
    while (stops.length < MAX_STOPS) {
      const last = stops[stops.length - 1];
      const nextEvent = nearest(
        last,
        events.filter((e) => !used.has(e.id) && !mine.has(e.id) && e.place.id !== (last.kind === 'event' ? last.e.place.id : '')).map(evStop),
      );
      if (!nextEvent || nextEvent.kind !== 'event') break;
      mine.add(nextEvent.e.id);
      stops.push(nextEvent);
    }
    if (stops.length < 2) continue;
    for (const id of mine) used.add(id);
    courses.push({ area: seed.place.district, stops, walks: stops.slice(1).map((s, i) => walkMinutes(dist(stops[i], s))) });
  }
  return courses.sort((a, b) => b.stops.length - a.stops.length).slice(0, max);
}

const artOf = (s: Stop): NightArtKind => (s.kind === 'event' ? s.e.typeKey : outsideArt(s.o));
const titleOf = (s: Stop) => (s.kind === 'event' ? s.e.title : s.o.title);
function subOf(s: Stop, t: AppTranslate): string {
  if (s.kind === 'outside') return [t(`m.outside.badge.${s.o.source}`), s.o.timeText].filter(Boolean).join(' · ');
  const when = s.e.bucket === 'NOW' ? t('event.nowShort') : kstTimeStr(new Date(s.e.startAt));
  return `${s.e.place.name} · ${when}`;
}

export function CourseCard({ course, compact = false }: { course: Course; compact?: boolean }) {
  const t = useT();
  const router = useRouter();
  const open = (s: Stop) => router.push(s.kind === 'event' ? `/events/${s.e.id}` : `/outside/${s.o.id}`);
  const total = course.walks.reduce((a, b) => a + b, 0);
  const name = t('m.course.name', { area: course.area });
  const night = useNight();
  return (
    <View style={[styles.card, night && styles.cardNight]}>
      <View style={[styles.arts, compact && styles.artsCompact]}>
        {course.stops.map((s, i) => (
          <NightArt key={i} type={artOf(s)} style={[styles.art, i > 0 && styles.artGap]} />
        ))}
        <View style={styles.meta}>
          <Text variant="caption" weight="bold" color="surface" tabular>
            {t('m.course.meta', { n: course.stops.length, min: total })}
          </Text>
        </View>
      </View>
      <View style={styles.body}>
        <Text variant="section" weight="heavy" accessibilityRole="header">
          {name}
        </Text>
        <View style={styles.stops}>
          {course.stops.map((s, i) => (
            <View key={i}>
              {i > 0 ? (
                <Text variant="caption" weight="bold" color="night700" tabular style={styles.walk}>
                  {t('m.course.walk', { min: course.walks[i - 1] })}
                </Text>
              ) : null}
              <Pressable
                accessibilityRole="link"
                accessibilityLabel={`${i + 1}, ${titleOf(s)}, ${subOf(s, t)}`}
                onPress={() => open(s)}
                style={({ pressed }) => [styles.stop, pressed && styles.pressed]}
              >
                <View style={styles.num}>
                  <Day>
                    <Text variant="label" weight="heavy" tabular>
                      {i + 1}
                    </Text>
                  </Day>
                </View>
                <View style={styles.stopText}>
                  <View style={styles.stopTitle}>
                    <Text variant="body" weight="bold" numberOfLines={1} style={styles.shrink}>
                      {titleOf(s)}
                    </Text>
                    {s.kind === 'event' && s.e.sample ? <SampleBadge label={t('sample.short')} /> : null}
                  </View>
                  <Text variant="label" color="ink600" numberOfLines={1}>
                    {subOf(s, t)}
                  </Text>
                </View>
              </Pressable>
            </View>
          ))}
        </View>
        <Button title={t('m.course.start')} onPress={() => open(course.stops[0])} style={styles.start} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  shrink: { flexShrink: 1 },
  pressed: { opacity: 0.6 },
  card: { overflow: 'hidden', borderRadius: 26, borderWidth: 1, borderColor: tint(0.09), backgroundColor: colors.surface, boxShadow: shadow.card },
  cardNight: { backgroundColor: NIGHT.surface, borderColor: NIGHT.line },
  arts: { height: 132, flexDirection: 'row' },
  artsCompact: { height: 92 },
  art: { flex: 1 },
  artGap: { marginLeft: 2 },
  meta: { position: 'absolute', left: 12, top: 12, borderRadius: radius.pill, backgroundColor: colors.night900, paddingHorizontal: 10, paddingVertical: 5 },
  body: { padding: 16 },
  stops: { marginTop: 12 },
  stop: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44 },
  num: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.lamp400 },
  stopText: { flex: 1, minWidth: 0 },
  stopTitle: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  walk: { marginLeft: 12, paddingLeft: 24, paddingVertical: 4, borderLeftWidth: 2, borderLeftColor: tint(0.3) },
  start: { marginTop: 14 },
});
