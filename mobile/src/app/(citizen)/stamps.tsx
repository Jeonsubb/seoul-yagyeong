// 시민의 탭: 밤 도장판(/stamps). 도장은 이 기기에만 있다. 서버에서 받는 것은 "다음 갈 곳"(방금 다녀온 곳 기준)과 동네 순위뿐이다.
// from={슬롯 id}를 주면 그곳에서 이어 갈 곳을 보여 주고, 없으면 오늘 밤 마지막으로 도장을 찍은 곳을 기준으로 삼는다.
// 방문 확인(/c/{코드})을 마치면 router.dismissTo로 이 탭을 연다(from, checked=1).
import { DISTRICTS } from '@shared/districts';
import { litDistricts, nightsOf, tonightTrail, TRAIL_GOAL, trailLevel } from '@shared/domain/trail';
import { formatKstDate, fromKst, kstTimeStr, nightDayStr } from '@shared/time';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Button, Card, Divider, Icon, Notice, SampleBadge, Screen, Text, type YachiExpression } from '@/components';
import { useTrailBoard, useTrailNext, type NextEvent, type TrailNext } from '@/features/citizen/api';
import { MapBox } from '@/features/citizen/MapBox';
import { Lamps, StampRow } from '@/features/citizen/stampParts';
import { MeterRow, MovingYachi, SectionTitle, useNow, type YachiMotionKind } from '@/features/citizen/ui';
import { useLocale, useT, type AppMessageKey, type AppTranslate } from '@/i18n';
import { relativeDay } from '@/lib/dates';
import { useStamps } from '@/stores';
import { colors, radius, tint } from '@/theme';

// 야치의 말은 사전의 stamps.hero.0~3에 있다. 불빛 밝기는 오늘 밤 도장 수를 따른다
const HERO: Record<0 | 1 | 2 | 3, { expression: YachiExpression; motion: YachiMotionKind; say: AppMessageKey }> = {
  0: { expression: 'sleepy', motion: 'float', say: 'stamps.hero.0' },
  1: { expression: 'default', motion: 'none', say: 'stamps.hero.1' },
  2: { expression: 'guide', motion: 'none', say: 'stamps.hero.2' },
  3: { expression: 'excited', motion: 'bounce', say: 'stamps.hero.3' },
};

const tonightWhen = (e: NextEvent, t: AppTranslate) => (e.bucket === 'NOW' ? t('event.nowShort') : kstTimeStr(new Date(e.startAt)));
const walkWhere = (e: NextEvent, t: AppTranslate) => (e.distanceM < 30 ? t('stamps.samePlace') : t('stamps.walk', { m: e.distanceM.toLocaleString('ko-KR'), min: e.walkMin }));
const km = (m: number, t: AppTranslate) => t('stamps.km', { km: (m / 1000).toFixed(1) });

function NextCard({ e, when, where }: { e: NextEvent; when: string; where: string }) {
  const t = useT();
  const router = useRouter();
  return (
    <Card
      flush
      accessibilityRole="link"
      accessibilityLabel={[when, e.title, e.sample ? t('sample.badge') : null, `${e.place.name} · ${where}`].filter(Boolean).join(', ')}
      onPress={() => router.push(`/events/${e.id}`)}
    >
      <View style={styles.nextRow}>
        <View style={[styles.whenBadge, e.bucket === 'NOW' ? styles.whenNow : e.bucket === 'SOON' ? styles.whenSoon : styles.whenLater]}>
          <Text variant="caption" weight="bold" color={e.bucket === 'NOW' ? 'surface' : 'ink900'} tabular>
            {when}
          </Text>
        </View>
        <View style={styles.nextText}>
          <View style={styles.nextTitle}>
            <Text variant="body" weight="semibold" style={styles.shrink}>
              {e.title}
            </Text>
            {e.sample ? <SampleBadge label={t('sample.short')} /> : null}
          </View>
          <Text variant="label" color="ink600">
            {e.place.name} · {where}
          </Text>
        </View>
        <Icon name="chevron" size={16} color="ink300" />
      </View>
    </Card>
  );
}

/** 다음 갈 곳. 이미 도장을 찍은 곳은 뺀다. 걸어갈 곳이 없으면 이번 주의 근처 일정과 오늘 밤의 다른 동네를 대신 보여 준다. */
function NextList({ next, stamped, now }: { next: TrailNext; stamped: Set<string>; now: Date }) {
  const t = useT();
  const locale = useLocale();
  const router = useRouter();
  const fresh = (list: NextEvent[], n: number) => list.filter((e) => !stamped.has(e.id)).slice(0, n);
  const near = fresh(next.near, 3);
  const far = near.length ? [] : fresh(next.far, 3);
  const later = near.length ? [] : fresh(next.later, 2);
  return (
    <View style={styles.section}>
      <SectionTitle>{t('stamps.next.title')}</SectionTitle>
      {near.length ? (
        <>
          <View style={styles.list}>
            {near.map((e) => (
              <NextCard key={e.id} e={e} when={tonightWhen(e, t)} where={walkWhere(e, t)} />
            ))}
          </View>
          <Text variant="caption" color="ink600" style={styles.note}>
            {t('stamps.next.walkNote')}
          </Text>
        </>
      ) : (
        <>
          <Text variant="label" color="ink600" style={styles.noneNear}>
            {t('stamps.next.noneNear', { place: next.from.placeName })}
          </Text>
          {later.length ? (
            <>
              <Text variant="label" weight="bold" style={styles.subhead} accessibilityRole="header">
                {t('stamps.next.later')}
              </Text>
              <View style={styles.list}>
                {later.map((e) => (
                  <NextCard key={e.id} e={e} when={`${relativeDay(now, new Date(e.startAt), locale)} ${kstTimeStr(new Date(e.startAt))}`} where={walkWhere(e, t)} />
                ))}
              </View>
            </>
          ) : null}
          {far.length ? (
            <>
              <Text variant="label" weight="bold" style={[styles.subhead, later.length > 0 && styles.subheadGap]} accessibilityRole="header">
                {t('stamps.next.far')}
              </Text>
              <View style={styles.list}>
                {far.map((e) => (
                  <NextCard key={e.id} e={e} when={tonightWhen(e, t)} where={`${e.place.district} · ${km(e.distanceM, t)}`} />
                ))}
              </View>
            </>
          ) : null}
          {later.length || far.length ? (
            <Text variant="caption" color="ink600" style={styles.note}>
              {t('stamps.next.walkNote')}
            </Text>
          ) : (
            <Button variant="secondary" title={t('stamps.next.all')} onPress={() => router.navigate('/(citizen)')} />
          )}
        </>
      )}
    </View>
  );
}

export default function StampsScreen() {
  const params = useLocalSearchParams<{ from?: string; checked?: string }>();
  const t = useT();
  const locale = useLocale();
  const router = useRouter();
  const now = useNow();
  const { stamps, clear } = useStamps();
  const [confirming, setConfirming] = useState(false);

  const trail = tonightTrail(stamps, now);
  const level = trailLevel(trail.length);
  const hero = HERO[level];
  const lit = litDistricts(stamps);
  const stamped = new Set(stamps.map((s) => s.slotId));
  const tonight = nightDayStr(now);
  const past = nightsOf(stamps)
    .filter((n) => n.night !== tonight)
    .slice(0, 12);
  const last = trail[trail.length - 1];
  const justChecked = params.checked === '1' && trail.length > 0;

  const fromId = params.from || last?.slotId || null;
  const next = useTrailNext(fromId);
  const board = useTrailBoard();
  const top = board.data?.board.slice(0, 5) ?? [];
  const max = top[0]?.checkins ?? 1;

  return (
    <Screen title={t('stamps.title')} subtitle={t('stamps.desc')}>
      <Card style={styles.hero}>
        <MovingYachi expression={justChecked ? 'celebrate' : hero.expression} glow={level} motion={hero.motion} size={88} label={justChecked ? t('pamini.celebrating') : undefined} />
        <View style={styles.heroText}>
          {justChecked ? (
            <Text variant="label" weight="semibold" color="accent" accessibilityLiveRegion="polite">
              {t('celebrate.checkedIn.title')} {t('celebrate.checkedIn.body')}
            </Text>
          ) : null}
          <Text variant="lead" weight="bold">
            {t(hero.say, { n: trail.length })}
          </Text>
          <View style={styles.heroCount}>
            <Lamps count={Math.min(trail.length, TRAIL_GOAL)} />
            <Text variant="label" color="ink600" tabular>
              {t('stamps.tonightCount', { n: trail.length })}
            </Text>
          </View>
        </View>
      </Card>

      {/* 노란 버튼은 화면에 하나: 오늘 밤 도장이 없을 때는 QR 찍기가 주요 동작이다 */}
      <Button
        variant={trail.length === 0 ? 'primary' : 'secondary'}
        title={t('m.scan.title')}
        icon={<Icon name="qr" size={20} />}
        onPress={() => router.push('/scan')}
        style={styles.scan}
      />

      {fromId && next.data ? (
        <NextList next={next.data} stamped={stamped} now={now} />
      ) : fromId && next.isPending ? (
        <Text variant="label" color="ink600" style={styles.section}>
          {t('loading.text')}
        </Text>
      ) : (
        <Button variant="secondary" title={t('stamps.seeTonight')} onPress={() => router.navigate('/(citizen)')} style={styles.seeTonight} />
      )}

      {trail.length ? (
        <View style={styles.section}>
          <SectionTitle>{t('stamps.trail.title')}</SectionTitle>
          <MapBox
            ariaLabel={t('stamps.trail.mapAria')}
            height={220}
            pins={trail.map((s, i) => ({ id: s.slotId, lat: s.lat, lng: s.lng, title: `${i + 1}. ${s.title}`, description: `${s.placeName}, ${kstTimeStr(new Date(s.at))}`, label: String(i + 1), selected: i === trail.length - 1 }))}
            path={trail.map((s) => ({ lat: s.lat, lng: s.lng }))}
          />
          <Card flush style={styles.trailList}>
            {trail.map((s, i) => (
              <View key={s.slotId}>
                {i > 0 ? <Divider inset={16} /> : null}
                <StampRow stamp={s} index={i} />
              </View>
            ))}
          </Card>
        </View>
      ) : null}

      <View style={styles.section}>
        <SectionTitle
          right={
            <Text variant="label" weight="semibold" color="ink600" tabular>
              {lit.size} / {DISTRICTS.length}
            </Text>
          }
        >
          {t('stamps.lit.title')}
        </SectionTitle>
        <View style={styles.districts}>
          {DISTRICTS.map((d) => {
            const on = lit.has(d);
            return (
              // 불 켠 동네는 색과 함께 체크 표시로도 알린다
              <View key={d} accessible accessibilityLabel={on ? `${d}${t('stamps.lit.sr')}` : d} style={[styles.district, on && styles.districtOn]}>
                {on ? <Icon name="check" size={12} strokeWidth={3} /> : null}
                <Text variant="caption" weight={on ? 'bold' : 'semibold'} color={on ? 'ink900' : 'ink600'}>
                  {d}
                </Text>
              </View>
            );
          })}
        </View>
      </View>

      <View style={styles.section}>
        <SectionTitle right={board.data?.sample && top.length ? <SampleBadge /> : undefined}>{t('stamps.board.title')}</SectionTitle>
        <Text variant="label" color="ink600" style={styles.boardDesc}>
          {t('stamps.board.desc', { days: board.data?.days ?? 7 })}
        </Text>
        {board.isPending ? (
          <Text variant="label" color="ink600">
            {t('loading.text')}
          </Text>
        ) : top.length === 0 ? (
          <Text variant="body" color="ink600" style={styles.empty}>
            {t('stamps.board.empty')}
          </Text>
        ) : (
          <>
            {board.data?.sample ? (
              <Notice tone="sample" style={styles.boardNotice}>
                {t('stamps.board.sampleNotice')}
              </Notice>
            ) : null}
            <Card style={styles.boardCard}>
              {top.map((d, i) => (
                <View key={d.district}>
                  {i > 0 ? <Divider /> : null}
                  <MeterRow label={`${i + 1}. ${d.district}`} value={d.checkins} max={max} figure={t('stamps.board.figure', { n: d.checkins.toLocaleString('ko-KR') })}>
                    {`${d.topPlace} · ${t('stamps.board.runs', { n: d.runs })}`}
                  </MeterRow>
                </View>
              ))}
            </Card>
          </>
        )}
      </View>

      {past.length ? (
        <View style={styles.section}>
          <SectionTitle>{t('stamps.past.title')}</SectionTitle>
          <View style={styles.list}>
            {past.map((n) => (
              <Card key={n.night} flush>
                <Text variant="label" weight="semibold" style={styles.pastHead}>
                  {formatKstDate(fromKst(n.night, '12:00')!, locale)} · {t('count.spots', { n: n.stamps.length })}
                </Text>
                {n.stamps.map((s) => (
                  <View key={s.slotId}>
                    <Divider inset={16} />
                    <StampRow stamp={s} />
                  </View>
                ))}
              </Card>
            ))}
          </View>
        </View>
      ) : null}

      <View style={styles.storage}>
        <Text variant="label" color="ink600">
          {t('stamps.storage.note')}
        </Text>
        {stamps.length ? (
          confirming ? (
            <View style={styles.confirm}>
              <Text variant="body" weight="semibold" style={styles.confirmText}>
                {t('stamps.clear.confirm', { n: stamps.length })}
              </Text>
              <View style={styles.confirmButtons}>
                <Button
                  small
                  block={false}
                  variant="danger"
                  title={t('stamps.clear.yes')}
                  onPress={() => {
                    clear();
                    setConfirming(false);
                  }}
                />
                <Button small block={false} variant="secondary" title={t('common.cancel')} onPress={() => setConfirming(false)} />
              </View>
            </View>
          ) : (
            <Pressable accessibilityRole="button" accessibilityLabel={t('stamps.clear.all')} onPress={() => setConfirming(true)} style={({ pressed }) => [styles.clear, pressed && styles.pressed]}>
              <Text variant="label" weight="semibold" color="ink600" style={styles.underline}>
                {t('stamps.clear.all')}
              </Text>
            </Pressable>
          )
        ) : null}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  heroText: { flex: 1, gap: 4 },
  heroCount: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4 },
  scan: { marginTop: 12 },
  seeTonight: { marginTop: 8 },
  section: { marginTop: 28 },
  list: { gap: 8 },
  note: { marginTop: 6 },
  noneNear: { marginBottom: 12 },
  subhead: { marginBottom: 6 },
  subheadGap: { marginTop: 14 },
  nextRow: { minHeight: 60, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 12 },
  whenBadge: { borderRadius: radius.sm, paddingHorizontal: 8, paddingVertical: 4 },
  whenNow: { backgroundColor: colors.night900 },
  whenSoon: { backgroundColor: colors.lamp300 },
  whenLater: { backgroundColor: tint(0.1) },
  nextText: { flex: 1, gap: 1 },
  nextTitle: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 },
  shrink: { flexShrink: 1 },
  trailList: { marginTop: 12 },
  districts: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  district: { flexDirection: 'row', alignItems: 'center', gap: 3, borderRadius: radius.pill, backgroundColor: tint(0.05), paddingHorizontal: 10, paddingVertical: 5 },
  districtOn: { backgroundColor: colors.lamp400 },
  boardDesc: { marginTop: -6, marginBottom: 10 },
  boardNotice: { marginBottom: 10 },
  boardCard: { paddingVertical: 6 },
  empty: { borderRadius: 16, backgroundColor: tint(0.05), paddingHorizontal: 16, paddingVertical: 14 },
  pastHead: { paddingHorizontal: 16, paddingTop: 14, paddingBottom: 10 },
  storage: { marginTop: 28 },
  confirm: { marginTop: 8, gap: 8 },
  confirmText: { flexShrink: 1 },
  confirmButtons: { flexDirection: 'row', gap: 8 },
  clear: { minHeight: 44, alignSelf: 'flex-start', justifyContent: 'center' },
  underline: { textDecorationLine: 'underline' },
  pressed: { opacity: 0.6 },
});
