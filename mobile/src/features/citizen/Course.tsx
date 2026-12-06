// 오늘 밤 코스: 걸어서 이을 수 있는 자리를 두세 곳 묶어 보여 준다.
// 서울시 문화행사(공공데이터)가 가까이 있으면 거기서 시작해 골목의 서울야경 자리로 이어지게 한다(대회 주제 "골목 연결").
// 묶는 규칙은 웹과 함께 쓴다(src/lib/domain/course.ts). 걷는 시간은 직선거리로 어림한 값이다.
import { planCourses } from '@shared/domain/course';
import { kstTimeStr } from '@shared/time';
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { Button, Day, NIGHT, NightArt, SampleBadge, Text, useNight, type NightArtKind } from '@/components';
import { useT, type AppTranslate } from '@/i18n';
import { colors, radius, shadow, tint } from '@/theme';
import type { EventItem, OutsideItem } from './api';
import { outsideArt } from './outside';

export type Stop = { kind: 'event'; e: EventItem } | { kind: 'outside'; o: OutsideItem };
export interface Course {
  area: string;
  stops: Stop[];
  /** 자리 사이를 걷는 시간(분). 길이는 stops.length - 1 */
  walks: number[];
}

/**
 * 오늘 밤 열리는 서울야경 자리(events)와 오늘 밤의 서울시 문화행사(outsideEvents)로 코스를 만든다.
 * 묶는 규칙은 웹과 함께 쓰는 planCourses(src/lib/domain/course.ts)에 있다.
 */
export function buildCourses(events: EventItem[], outsideEvents: OutsideItem[], max = 2): Course[] {
  const eventBy = new Map(events.map((e) => [e.id, e]));
  const outsideBy = new Map(outsideEvents.map((o) => [o.id, o]));
  return planCourses(
    events.map((e) => ({ id: e.id, placeId: e.place.id, district: e.place.district, lat: e.place.lat, lng: e.place.lng })),
    outsideEvents.map((o) => ({ id: o.id, lat: o.lat, lng: o.lng })),
    max,
  ).map((plan) => ({
    area: plan.area,
    walks: plan.walks,
    stops: plan.stops.map((s): Stop => (s.kind === 'event' ? { kind: 'event', e: eventBy.get(s.id)! } : { kind: 'outside', o: outsideBy.get(s.id)! })),
  }));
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
