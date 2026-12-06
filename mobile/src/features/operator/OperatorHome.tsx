// 셀러의 홈 탭. GET /operator/home과 모집 중인 자리 목록(GET /slots)으로 그린다.
// 맨 위에 다음 일정까지 남은 시간(남색 카드) → 해야 할 일(프로필, 매출 신고, 리뷰) → 지원 현황(숫자 셋과 목록)
// → 나에게 맞는 자리(내 프로필의 유형으로 거른 모집 중인 자리) → 확정된 다른 일정 → 내 성과 → 받은 리뷰 순서다.
// 알림은 알림 탭에, 계정과 로그아웃은 내 정보 탭에 있다.
// 노란 버튼은 하나만 둔다: 다음 일정이 있으면 그 카드의 길 찾기, 없으면 할 일의 첫 줄이 그 자리를 차지한다.
import { CONTENT_TYPE_LABEL } from '@shared/domain/content-types';
import { formatKstDate, kstDayDiff } from '@shared/time';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Alert, Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { Button, Card, Chip, Icon, NightArt, Notice, SampleBadge, Screen, Text, Yachi, YachiNote, YachiSays, Day } from '@/components';
import { HomeHeader, HomeSection, MiniStats, TodoCard, type TodoRowProps } from '@/features/home/parts';
import { useNow } from '@/features/citizen/ui';
import { ATTENDANCE_TEXT, AttendanceAction } from '@/features/safety/Attendance';
import { WeatherAlertBanner } from '@/features/safety/WeatherAlert';
import { useT } from '@/i18n';
import { durationText } from '@/lib/dates';
import { openMapSearch } from '@/lib/maps';
import { colors, layout, radius, shadow } from '@/theme';
import { fetchOperatorHome, fetchSlots, NO_FILTERS, operatorHomeKey, withdrawApplication, type ApplicationItem, type ApplicationStatus, type OperatorHomeData, type ReceivedReview, type SlotListItem } from './api';
import { useKeyboardReveal } from './keyboard';
import { OutcomeSummary } from './OutcomeSummary';
import { ReviewCard } from './ReviewForm';
import { SalesReportCard } from './SalesReport';
import { EmptyNote, FoldList, LoadError, SectionTitle, SlotStatusChip, Stars, errorText, feeText, whenLine } from './ui';

/** 나에게 맞는 자리로 보여 주는 개수 */
const MATCH_COUNT = 6;

const APP_STATUS: Record<ApplicationStatus, { label: string; tone: 'lamp' | 'success' | 'default' }> = {
  SUBMITTED: { label: '접수', tone: 'lamp' },
  ACCEPTED: { label: '수락', tone: 'success' },
  REJECTED: { label: '거절', tone: 'default' },
  WITHDRAWN: { label: '지원 취소', tone: 'default' },
};

export function OperatorHome() {
  const qc = useQueryClient();
  const home = useQuery({ queryKey: operatorHomeKey, queryFn: ({ signal }) => fetchOperatorHome(signal) });
  const [pulling, setPulling] = useState(false);
  const kb = useKeyboardReveal(24);

  const refresh = async () => {
    setPulling(true);
    await home.refetch();
    setPulling(false);
  };
  const reload = async () => {
    await home.refetch();
    void qc.invalidateQueries({ queryKey: ['slots'] });
    void qc.invalidateQueries({ queryKey: ['slot'] });
  };

  return (
    <Screen
      scrollProps={{ ...kb.scrollProps, refreshControl: <RefreshControl refreshing={pulling} onRefresh={refresh} tintColor={colors.night700} /> }}
    >
      {home.data ? (
        <HomeBody data={home.data} reload={reload} />
      ) : home.isError ? (
        <Card>
          <LoadError error={home.error} onRetry={() => void home.refetch()} />
        </Card>
      ) : (
        <View style={styles.loading} accessibilityLabel="불러오는 중">
          <ActivityIndicator color={colors.night700} />
        </View>
      )}
    </Screen>
  );
}

function HomeBody({ data, reload }: { data: OperatorHomeData; reload: () => Promise<void> }) {
  const router = useRouter();
  const t = useT();
  const now = useNow();
  const { profile, rating, outcome, upcoming, toReportSales, toReview, applications, receivedReviews } = data;
  // 할 일에서 고른 매출 신고·리뷰의 폼을 할 일 카드 바로 아래에 편다(한 번에 하나)
  const [openTask, setOpenTask] = useState<string | null>(null);
  const [showApps, setShowApps] = useState(false);
  const [withdrawing, setWithdrawing] = useState<string | null>(null);
  const [withdrawError, setWithdrawError] = useState<string | null>(null);

  // 나에게 맞는 자리: 모집 중이고, 내 프로필의 유형을 받는 자리 중 아직 지원하지 않은 곳(마감이 가까운 순)
  const slots = useQuery({ queryKey: ['slots', NO_FILTERS], queryFn: ({ signal }) => fetchSlots(NO_FILTERS, signal), enabled: !!profile });
  const applied = new Set([...applications.pending, ...applications.past, ...upcoming].map((a) => a.slotId));
  const myTypes = profile?.contentTypes ?? [];
  const matches = (slots.data?.slots ?? [])
    .filter((s) => s.status === 'RECRUITING' && !applied.has(s.id) && s.allowedTypes.some((ty) => myTypes.includes(ty)))
    .sort((a, b) => Date.parse(a.applyDeadline) - Date.parse(b.applyDeadline))
    .slice(0, MATCH_COUNT);

  const next = upcoming[0] ?? null;
  const totalApps = applications.pending.length + applications.past.length;

  const todo: (TodoRowProps & { key: string; form?: 'sales' | 'review'; item?: ApplicationItem })[] = [];
  if (!profile) todo.push({ key: 'profile', icon: 'pen', tone: 'lamp', title: '프로필 만들기', sub: '프로필이 있어야 자리에 지원할 수 있어요.', action: '만들기', onPress: () => router.push('/operator/profile' as Href) });
  for (const a of toReportSales.slice(0, 3))
    todo.push({ key: `s-${a.id}`, form: 'sales', item: a, icon: 'won', tone: 'lamp', title: a.settlement?.revenueSplit ? '매출 신고 고치기' : '매출 신고', sub: `${a.place.name} · ${formatKstDate(new Date(a.slot.startAt))} · ${feeText(a.slot)}`, action: '신고', sample: a.slot.sample, onPress: () => setOpenTask(openTask === `s-${a.id}` ? null : `s-${a.id}`) });
  if (toReview[0]) {
    const a = toReview[0];
    todo.push({ key: `r-${a.id}`, form: 'review', item: a, icon: 'star', tone: 'night', title: '리뷰 남기기', sub: `${a.place.name} · ${formatKstDate(new Date(a.slot.startAt))}`, action: '쓰기', sample: a.slot.sample, onPress: () => setOpenTask(openTask === `r-${a.id}` ? null : `r-${a.id}`) });
  }
  // 노란 버튼: 다음 일정 카드가 없을 때만 할 일의 첫 줄에 준다
  if (!next && todo[0]) todo[0].primary = true;
  const opened = todo.find((x) => x.key === openTask);

  const withdraw = (a: ApplicationItem) => {
    Alert.alert('지원을 취소할까요?', `${a.place.name} · ${a.slot.title}\n취소하면 이 자리에 다시 지원할 수 없어요.`, [
      { text: '그대로 두기', style: 'cancel' },
      {
        text: '지원 취소',
        style: 'destructive',
        onPress: () => {
          setWithdrawing(a.id);
          setWithdrawError(null);
          withdrawApplication(a.id)
            .then(() => reload())
            .catch((e) => setWithdrawError(errorText(e, '지원을 취소하지 못했어요.')))
            .finally(() => setWithdrawing(null));
        },
      },
    ]);
  };

  const appRow = (a: ApplicationItem) => (
    <View>
      <View style={styles.chips}>
        <Chip label={APP_STATUS[a.status].label} tone={APP_STATUS[a.status].tone} />
        <SlotStatusChip status={a.slot.status} />
        {a.slot.sample ? <SampleBadge label="예시" /> : null}
      </View>
      <Text variant="lead" weight="semibold" style={styles.rowTitle}>
        {a.title}
      </Text>
      <Pressable
        accessibilityRole="link"
        accessibilityLabel={`${a.place.name} · ${a.slot.title}, 자리 보기`}
        hitSlop={{ top: 8, bottom: 8 }}
        onPress={() => router.push({ pathname: '/slots/[id]', params: { id: a.slotId } })}
        style={styles.linkRow}
      >
        <Text color="ink800" style={styles.linkText}>
          {a.place.name} · {a.slot.title}
        </Text>
        <Icon name="chevron" size={14} color="ink500" />
      </Pressable>
      <Text variant="label" color="ink600" tabular>
        {whenLine(a.slot)} · {formatKstDate(new Date(a.createdAt))} 지원{a.settlement?.status === 'PAID' ? ' · 정산 완료' : ''}
      </Text>
      {a.decisionNote ? (
        <Text variant="label" color="ink600">
          메모: {a.decisionNote}
        </Text>
      ) : null}
      {a.canWithdraw ? (
        <Button small variant="danger" block={false} title="지원 취소" loading={withdrawing === a.id} disabled={withdrawing !== null && withdrawing !== a.id} onPress={() => withdraw(a)} style={styles.withdraw} />
      ) : null}
    </View>
  );

  const upcomingRow = (a: ApplicationItem) => (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={`${a.title}, ${a.place.name}, ${whenLine(a.slot)}, ${feeText(a.slot)}`}
      accessibilityHint="시민에게 보이는 화면을 열어요"
      onPress={() => router.push(`/events/${a.slotId}` as Href)}
      style={({ pressed }) => [styles.upcoming, pressed && styles.pressed]}
    >
      <View style={styles.flex}>
        <Text weight="bold" tabular color="night700">
          {whenLine(a.slot)}
        </Text>
        <View style={styles.titleLine}>
          <Text variant="lead" weight="semibold" style={styles.shrink}>
            {a.title}
          </Text>
          {a.slot.sample ? <SampleBadge label="예시" /> : null}
        </View>
        <Text color="ink800">{a.place.name}</Text>
        <Text variant="label" color="ink600" tabular>
          {feeText(a.slot)} · 운영 규칙 동의 기록됨
        </Text>
      </View>
      <Icon name="chevron" size={16} color="ink500" />
    </Pressable>
  );

  const reviewRow = (r: ReceivedReview) => (
    <View>
      <View style={styles.reviewHead}>
        <Stars value={r.rating} />
        <Text weight="semibold" style={styles.shrink}>
          {r.placeName}
        </Text>
        {r.isSample ? <SampleBadge label="예시" /> : null}
      </View>
      <Text color="ink800" style={styles.reviewText}>
        {r.comment}
      </Text>
    </View>
  );

  const nextToday = next ? kstDayDiff(now, new Date(next.slot.startAt)) === 0 : false;

  return (
    <View>
      <HomeHeader
        hello={profile ? `${profile.displayName}님` : undefined}
        title={next ? (nextToday ? '오늘 일정' : '다음 일정') : '내 활동'}
        accessory={profile?.isSample ? <SampleBadge label="예시" /> : null}
      />

      {next ? <NextRunCard a={next} now={now} t={t} reload={reload} /> : null}

      {todo.length ? (
        <>
          <HomeSection title="해야 할 일" count={todo.length} />
          <TodoCard rows={todo} />
          {opened?.form === 'sales' && opened.item ? (
            <View style={styles.form}>
              <SalesReportCard item={opened.item} open primary={false} onOpen={() => undefined} onReported={reload} />
            </View>
          ) : opened?.form === 'review' && opened.item ? (
            <View style={styles.form}>
              <ReviewCard key={opened.item.id} item={opened.item} primary={false} onDone={reload} />
            </View>
          ) : null}
        </>
      ) : null}

      {!profile ? (
        <Card style={styles.form}>
          <YachiSays size={64}>프로필부터 만들어 줘. 그래야 지원할 수 있어!</YachiSays>
        </Card>
      ) : null}

      <HomeSection title="지원 현황" action={totalApps ? (showApps ? '접기' : '모두 보기') : undefined} onAction={() => setShowApps(!showApps)} />
      <MiniStats
        items={[
          { label: '심사 중', value: applications.pending.length },
          { label: '확정', value: upcoming.length },
          { label: '지난 운영', value: outcome.summary.runs },
        ]}
      />
      {withdrawError ? (
        <Notice tone="warn" style={styles.notice}>
          {withdrawError}
        </Notice>
      ) : null}
      {totalApps === 0 ? (
        <Card style={styles.form}>
          <YachiNote expression="sleepy" label="졸린 야치" title="아직 지원한 자리가 없어요" body="모집 중인 자리를 둘러보세요.">
            <Button small variant="secondary" block={false} title="자리 찾기" onPress={() => router.navigate('/(seller)/slots')} style={styles.center} />
          </YachiNote>
        </Card>
      ) : showApps ? (
        <View style={styles.form}>
          {applications.pending.length === 0 ? <EmptyNote>결과를 기다리는 지원서가 없어요.</EmptyNote> : <FoldList items={applications.pending} keyOf={(a) => a.id} render={appRow} />}
          {applications.past.length ? (
            <FoldList items={applications.past.slice(0, 30)} initial={0} keyOf={(a) => a.id} render={appRow} moreLabel={() => `지난 지원 ${applications.past.length}건 보기`} style={styles.past} />
          ) : null}
          {applications.past.length > 30 ? (
            <Text variant="caption" color="ink600" style={styles.pastNote}>
              지난 지원은 최근 30건만 보여 줘요.
            </Text>
          ) : null}
        </View>
      ) : null}

      {profile ? (
        <>
          <HomeSection title="나에게 맞는 자리" action="자리 찾기" onAction={() => router.navigate('/(seller)/slots')} />
          {slots.isPending ? (
            <Text variant="label" color="ink600">
              불러오는 중…
            </Text>
          ) : matches.length === 0 ? (
            <EmptyNote>{`지금 ${myTypes.map((ty) => CONTENT_TYPE_LABEL[ty]).join('·')}을 받는 모집 중인 자리가 없어요.`}</EmptyNote>
          ) : (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.bleed} contentContainerStyle={styles.minis}>
              {matches.map((s) => (
                <MatchCard key={s.id} slot={s} type={s.allowedTypes.find((ty) => myTypes.includes(ty)) ?? s.allowedTypes[0]} />
              ))}
            </ScrollView>
          )}
        </>
      ) : null}

      {upcoming.length > 1 ? (
        <>
          <HomeSection title="확정된 다른 일정" count={upcoming.length - 1} />
          <FoldList items={upcoming.slice(1)} keyOf={(a) => a.id} render={upcomingRow} />
        </>
      ) : null}

      {outcome.summary.runs > 0 ? (
        <View style={styles.section}>
          <SectionTitle title="내 성과" accessory={outcome.sample ? <SampleBadge /> : null} />
          <OutcomeSummary summary={outcome.summary} />
        </View>
      ) : null}

      {profile && rating.avg != null ? (
        <View style={styles.rating}>
          <Stars value={rating.avg} />
          <Text variant="label" weight="semibold" tabular>
            {rating.avg}
          </Text>
          <Text variant="label" color="ink600">
            거점 리뷰 {rating.count}개 · {profile.contentTypes.map((ty) => CONTENT_TYPE_LABEL[ty]).join(' · ')}
            {profile.region ? ` · ${profile.region}` : ''}
          </Text>
          <Pressable accessibilityRole="button" accessibilityLabel="프로필 수정" hitSlop={8} onPress={() => router.push('/operator/profile' as Href)}>
            <Text variant="label" weight="semibold" color="ink700" style={styles.underline}>
              프로필 수정
            </Text>
          </Pressable>
        </View>
      ) : null}

      {receivedReviews.length ? (
        <View style={styles.section}>
          <SectionTitle title="거점에서 받은 리뷰" />
          <FoldList items={receivedReviews} keyOf={(r) => r.id} render={reviewRow} moreLabel={(n) => `${n}개 더 보기`} />
        </View>
      ) : null}
    </View>
  );
}

/**
 * 다음 일정 카드(남색): 시작까지 남은 시간을 크게, 진행 중이면 끝나기까지 남은 시간.
 * 하루보다 많이 남았으면 "D-2"로 적는다. 길 찾기(노랑), 자리 정보, 시민에게 보이는 화면.
 */
function NextRunCard({ a, now, t, reload }: { a: ApplicationItem; now: Date; t: ReturnType<typeof useT>; reload: () => Promise<void> }) {
  const router = useRouter();
  const start = new Date(a.slot.startAt);
  const end = new Date(a.slot.endAt);
  const live = now >= start && now < end;
  const left = live ? end.getTime() - now.getTime() : start.getTime() - now.getTime();
  const days = kstDayDiff(now, start);
  const big = live || left < 24 * 3_600_000 ? durationText(left, t) : `D-${days}`;
  // 출석: 지금 할 일이 있으면(참석 확인, 도착 확인) 그 버튼이 이 카드의 노란 버튼이 되고, 길 찾기는 남색으로 물러난다
  const state = a.attendance?.state ?? 'NONE';
  const due = state === 'RECONFIRM_DUE' || state === 'ARRIVE_DUE';
  const mark = due ? null : ATTENDANCE_TEXT[state];
  return (
    <View style={styles.next} accessible={false}>
      <Yachi expression={live ? 'excited' : 'guide'} glow={live ? 3 : 2} size={72} style={styles.nextYachi} />
      <Text variant="label" weight="bold" color="lamp300">
        {live ? '진행 중 · 끝나기까지' : '시작까지'}
      </Text>
      <Text weight="heavy" tabular color="surface" style={styles.nextBig} accessibilityLabel={`${live ? '끝나기까지' : '시작까지'} ${big}`}>
        {big}
      </Text>
      <View style={styles.titleLine}>
        <Text variant="lead" weight="heavy" color="surface" style={styles.shrink}>
          {a.title}
        </Text>
        {a.slot.sample ? <SampleBadge label="예시" dark /> : null}
      </View>
      <Text variant="label" tabular style={styles.nextSub}>
        {a.place.name} · {whenLine(a.slot)} · {feeText(a.slot)}
      </Text>
      {mark ? (
        <View style={styles.nextMark} accessible accessibilityLabel={mark}>
          <Icon name={state === 'NO_SHOW' || state === 'MISSED' ? 'flag' : 'check'} size={14} strokeWidth={2.6} color="lamp300" />
          <Text variant="label" weight="bold" color="lamp300">
            {mark}
          </Text>
        </View>
      ) : null}
      {a.weatherAlert ? <WeatherAlertBanner alert={a.weatherAlert} rainPlan={a.slot.rainPlan} style={styles.nextAlert} /> : null}
      {due && a.attendance ? <AttendanceAction slotId={a.slotId} attendance={a.attendance} onDone={reload} style={styles.nextAttend} /> : null}
      <View style={styles.nextActions}>
        <Pressable accessibilityRole="button" accessibilityLabel={`${a.place.name} 길 찾기`} onPress={() => void openMapSearch(`${a.place.name} ${a.place.district}`)} style={({ pressed }) => [styles.nextAct, !due && styles.nextActPrimary, pressed && styles.pressed]}>
          {due ? (
            <Text variant="body" weight="bold" color="surface">
              길 찾기
            </Text>
          ) : (
            <Day>
              <Text variant="body" weight="bold">
                길 찾기
              </Text>
            </Day>
          )}
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="자리 정보와 운영 규칙" onPress={() => router.push({ pathname: '/slots/[id]', params: { id: a.slotId } })} style={({ pressed }) => [styles.nextAct, pressed && styles.pressed]}>
          <Text variant="body" weight="bold" color="surface">
            운영 규칙
          </Text>
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="시민에게 보이는 화면" onPress={() => router.push(`/events/${a.slotId}` as Href)} style={({ pressed }) => [styles.nextAct, pressed && styles.pressed]}>
          <Text variant="body" weight="bold" color="surface">
            시민 화면
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

/** 나에게 맞는 자리(작은 그림 카드) */
function MatchCard({ slot, type }: { slot: SlotListItem; type: SlotListItem['allowedTypes'][number] }) {
  const router = useRouter();
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={`${slot.place.name}, ${slot.title}, ${whenLine(slot)}, ${feeText(slot)}${slot.sample ? ', 예시 데이터' : ''}`}
      onPress={() => router.push({ pathname: '/slots/[id]', params: { id: slot.id } })}
      style={({ pressed }) => [styles.mini, pressed && styles.pressed]}
    >
      <NightArt type={type} style={styles.miniArt} />
      <View style={styles.titleLine}>
        <Text variant="body" weight="bold" numberOfLines={1} style={styles.shrink}>
          {slot.place.name}
        </Text>
        {slot.sample ? <SampleBadge label="예시" /> : null}
      </View>
      <Text variant="caption" color="ink600" numberOfLines={1} tabular>
        {formatKstDate(new Date(slot.startAt))} · {feeText(slot)}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  underline: { textDecorationLine: 'underline' },
  form: { marginTop: 12 },
  bleed: { marginHorizontal: -layout.gutter, flexGrow: 0 },
  minis: { paddingHorizontal: layout.gutter, gap: 10 },
  mini: { width: 160, gap: 2 },
  miniArt: { height: 96, borderRadius: radius.lg, marginBottom: 6 },
  next: {
    overflow: 'hidden',
    borderRadius: 28,
    padding: 20,
    backgroundImage: 'radial-gradient(120% 140% at 100% 0%, #343A8C 0%, #1E2157 60%, #15173B 100%)',
    boxShadow: shadow.float,
  },
  nextYachi: { position: 'absolute', right: 12, top: 10 },
  nextBig: { fontSize: 34, lineHeight: 42, letterSpacing: -1, marginTop: 2, marginBottom: 8 },
  nextSub: { marginTop: 2, color: 'rgba(255, 255, 255, 0.78)' },
  nextMark: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 8 },
  nextAlert: { marginTop: 14 },
  nextAttend: { marginTop: 14 },
  nextActions: { flexDirection: 'row', gap: 8, marginTop: 16 },
  nextAct: { flex: 1, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 13, backgroundColor: '#3D44A3' },
  nextActPrimary: { backgroundColor: colors.lamp400 },
  shrink: { flexShrink: 1 },
  center: { alignSelf: 'center', marginTop: 8 },
  pressed: { opacity: 0.7 },
  loading: { paddingVertical: 64, alignItems: 'center' },
  section: { marginTop: 28 },
  cards: { gap: 12 },
  notice: { marginBottom: 10 },
  rating: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6, marginTop: 28 },
  titleLine: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 },
  rowTitle: { marginTop: 8 },
  linkRow: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 28 },
  linkText: { flexShrink: 1 },
  withdraw: { marginTop: 10 },
  upcoming: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  reviewHead: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  reviewText: { marginTop: 4 },
  past: { marginTop: 10 },
  pastNote: { marginTop: 6 },
});
