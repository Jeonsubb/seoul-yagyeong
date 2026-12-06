// 시민의 탭: 밤 도장판(/stamps). 도장은 이 기기에만 있다. 서버에서 받는 것은 "다음 갈 곳"(방금 다녀온 곳 기준)과 동네 순위뿐이다.
// from={슬롯 id}를 주면 그곳에서 이어 갈 곳을 보여 주고, 없으면 오늘 밤 마지막으로 도장을 찍은 곳을 기준으로 삼는다.
// 방문 확인(/c/{코드})을 마치면 router.dismissTo로 이 탭을 연다(from, checked=1).
import { DISTRICTS } from '@shared/districts';
import { litDistricts, nightsOf, nightStreak, tonightTrail, TRAIL_GOAL, trailLevel, walkMinutes } from '@shared/domain/trail';
import { haversineM } from '@shared/geo';
import { formatKstDate, fromKst, kstTimeStr, nightDayStr } from '@shared/time';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Button, Card, Divider, Icon, NightArt, SampleBadge, Screen, Text, type YachiExpression, Day, NIGHT, useNight, useNightTheme } from '@/components';
import { useOutside, useTrailBoard, useTrailNext, type NextEvent, type TrailNext } from '@/features/citizen/api';
import { OutsideRow } from '@/features/citizen/outside';
import { StampMoment } from '@/features/citizen/StampMoment';
import { Lamps, StampRow, TrailStep } from '@/features/citizen/stampParts';
import { MeterRow, MovingYachi, SectionTitle, useNow, type YachiMotionKind } from '@/features/citizen/ui';
import { useLocale, useT, type AppMessageKey, type AppTranslate } from '@/i18n';
import { relativeDay } from '@/lib/dates';
import { openDirections } from '@/lib/maps';
import { useCoupons, useStamps } from '@/stores';
import { colors, radius, shadow, tint } from '@/theme';

/** 야치의 말을 첫 문장(크게)과 나머지(작게)로 나눈다. "두 곳째야! 한 곳만 더…" → ["두 곳째야!", "한 곳만 더…"] */
function splitSay(text: string): [string, string] {
  const m = /^(.+?[!！?？.。])\s*(.+)$/.exec(text);
  return m ? [m[1], m[2]] : [text, ''];
}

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
          {e.bucket === 'SOON' ? (
            <Day>
              <Text variant="caption" weight="bold" tabular>
                {when}
              </Text>
            </Day>
          ) : (
            <Text variant="caption" weight="bold" color={e.bucket === 'NOW' ? 'surface' : 'ink900'} tabular>
              {when}
            </Text>
          )}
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

/** 근처에서 이어 갈 만한 곳으로 보여 주는 서울의 다른 밤의 거리(미터)와 개수. 걸어갈 만한 거리(WALK_M)까지는 걷는 시간으로 적는다 */
const NEAR_OUTSIDE_M = 3500;
const WALK_M = 1500;
const NEAR_OUTSIDE_COUNT = 3;

/**
 * 근처의 다른 밤: 방금 다녀온 곳 근처의 서울시 문화행사·야경 명소(공공데이터). 도장은 찍을 수 없지만 이어 갈 곳으로 권한다.
 * 걷는 시간과 거리는 직선거리로 어림한다.
 */
function NearOutside({ lat, lng }: { lat: number; lng: number }) {
  const t = useT();
  const data = useOutside().data;
  const near = [...(data?.events ?? []), ...(data?.spots ?? [])]
    .map((o) => ({ o, m: haversineM(lat, lng, o.lat, o.lng) }))
    .filter((x) => x.m <= NEAR_OUTSIDE_M)
    .sort((a, b) => a.m - b.m)
    .slice(0, NEAR_OUTSIDE_COUNT);
  if (!near.length) return null;
  return (
    <View style={styles.section}>
      <SectionTitle>{t('m.outside.nearTitle')}</SectionTitle>
      {near.map(({ o, m }) => (
        <OutsideRow key={o.id} item={o} sub={[m <= WALK_M ? t('m.outside.walk', { min: walkMinutes(m) }) : km(m, t), o.timeText].filter(Boolean).join(' · ')} />
      ))}
    </View>
  );
}

/** 다음 갈 곳의 첫 번째: 왼쪽에 유형 그림, 오른쪽에 걷는 시간·제목·장소와 길 찾기 버튼 */
function NextFeature({ e, when, where }: { e: NextEvent; when: string; where: string }) {
  const night = useNight();
  const t = useT();
  const router = useRouter();
  return (
    <View style={[styles.feature, night && styles.featureNight]}>
      <Pressable
        accessibilityRole="link"
        accessibilityLabel={[`${where} · ${when}`, e.title, e.sample ? t('sample.badge') : null, e.place.name].filter(Boolean).join(', ')}
        onPress={() => router.push(`/events/${e.id}`)}
        style={({ pressed }) => [styles.featureMain, pressed && styles.pressed]}
      >
        <NightArt type={e.typeKey} style={styles.featureArt} />
        <View style={styles.featureText}>
          <Text variant="label" weight="heavy" color="night700" tabular numberOfLines={2}>
            {where} · {when}
          </Text>
          <View style={styles.nextTitle}>
            <Text variant="lead" weight="heavy" style={styles.shrink} numberOfLines={2}>
              {e.title}
            </Text>
            {e.sample ? <SampleBadge label={t('sample.short')} /> : null}
          </View>
          <Text variant="label" color="ink600" numberOfLines={1}>
            {e.place.name}
          </Text>
          <Button small block={false} title={t('m.event.directions')} onPress={() => void openDirections(e.place.lat, e.place.lng, e.place.name)} style={styles.featureButton} />
        </View>
      </Pressable>
    </View>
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
            <NextFeature e={near[0]} when={tonightWhen(near[0], t)} where={walkWhere(near[0], t)} />
            {near.slice(1).map((e) => (
              <NextCard key={e.id} e={e} when={tonightWhen(e, t)} where={walkWhere(e, t)} />
            ))}
          </View>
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
          {later.length || far.length ? null : <Button variant="secondary" title={t('stamps.next.all')} onPress={() => router.navigate('/(citizen)')} />}
        </>
      )}
    </View>
  );
}

/** 내 쿠폰: 아직 쓸 수 있는 쿠폰과 오늘 밤에 쓴 쿠폰. 기한이 지난 것은 보이지 않는다 */
function MyCoupons({ now }: { now: Date }) {
  const t = useT();
  const router = useRouter();
  const night = useNight();
  const coupons = useCoupons().filter((c) => Date.parse(c.expiresAt) > now.getTime());
  if (coupons.length === 0) return null;
  return (
    <View style={styles.section}>
      <SectionTitle>{t('m.coupon.mine')}</SectionTitle>
      <View style={styles.coupons}>
        {coupons.map((c) => (
          <Pressable
            key={c.code}
            accessibilityRole="link"
            accessibilityLabel={`${c.shopName}, ${c.benefit}, ${t(c.redeemed ? 'm.coupon.state.REDEEMED' : 'm.coupon.state.ACTIVE')}`}
            onPress={() => router.push(`/coupons/${c.code}` as Href)}
            style={({ pressed }) => [styles.coupon, night && styles.couponNight, c.redeemed && styles.couponUsed, pressed && styles.pressed]}
          >
            <View style={styles.couponText}>
              <Text variant="body" weight="bold" numberOfLines={1}>
                {c.shopName}
              </Text>
              <Text variant="label" color="ink600" numberOfLines={1}>
                {c.benefit}
              </Text>
            </View>
            <Text variant="caption" weight="bold" color={c.redeemed ? 'ink500' : 'night700'} tabular>
              {c.redeemed ? t('m.coupon.state.REDEEMED') : t('m.coupon.until', { time: kstTimeStr(new Date(c.expiresAt)) })}
            </Text>
            <Icon name="chevron" size={14} color="ink500" />
          </Pressable>
        ))}
      </View>
    </View>
  );
}

export default function StampsScreen() {
  const params = useLocalSearchParams<{ from?: string; checked?: string; coupon?: string }>();
  const t = useT();
  const locale = useLocale();
  const router = useRouter();
  const now = useNow();
  // 이 컴포넌트는 화면 틀(Screen)의 바깥이라 밤 여부를 시간으로 직접 본다
  const night = useNightTheme();
  const { stamps, clear } = useStamps();
  const [confirming, setConfirming] = useState(false);

  const trail = tonightTrail(stamps, now);
  const level = trailLevel(trail.length);
  const hero = HERO[level];
  const say = splitSay(t(hero.say, { n: trail.length }));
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
  // 도장 찍는 순간: 방문 확인을 마치고 들어왔을 때 한 번 보여 준다(같은 방문에 대해서는 닫으면 다시 뜨지 않는다)
  const momentKey = params.from || last?.slotId || '';
  const [momentSeen, setMomentSeen] = useState<string | null>(null);
  const nextUp = next.data ? next.data.near.find((e) => !stamped.has(e.id)) : undefined;
  const top = board.data?.board.slice(0, 5) ?? [];
  const max = top[0]?.checkins ?? 1;

  return (
    <Screen title={t('stamps.title')}>
      <StampMoment
        visible={justChecked && momentSeen !== momentKey}
        onClose={() => setMomentSeen(momentKey)}
        count={trail.length}
        title={say[0]}
        sub={last ? `${last.title} · ${last.placeName}` : ''}
        streak={nightStreak(stamps, now)}
        onCoupon={
          params.coupon
            ? () => {
                setMomentSeen(momentKey);
                router.push(`/coupons/pick/${params.coupon}` as Href);
              }
            : null
        }
        next={
          nextUp
            ? {
                title: nextUp.title,
                typeKey: nextUp.typeKey,
                line: `${walkWhere(nextUp, t)} · ${tonightWhen(nextUp, t)}`,
                onPress: () => {
                  setMomentSeen(momentKey);
                  router.push(`/events/${nextUp.id}`);
                },
              }
            : null
        }
      />
      {/* 밤하늘 카드: 야치의 불빛이 오늘 밤 도장 수만큼 밝아진다 */}
      <View style={styles.hero}>
        <View pointerEvents="none" style={[styles.halo, { opacity: [0.15, 0.45, 0.7, 1][level] }]} />
        <MovingYachi expression={justChecked ? 'celebrate' : hero.expression} glow={level} motion={hero.motion} size={100} label={justChecked ? t('pamini.celebrating') : undefined} />
        <View style={styles.heroText}>
          {justChecked ? (
            <Text variant="label" weight="bold" color="lamp300" accessibilityLiveRegion="polite">
              {t('celebrate.checkedIn.title')} {t('celebrate.checkedIn.body')}
            </Text>
          ) : null}
          <Text variant="section" weight="heavy" color="surface">
            {say[0]}
          </Text>
          {say[1] ? (
            <Text variant="body" style={styles.heroSub}>
              {say[1]}
            </Text>
          ) : null}
          <View style={styles.heroCount}>
            <Lamps count={Math.min(trail.length, TRAIL_GOAL)} size={24} dark />
            <Text variant="label" weight="bold" tabular style={styles.heroCountText}>
              {t('stamps.tonightCount', { n: trail.length })}
            </Text>
          </View>
        </View>
      </View>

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

      <MyCoupons now={now} />

      {next.data ? <NearOutside lat={next.data.from.lat} lng={next.data.from.lng} /> : last ? <NearOutside lat={last.lat} lng={last.lng} /> : null}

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
              <View key={d} accessible accessibilityLabel={on ? `${d}${t('stamps.lit.sr')}` : d} style={[styles.district, night && styles.districtNight, on && styles.districtOn]}>
                {on ? (
                  <Day>
                    <Icon name="check" size={11} strokeWidth={3} />
                    <Text variant="caption" weight="heavy" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} style={styles.districtText}>
                      {d}
                    </Text>
                  </Day>
                ) : (
                  <Text variant="caption" weight="semibold" color="ink600" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} style={styles.districtText}>
                    {d}
                  </Text>
                )}
              </View>
            );
          })}
        </View>
      </View>

      {trail.length ? (
        <View style={styles.section}>
          <SectionTitle>{t('stamps.trail.title')}</SectionTitle>
          <View>
            {trail.map((st, i) => (
              <TrailStep key={st.slotId} stamp={st} index={i} last={i === trail.length - 1 && trail.length >= TRAIL_GOAL} />
            ))}
            {trail.length < TRAIL_GOAL ? <TrailStep index={trail.length} last pending={{ title: t('m.stamps.nextSlot'), hint: t('m.stamps.nextSlotHint') }} /> : null}
          </View>
        </View>
      ) : null}

      <View style={styles.section}>
        <SectionTitle right={board.data?.sample && top.length ? <SampleBadge /> : undefined}>{t('stamps.board.title')}</SectionTitle>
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
  hero: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    overflow: 'hidden',
    borderRadius: 28,
    padding: 20,
    backgroundImage: 'radial-gradient(120% 120% at 20% 0%, #2B2F6E 0%, #1E2157 55%, #15173B 100%)',
    boxShadow: shadow.float,
  },
  halo: { position: 'absolute', left: 4, top: -14, width: 150, height: 150, borderRadius: 75, backgroundImage: 'radial-gradient(circle, rgba(255, 210, 63, 0.5) 0%, rgba(255, 210, 63, 0) 70%)' },
  heroText: { flex: 1, gap: 2 },
  heroSub: { color: 'rgba(255, 255, 255, 0.82)' },
  heroCount: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 12 },
  heroCountText: { color: 'rgba(255, 255, 255, 0.88)' },
  feature: { overflow: 'hidden', borderRadius: radius.xl, borderWidth: 1, borderColor: tint(0.09), backgroundColor: colors.surface, boxShadow: shadow.card },
  featureMain: { flexDirection: 'row' },
  featureArt: { width: 124, alignSelf: 'stretch', minHeight: 140 },
  featureText: { flex: 1, gap: 2, paddingHorizontal: 14, paddingVertical: 14 },
  featureButton: { marginTop: 10 },
  scan: { marginTop: 12 },
  seeTonight: { marginTop: 8 },
  section: { marginTop: 28 },
  coupons: { gap: 8, marginTop: 10 },
  coupon: { flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: radius.lg, backgroundColor: tint(0.05), paddingHorizontal: 14, paddingVertical: 11 },
  couponNight: { backgroundColor: NIGHT.fill },
  couponUsed: { opacity: 0.6 },
  couponText: { flex: 1, minWidth: 0 },
  nearDesc: { marginTop: -4, marginBottom: 4 },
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
  // 25개 구를 5열 격자로. 불 켠 구는 노란 칸에 빛이 번진다
  districts: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 7 },
  district: { width: '19%', height: 42, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 2, borderRadius: 12, backgroundColor: colors.night100, paddingHorizontal: 4 },
  districtNight: { backgroundColor: NIGHT.fill },
  featureNight: { backgroundColor: NIGHT.surface, borderColor: NIGHT.line },
  districtOn: { backgroundColor: colors.lamp400, boxShadow: '0 0 12px rgba(255, 210, 63, 0.65)' },
  districtText: { flexShrink: 1 },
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
