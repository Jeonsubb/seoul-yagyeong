// 시민용 "오늘 밤 콘텐츠": 유형 아이콘 바와 "내 또래"로 거르고, 지도와 목록을 바꿔 보며, 진행 중·곧 시작·이번 주로 나눠 보여 준다.
import { CONTENT_TYPES, type ContentTypeKey } from '@shared/domain/content-types';
import { fitsAge } from '@shared/domain/fees';
import { startsInLabel, type TonightBucket } from '@shared/domain/tonight';
import { congestText } from '@shared/i18n/labels';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Button, Card, Chip, Divider, SampleBadge, Segment, Text, TypeIcon, YachiNote, type TypeIconKey } from '@/components';
import { useLocale, useT } from '@/i18n';
import { usePrefs } from '@/stores';
import { colors, layout, tint } from '@/theme';
import type { EventItem } from './api';
import { EventCard, whenLine } from './EventCard';
import { MapBox, type MapPin } from './MapBox';
import { RowLink, SectionTitle } from './ui';

const BUCKETS: TonightBucket[] = ['NOW', 'SOON', 'WEEK'];
/** 전체 보기에서 "이번 주"를 미리 보여 주는 개수 */
const WEEK_PREVIEW = 5;
const TYPE_KEYS: TypeIconKey[] = ['ALL', ...CONTENT_TYPES.map((c) => c.key)];

type View2 = 'map' | 'list';
type BucketFilter = TonightBucket | 'ALL';

export function TonightView({ events: allEvents, now }: { events: EventItem[]; now: Date }) {
  const t = useT();
  const locale = useLocale();
  const router = useRouter();
  // 연령대 맞춤: 시민이 고른 연령대(기기 저장)에 맞는 콘텐츠만 볼 수 있다. 추천 연령대가 없는 콘텐츠는 전 연령으로 본다
  const age = usePrefs().prefs.age;
  const [ageOnly, setAgeOnly] = useState(false);
  const [type, setType] = useState<ContentTypeKey | 'ALL'>('ALL');
  const [view, setView] = useState<View2>('map');
  const [filter, setFilter] = useState<BucketFilter>('ALL');
  const [placeId, setPlaceId] = useState<string | null>(null);

  const events = allEvents.filter((e) => (type === 'ALL' || e.typeKey === type) && (!age || !ageOnly || fitsAge(e.ages, age)));
  const grouped: Record<TonightBucket, EventItem[]> = { NOW: [], SOON: [], WEEK: [] };
  for (const e of events) if (e.bucket) grouped[e.bucket].push(e);
  const total = grouped.NOW.length + grouped.SOON.length + grouped.WEEK.length;
  const shown = events.filter((e) => e.bucket && (filter === 'ALL' || e.bucket === filter));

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

  const bucketOptions = (['ALL', ...BUCKETS] as const).map((b) => ({
    value: b,
    label: `${b === 'ALL' ? t('tonight.all') : t(`bucket.${b}`)} ${b === 'ALL' ? total : grouped[b].length}`,
  }));

  return (
    <View style={styles.wrap}>
      <SectionTitle
        right={
          <Segment
            block={false}
            value={view}
            onChange={setView}
            accessibilityLabel={t('tonight.viewAria')}
            options={[
              { value: 'map', label: t('tonight.map') },
              { value: 'list', label: t('tonight.list') },
            ]}
          />
        }
      >
        {t('tonight.title')}
      </SectionTitle>

      {/* 유형 아이콘 바: 직접 그린 선 아이콘과 이름. 고른 항목은 남색 밑줄과 굵은 글자로 표시한다 */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.bleed} contentContainerStyle={styles.typeBar} accessibilityRole="tablist" accessibilityLabel={t('tonight.typeAria')}>
        {TYPE_KEYS.map((k) => {
          const on = type === k;
          const label = k === 'ALL' ? t('tonight.all') : t(`contentType.${k}`);
          return (
            <Pressable
              key={k}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
              accessibilityLabel={label}
              onPress={() => {
                setType(k);
                setPlaceId(null);
              }}
              style={({ pressed }) => [styles.typeItem, on && styles.typeItemOn, pressed && styles.pressed]}
            >
              <TypeIcon type={k} color={on ? 'ink900' : 'ink600'} />
              <Text variant="caption" weight={on ? 'bold' : 'medium'} color={on ? 'ink900' : 'ink600'} numberOfLines={1}>
                {label}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={[styles.bleed, styles.filters]} contentContainerStyle={styles.filterRow}>
        {age ? (
          <Chip
            label={`${t('age.filter')} · ${t(`age.${age}`)}`}
            selected={ageOnly}
            onPress={() => {
              setAgeOnly(!ageOnly);
              setPlaceId(null);
            }}
          />
        ) : null}
        <Segment
          block={false}
          value={filter}
          onChange={(b) => {
            setFilter(b);
            setPlaceId(null);
          }}
          accessibilityLabel={t('tonight.filterAria')}
          options={bucketOptions}
        />
      </ScrollView>

      {view === 'map' ? (
        <View style={styles.map}>
          <MapBox ariaLabel={t('tonight.mapAria')} pins={pins} height={320} showLocate />
          <Text variant="caption" color="ink500" style={styles.mapHint}>
            {t('tonight.mapHint')}
          </Text>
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
        </View>
      ) : null}

      {total === 0 ? (
        <YachiNote expression="sleepy" title={age && ageOnly && allEvents.length ? t('age.noMatch') : t('tonight.quiet.title')} body={t('tonight.quiet.body')} label={t('pamini.sleepy')} />
      ) : (
        // 전체 보기에서는 비어 있는 구간을 숨긴다(위의 숫자 요약에 0으로 나와 있다)
        BUCKETS.filter((b) => (filter === 'ALL' ? grouped[b].length > 0 : filter === b)).map((b) => {
          const list = filter === 'ALL' && b === 'WEEK' ? grouped[b].slice(0, WEEK_PREVIEW) : grouped[b];
          return (
            <View key={b} style={styles.bucket}>
              <View style={styles.bucketHead}>
                <Text variant="lead" weight="heavy" accessibilityRole="header">
                  {t(`bucket.${b}`)}
                </Text>
                <Text variant="label" weight="semibold" color="ink600">
                  {t('count.spots', { n: grouped[b].length })}
                </Text>
              </View>
              {grouped[b].length === 0 ? (
                <Text variant="body" color="ink600" style={styles.emptyNote}>
                  {t(`tonight.empty.${b}`)}
                </Text>
              ) : (
                <View style={styles.cards}>
                  {list.map((e) => (
                    <EventCard key={e.id} event={e} now={now} />
                  ))}
                  {filter === 'ALL' && b === 'WEEK' && grouped[b].length > WEEK_PREVIEW ? (
                    <Button variant="secondary" title={t('tonight.showAllWeek', { n: grouped[b].length })} onPress={() => setFilter('WEEK')} />
                  ) : null}
                </View>
              )}
            </View>
          );
        })
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginTop: 28 },
  // 가로로 넘기는 줄은 화면 좌우 여백까지 이어지게 한다
  bleed: { marginHorizontal: -layout.gutter, flexGrow: 0 },
  typeBar: { paddingHorizontal: layout.gutter - 6, gap: 2 },
  typeItem: { minWidth: 62, minHeight: 60, alignItems: 'center', justifyContent: 'center', gap: 4, paddingHorizontal: 8, borderBottomWidth: 2.5, borderBottomColor: 'transparent' },
  typeItemOn: { borderBottomColor: colors.night900 },
  pressed: { opacity: 0.6 },
  filters: { marginTop: 12 },
  filterRow: { paddingHorizontal: layout.gutter, gap: 8, alignItems: 'center' },
  map: { marginTop: 12 },
  mapHint: { marginTop: 6 },
  picked: { marginTop: 10 },
  pickedHead: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', gap: 8, paddingHorizontal: 16, paddingTop: 14, paddingBottom: 10 },
  pickedName: { flexShrink: 1 },
  pickedMore: { paddingHorizontal: 16, paddingBottom: 12 },
  bucket: { marginTop: 22 },
  bucketHead: { flexDirection: 'row', alignItems: 'baseline', gap: 8, marginBottom: 10 },
  emptyNote: { borderRadius: 16, backgroundColor: tint(0.05), paddingHorizontal: 16, paddingVertical: 14 },
  cards: { gap: 12 },
});
