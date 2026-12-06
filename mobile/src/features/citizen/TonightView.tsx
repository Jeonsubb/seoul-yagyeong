// 시민용 "오늘 밤 콘텐츠"(첫 화면의 야경 카드 아래).
//   1) 유형 칩 한 줄: 전체·마켓·음식… 과 "내 또래"(연령대를 고른 경우). 고른 칩은 남색 면에 흰 글자다.
//   2) 지금 열린 곳: 진행 중·곧 시작을 큰 그림 카드로 가로로 넘겨 본다. 오늘 밤 열리는 곳이 없으면 이번 주의 가까운 일정을 대신 보여 준다.
//      "지도로 보기"를 누르면 그 자리에 지도를 편다(거점마다 핀 하나, 추천이 있으면 밝은 핀).
//   3) 서울의 다른 밤: 서울시 공공데이터의 오늘 밤 문화행사와 야경 명소(이 플랫폼의 일정이 아니다. 출처 배지를 붙인다).
//      플랫폼 일정이 하나도 없어도 이 구역은 보인다. 유형 칩을 고르면 그 유형에 맞는 행사만 남고 야경 명소는 숨긴다.
//   4) 이번 주: 날짜를 고르는 타임라인(WeekTimeline).
import { CONTENT_TYPES, type ContentTypeKey } from '@shared/domain/content-types';
import { outsideTypeOf } from '@shared/domain/outside';
import { fitsAge } from '@shared/domain/fees';
import { startsInLabel, type TonightBucket } from '@shared/domain/tonight';
import { congestText } from '@shared/i18n/labels';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Card, Divider, SampleBadge, Text, TypeIcon, YachiNote, type TypeIconKey, Day, NIGHT, useNight } from '@/components';
import { useLocale, useT } from '@/i18n';
import { usePrefs } from '@/stores';
import { SmallPrimary } from '@/features/home/parts';
import { colors, layout, tint } from '@/theme';
import { useOutside, type EventItem, type OutsideItem } from './api';
import { EventTile, SOON_NEAR_MS, whenLine } from './EventCard';
import { MapBox, type MapPin } from './MapBox';
import { buildCourses, CourseCard } from './Course';
import { OutsideCard } from './outside';
import { WeekTimeline } from './WeekTimeline';
import { RowLink } from './ui';

/** 오늘 밤 열리는 곳이 없을 때 큰 카드로 대신 보여 주는 이번 주 일정 수 */
const HEAD_FALLBACK = 5;
const TILE_WIDTH = 248;
const TILE_GAP = 12;
const TYPE_KEYS: TypeIconKey[] = ['ALL', ...CONTENT_TYPES.map((c) => c.key)];
/** 서울의 다른 밤에서 가로로 보여 주는 개수 */
const OUTSIDE_EVENTS = 15;
const OUTSIDE_SPOTS = 12;

/** 날짜마다 순서가 바뀌는 고정 섞기(같은 날에는 같은 순서). 야경 명소가 매번 같은 몇 곳만 보이지 않게 한다 */
function dailyShuffle<T extends { id: string }>(list: T[], day: string): T[] {
  const h = (s: string) => {
    let x = 2166136261;
    for (let i = 0; i < s.length; i++) x = Math.imul(x ^ s.charCodeAt(i), 16777619);
    return x >>> 0;
  };
  return [...list].sort((a, b) => h(day + a.id) - h(day + b.id));
}

/** 구역 제목: 큰 글자 옆에 개수를 흐리게, 오른쪽에 글자 링크 */
function Head({ title, count, action, onAction }: { title: string; count?: number; action?: string; onAction?: () => void }) {
  return (
    <View style={styles.head}>
      <Text variant="section" weight="heavy" accessibilityRole="header" style={styles.headTitle}>
        {title}
        {count != null ? (
          <Text variant="lead" weight="bold" color="ink500" tabular>
            {' '}
            {count}
          </Text>
        ) : null}
      </Text>
      {action && onAction ? (
        <Pressable accessibilityRole="button" accessibilityLabel={action} hitSlop={10} onPress={onAction} style={({ pressed }) => pressed && styles.pressed}>
          <Text variant="label" weight="semibold" color="ink600">
            {action} ›
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

export function TonightView({ events: allEvents, now, area = null, onClearArea }: { events: EventItem[]; now: Date; /** 고른 동네. 서울의 다른 밤도 이 동네로 거른다 */ area?: string | null; /** 고른 동네에 자리가 없을 때 서울 전체로 돌아가는 버튼 */ onClearArea?: () => void }) {
  const t = useT();
  const locale = useLocale();
  const router = useRouter();
  // 연령대 맞춤: 시민이 고른 연령대(기기 저장)에 맞는 콘텐츠만 볼 수 있다. 추천 연령대가 없는 콘텐츠는 전 연령으로 본다
  const age = usePrefs().prefs.age;
  const [ageOnly, setAgeOnly] = useState(false);
  const [type, setType] = useState<ContentTypeKey | 'ALL'>('ALL');
  const [showMap, setShowMap] = useState(false);
  const [placeId, setPlaceId] = useState<string | null>(null);

  const events = allEvents.filter((e) => (type === 'ALL' || e.typeKey === type) && (!age || !ageOnly || fitsAge(e.ages, age)));
  const grouped: Record<TonightBucket, EventItem[]> = { NOW: [], SOON: [], WEEK: [] };
  for (const e of events) if (e.bucket) grouped[e.bucket].push(e);
  const tonight = [...grouped.NOW, ...grouped.SOON];
  const head = tonight.length ? tonight : grouped.WEEK.slice(0, HEAD_FALLBACK);
  // 곧 시작은 두 시간 안에 시작하는 곳이 있을 때만 그렇게 부르고, 더 남았으면 "오늘 밤"이라고 한다
  const soonNear = grouped.SOON.some((e) => new Date(e.startAt).getTime() - now.getTime() <= SOON_NEAR_MS);
  const headTitle = grouped.NOW.length ? t('m.tonight.openNow') : grouped.SOON.length ? (soonNear ? t('m.tonight.soon') : t('m.tonight.tonight')) : t('m.tonight.next');
  const shown = events.filter((e) => e.bucket);

  // 지도: 거점마다 핀 하나. 그 거점에 추천 콘텐츠가 있으면 밝은 핀이다
  const byPlace = new Map<string, EventItem[]>();
  for (const e of shown) {
    const list = byPlace.get(e.place.id);
    if (list) list.push(e);
    else byPlace.set(e.place.id, [e]);
  }
  const lineOf = (e: EventItem) => `${e.bucket === 'NOW' ? t('bucket.NOW') : startsInLabel(now, new Date(e.startAt), locale)} · ${e.title}`;
  const pins: MapPin[] = [...byPlace.values()].map((list) => {
    const first = list[0];
    const rec = list.find((e) => e.recommended);
    return {
      id: first.place.id,
      lat: first.place.lat,
      lng: first.place.lng,
      title: rec ? t('map.recommendAlt', { title: first.place.name }) : first.place.name,
      description: [...list.slice(0, 3).map(lineOf), ...(list.length > 3 ? [t('tonight.more', { n: list.length - 3 })] : [])].join(', '),
      tone: rec ? 'recommend' : 'event',
      selected: placeId === first.place.id,
      // 콘텐츠가 하나뿐인 거점은 바로 그 콘텐츠를 열고, 여럿이면 지도 아래에 목록을 편다
      onPress: () => (list.length === 1 ? router.push(`/events/${first.id}`) : setPlaceId(first.place.id)),
    };
  });
  const picked = placeId ? byPlace.get(placeId) : undefined;

  const night = useNight();
  // 서울의 다른 밤: 유형 칩을 고르면 그 유형으로 볼 수 있는 행사만 남기고 야경 명소는 숨긴다
  const outside = useOutside().data;
  const outsideDay = outside?.day ?? '';
  const inArea = (o: OutsideItem) => !area || o.district === area;
  const outEvents = (outside?.events ?? []).filter((o) => inArea(o) && (type === 'ALL' || outsideTypeOf(o.category) === type));
  const outSpots = type === 'ALL' ? dailyShuffle((outside?.spots ?? []).filter(inArea), outsideDay) : [];
  const courses = type === 'ALL' ? buildCourses(tonight, (outside?.events ?? []).filter(inArea)) : [];
  const outsidePins: MapPin[] = [...outEvents, ...outSpots].map((o: OutsideItem) => ({
    id: `o:${o.id}`,
    lat: o.lat,
    lng: o.lng,
    title: `${t(`m.outside.badge.${o.source}`)} · ${o.title}`,
    description: o.timeText,
    tone: 'outside',
    onPress: () => router.push(`/outside/${o.id}`),
  }));

  const pickType = (k: ContentTypeKey | 'ALL') => {
    setType(k);
    setPlaceId(null);
  };

  return (
    <View style={styles.wrap}>
      {/* 유형 칩 한 줄. 연령대를 골랐으면 맨 앞에 "내 또래" 칩을 둔다 */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.bleed} contentContainerStyle={styles.chipRow} accessibilityLabel={t('m.tonight.typesAria')}>
        {age ? (
          <TypeChip
            label={`${t('age.filter')} · ${t(`age.${age}`)}`}
            on={ageOnly}
            onPress={() => {
              setAgeOnly(!ageOnly);
              setPlaceId(null);
            }}
          />
        ) : null}
        {TYPE_KEYS.map((k) => (
          <TypeChip key={k} type={k === 'ALL' ? undefined : k} label={k === 'ALL' ? t('tonight.all') : t(`contentType.${k}`)} on={type === k} onPress={() => pickType(k)} />
        ))}
      </ScrollView>

      {shown.length === 0 ? (
        <View style={styles.quiet}>
          {area && onClearArea && !allEvents.some((e) => e.bucket) ? (
            // 고른 동네에 자리가 없을 때: 위쪽 그림이 이미 조용한 밤을 알리므로 한 줄과 돌아가는 버튼만 둔다
            <View style={[styles.areaEmpty, night && styles.areaEmptyNight]}>
              <Text variant="body" weight="bold" style={styles.areaEmptyText}>
                {t('m.area.empty', { area })}
              </Text>
              <SmallPrimary soft label={t('m.area.showAll')} onPress={onClearArea} />
            </View>
          ) : (
            <YachiNote
              expression="sleepy"
              title={type !== 'ALL' && allEvents.some((e) => e.bucket) ? t('m.tonight.noneOfType') : age && ageOnly && allEvents.length ? t('age.noMatch') : t('tonight.quiet.title')}
              body={t('tonight.quiet.body')}
              label={t('pamini.sleepy')}
            />
          )}
          <OutsideSection events={outEvents} spots={outSpots} day={outsideDay} />
        </View>
      ) : (
        <>
          <Head title={headTitle} count={head.length} action={showMap ? t('m.tonight.mapHide') : t('m.tonight.mapShow')} onAction={() => setShowMap(!showMap)} />

          {showMap ? (
            <View style={styles.map}>
              <Day>
              <MapBox ariaLabel={t('tonight.mapAria')} pins={[...outsidePins, ...pins]} height={300} showLocate />
              {picked ? (
                <Card flush style={styles.picked}>
                  <View style={styles.pickedHead}>
                    <Text variant="body" weight="bold" style={styles.pickedName}>
                      {picked[0].place.name}
                    </Text>
                    {picked[0].live ? (
                      <Text variant="caption" color="ink600">
                        {congestText(picked[0].live.level, t)}
                        {picked[0].live.source === 'SAMPLE' ? t('tonight.sampleSnapshotParen') : ''}
                      </Text>
                    ) : null}
                  </View>
                  {picked.slice(0, 3).map((e) => {
                    const when = whenLine(e, now, locale, t);
                    return (
                      <View key={e.id}>
                        <Divider inset={16} />
                        <RowLink
                          title={e.title}
                          sub={`${when.main}${when.live ? ' ' : ''}${when.tail}`}
                          left={e.sample ? <SampleBadge label={t('sample.short')} /> : undefined}
                          accessibilityLabel={`${e.title}, ${when.main} ${when.tail}${e.sample ? `, ${t('sample.badge')}` : ''}`}
                          onPress={() => router.push(`/events/${e.id}`)}
                        />
                      </View>
                    );
                  })}
                  {picked.length > 3 ? (
                    <Text variant="caption" color="ink600" style={styles.pickedMore}>
                      {t('tonight.more', { n: picked.length - 3 })}
                    </Text>
                  ) : null}
                </Card>
              ) : null}
              </Day>
            </View>
          ) : null}

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.bleed}
            contentContainerStyle={styles.tiles}
            snapToInterval={TILE_WIDTH + TILE_GAP}
            decelerationRate="fast"
          >
            {head.map((e) => (
              <EventTile key={e.id} event={e} now={now} width={TILE_WIDTH} />
            ))}
          </ScrollView>

          {/* 오늘 밤 코스: 걸어서 이을 수 있는 자리 묶음. 묶을 곳이 없으면 구역을 그리지 않는다 */}
          {courses.length ? (
            <>
              <Head title={t('m.course.title')} />
              <View style={styles.courses}>
                {courses.map((c, i) => (
                  <CourseCard key={c.stops.map((s) => (s.kind === 'event' ? s.e.id : s.o.id)).join()} course={c} compact={i > 0} />
                ))}
              </View>
            </>
          ) : null}

          <OutsideSection events={outEvents} spots={outSpots} day={outsideDay} />

          <Head title={t('m.tonight.week')} />
          <WeekTimeline events={shown} now={now} skipToday={tonight.length > 0} />
        </>
      )}
    </View>
  );
}

/** 서울의 다른 밤: 오늘 밤 공연·전시와 야경 명소를 가로로 넘겨 본다. 둘 다 없으면 그리지 않는다 */
function OutsideSection({ events, spots, day }: { events: OutsideItem[]; spots: OutsideItem[]; day: string }) {
  const t = useT();
  if (!events.length && !spots.length) return null;
  return (
    <View>
      <Head title={t('m.outside.title')} />
      {events.length ? (
        <>
          <Text variant="body" weight="bold" color="ink800" style={styles.subhead}>
            {t('m.outside.events')}{' '}
            <Text variant="body" weight="bold" color="ink500" tabular>
              {events.length}
            </Text>
          </Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.bleed} contentContainerStyle={styles.outsideRow}>
            {events.slice(0, OUTSIDE_EVENTS).map((o) => (
              <OutsideCard key={o.id} item={o} day={day} />
            ))}
          </ScrollView>
        </>
      ) : null}
      {spots.length ? (
        <>
          <Text variant="body" weight="bold" color="ink800" style={[styles.subhead, events.length > 0 && styles.subheadGap]}>
            {t('m.outside.spots')}{' '}
            <Text variant="body" weight="bold" color="ink500" tabular>
              {spots.length}
            </Text>
          </Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.bleed} contentContainerStyle={styles.outsideRow}>
            {spots.slice(0, OUTSIDE_SPOTS).map((o) => (
              <OutsideCard key={o.id} item={o} day={day} width={168} />
            ))}
          </ScrollView>
        </>
      ) : null}
    </View>
  );
}

/** 유형 칩(높이 38, 터치 영역은 위아래로 넓힌다) */
function TypeChip({ label, type, on, onPress }: { label: string; type?: ContentTypeKey; on: boolean; onPress: () => void }) {
  const night = useNight();
  // 밤 화면: 고르지 않은 칩은 흰 기운의 면, 고른 칩은 노란 면에 남색 글자
  const inner = (
    <>
      {type ? <TypeIcon type={type} size={16} color={on ? (night ? 'ink900' : 'surface') : 'ink700'} /> : null}
      <Text variant="label" weight="bold" color={on ? (night ? 'ink900' : 'surface') : 'ink700'} numberOfLines={1} style={styles.chipText}>
        {label}
      </Text>
    </>
  );
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      accessibilityLabel={label}
      hitSlop={{ top: 4, bottom: 4 }}
      onPress={onPress}
      style={({ pressed }) => [styles.chip, night && styles.chipNight, on && (night ? styles.chipOnNight : styles.chipOn), pressed && styles.pressed]}
    >
      {on && night ? <Day>{inner}</Day> : inner}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: { marginTop: 20 },
  // 가로로 넘기는 줄은 화면 좌우 여백까지 이어지게 한다
  bleed: { marginHorizontal: -layout.gutter, flexGrow: 0 },
  chipRow: { paddingHorizontal: layout.gutter, gap: 8, alignItems: 'center' },
  chip: { height: 38, flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 19, backgroundColor: tint(0.08), paddingHorizontal: 14 },
  chipOn: { backgroundColor: colors.night900 },
  chipNight: { backgroundColor: NIGHT.fill },
  chipOnNight: { backgroundColor: colors.lamp400 },
  chipText: { fontSize: 14 },
  pressed: { opacity: 0.6 },
  head: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 8, marginTop: 28, marginBottom: 12 },
  headTitle: { flexShrink: 1 },
  quiet: { marginTop: 20 },
  areaEmpty: { flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 20, backgroundColor: tint(0.05), paddingLeft: 16, paddingRight: 12, paddingVertical: 12 },
  areaEmptyNight: { backgroundColor: NIGHT.fill },
  areaEmptyText: { flex: 1 },
  map: { marginBottom: 14 },
  picked: { marginTop: 10 },
  pickedHead: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', gap: 8, paddingHorizontal: 16, paddingTop: 14, paddingBottom: 10 },
  pickedName: { flexShrink: 1 },
  pickedMore: { paddingHorizontal: 16, paddingBottom: 12 },
  tiles: { paddingHorizontal: layout.gutter, gap: TILE_GAP },
  courses: { gap: 14 },
  subhead: { marginBottom: 10 },
  subheadGap: { marginTop: 20 },
  outsideRow: { paddingHorizontal: layout.gutter, gap: 10, alignItems: 'flex-start' },
});
