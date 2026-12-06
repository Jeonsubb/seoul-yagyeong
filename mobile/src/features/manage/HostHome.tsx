// 호스트(VENUE_MANAGER)의 첫 탭. GET /manage/home 하나로 그린다.
//   지금 할 일(심사할 슬롯 → 리뷰·정산이 남은 슬롯, 줄마다 버튼 하나) → 오늘 밤 내 거점(방문 확인 수와 시간대별 막대)
//   → 내 거점(슬롯 올리기 버튼과 거점별 슬롯 수) 순서다. 승인 전의 호스트에게는 승인 대기 안내를 먼저 보인다.
// 노란 버튼은 하나만 둔다: 할 일이 있으면 첫 줄의 버튼, 없으면 슬롯 올리기(또는 첫 거점 등록).
import { formatKstDate, kstTimeStr } from '@shared/time';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, RefreshControl, StyleSheet, View } from 'react-native';
import { useAuth } from '@/auth/AuthProvider';
import { Button, Card, Icon, SampleBadge, Screen, Text, YachiNote, useNight } from '@/components';
import { HomeHeader, HomeSection, SmallPrimary, TodoCard, type TodoRowProps } from '@/features/home/parts';
import { useNow } from '@/features/citizen/ui';
import { ATTENDANCE_TEXT } from '@/features/safety/Attendance';
import { WeatherAlertBanner } from '@/features/safety/WeatherAlert';
import { colors, radius, tint } from '@/theme';
import { homeQuery, type ManageHomeData, type TodoItem, type TonightRuns } from './api';
import { ErrorBlock, LoadingBlock, PendingNotice } from './ui';

/** 할 일을 먼저 보여 주는 줄 수 */
const TODO_PREVIEW = 4;

function todoRow(t: TodoItem, primary: boolean, onPress: () => void): TodoRowProps {
  const sub = `${t.placeName} · ${t.title} · ${formatKstDate(new Date(t.startAt))}`;
  // 모집을 마감했지만 접수 중인 지원서가 없으면 확정 없이 마무리할지 고르는 일이 남는다
  if (t.task === 'REVIEW_APPLICANTS')
    return t.applicantCount > 0
      ? { icon: 'people', tone: 'lamp', title: `지원자 ${t.applicantCount}명 심사`, sub, action: '비교하기', primary, sample: t.sample, onPress }
      : { icon: 'people', tone: 'night', title: '지원자 없이 마감됨', sub, action: '열기', primary, sample: t.sample, onPress };
  if (t.task === 'SETTLE') return { icon: 'won', tone: 'mint', title: '정산하기', sub, action: '정산', primary, sample: t.sample, onPress };
  return { icon: 'pen', tone: 'night', title: '현장 기록·리뷰·정산', sub, action: '열기', primary, sample: t.sample, onPress };
}

export function HostHome() {
  const { data, error, isPending, refetch, isRefetching } = useQuery(homeQuery());
  return (
    <Screen scrollProps={{ refreshControl: <RefreshControl refreshing={isRefetching} onRefresh={() => void refetch()} tintColor={colors.night700} /> }}>
      {isPending ? <LoadingBlock /> : error || !data ? <ErrorBlock error={error} onRetry={() => void refetch()} /> : <HostBody data={data} />}
    </Screen>
  );
}

function HostBody({ data }: { data: ManageHomeData }) {
  const router = useRouter();
  const { user } = useAuth();
  const [allTodo, setAllTodo] = useState(false);
  const label = data.kind === 'PRIVATE_SPACE' ? '공간' : '거점';
  const todo = allTodo ? data.todo : data.todo.slice(0, TODO_PREVIEW);
  const onePlace = data.places.length === 1 ? data.places[0] : null;
  // 공개 중인 곳을 먼저, 그 안에서는 슬롯이 많은 곳부터
  const places = [...data.places].sort((a, b) => Number(b.status === 'PUBLISHED') - Number(a.status === 'PUBLISHED') || b.slotCount - a.slotCount);
  const addSlot = () => (onePlace ? router.push({ pathname: '/manage/places/[id]/slots/new', params: { id: onePlace.id } }) : router.navigate('/(host)/places'));

  return (
    <View>
      <HomeHeader hello={user?.organization || user?.name} title="지금 할 일" count={data.todo.length} accessory={user?.isSample ? <SampleBadge label="예시 계정" /> : null} />
      {data.accountStatus === 'PENDING' ? <PendingNotice label={label} style={styles.pending} /> : null}

      {data.todo.length ? (
        <>
          <TodoCard rows={todo.map((t, i) => todoRow(t, i === 0, () => router.push({ pathname: '/manage/slots/[id]', params: { id: t.slotId } })))} />
          {data.todo.length > TODO_PREVIEW ? (
            <Button small variant="secondary" title={allTodo ? '접기' : `${data.todo.length - TODO_PREVIEW}건 더 보기`} onPress={() => setAllTodo(!allTodo)} style={styles.more} />
          ) : null}
        </>
      ) : (
        <Card>
          <YachiNote expression="sleepy" title="지금 할 일이 없어요" body="새 지원이 오거나 운영이 끝나면 여기에 떠요." />
        </Card>
      )}

      <HomeSection title={`오늘 밤 내 ${label}`} />
      <TonightCard tonight={data.tonight} />

      <HomeSection
        title={`내 ${label}`}
        count={places.filter((p) => p.status !== 'HIDDEN').length}
        right={
          data.places.length ? (
            <SmallPrimary label="슬롯 올리기" icon="plus" soft={data.todo.length > 0} onPress={addSlot} />
          ) : data.canCreatePlace ? (
            <SmallPrimary label={`첫 ${label} 등록`} icon="plus" soft={data.todo.length > 0} onPress={() => router.push('/manage/places/new')} />
          ) : null
        }
      />
      {data.places.length === 0 ? (
        <Text variant="body" color="ink600" style={styles.empty}>
          아직 등록한 {label}이 없어요.
        </Text>
      ) : (
        <View style={styles.places}>
          {places.filter((p) => p.status !== 'HIDDEN').slice(0, 5).map((p) => (
            <Pressable
              key={p.id}
              accessibilityRole="link"
              accessibilityLabel={`${p.name}, 모집 ${p.slotCounts.RECRUITING}, 심사 ${p.slotCounts.REVIEWING}, 확정 ${p.slotCounts.CONFIRMED}${p.isSample ? ', 예시 데이터' : ''}`}
              onPress={() => router.push({ pathname: '/manage/places/[id]', params: { id: p.id } })}
              style={({ pressed }) => [styles.place, pressed && styles.pressed]}
            >
              <View style={styles.placeText}>
                <View style={styles.titleLine}>
                  <Text variant="body" weight="bold" numberOfLines={1} style={styles.shrink}>
                    {p.name}
                  </Text>
                  {p.isSample ? <SampleBadge label="예시" /> : null}
                </View>
                <Text variant="label" color="ink600" tabular>
                  모집 {p.slotCounts.RECRUITING} · 심사 {p.slotCounts.REVIEWING} · 확정 {p.slotCounts.CONFIRMED}
                </Text>
              </View>
              <Icon name="chevron" size={16} color="ink500" />
            </Pressable>
          ))}
          {data.places.length > 5 ? (
            <Button small variant="secondary" title={`${label} ${data.places.length}곳 모두 보기`} onPress={() => router.navigate('/(host)/places')} />
          ) : null}
        </View>
      )}
    </View>
  );
}

/**
 * 오늘 밤 내 거점: 운영 중인 곳 수, 오늘 밤 방문 확인 수, 18시부터 1시간씩의 막대(지금 시간대는 모닝옐로우, 아직 오지 않은 시간은 옅게),
 * 그 아래에 슬롯별 방문 확인 수. 오늘 밤 운영이 없으면 다음 확정 일정을 한 줄로 알린다.
 */
function TonightCard({ tonight }: { tonight: TonightRuns }) {
  const router = useRouter();
  const now = useNow();
  const night = useNight();
  if (!tonight.slots.length) {
    return (
      <View style={styles.quiet}>
        <Text variant="body" weight="bold">
          오늘 밤 운영이 없어요.
        </Text>
        {tonight.next ? (
          <Pressable
            accessibilityRole="link"
            accessibilityLabel={`다음 운영 ${formatKstDate(new Date(tonight.next.startAt))} ${kstTimeStr(new Date(tonight.next.startAt))}, ${tonight.next.placeName} ${tonight.next.title}`}
            onPress={() => router.push({ pathname: '/manage/slots/[id]', params: { id: tonight.next!.slotId } })}
            style={({ pressed }) => [styles.nextLine, pressed && styles.pressed]}
          >
            <Text variant="label" color="ink600" style={styles.shrink}>
              다음 운영 · {formatKstDate(new Date(tonight.next.startAt))} {kstTimeStr(new Date(tonight.next.startAt))} · {tonight.next.placeName}
            </Text>
            {tonight.next.sample ? <SampleBadge label="예시" /> : null}
          </Pressable>
        ) : null}
        {tonight.next?.weatherAlert ? <WeatherAlertBanner alert={tonight.next.weatherAlert} rainPlan={tonight.next.rainPlan} style={styles.alert} /> : null}
      </View>
    );
  }
  // 날씨 경고는 오늘 밤 운영 가운데 가장 먼저 시작하는 것 하나만 보인다
  const alerted = tonight.slots.find((s) => s.weatherAlert);
  const from = Date.parse(tonight.from);
  const nowIdx = Math.floor((now.getTime() - from) / 3_600_000);
  const max = Math.max(1, ...tonight.hourly);
  const running = tonight.slots.filter((s) => Date.parse(s.startAt) <= now.getTime() && Date.parse(s.endAt) > now.getTime()).length;
  return (
    <View style={[styles.live, night && styles.liveNight]}>
      <View style={styles.liveTop}>
        <Text variant="body" weight="bold" style={styles.shrink}>
          {running ? `${running}곳 운영 중` : `오늘 밤 ${tonight.slots.length}곳 운영`}
        </Text>
        <View style={styles.liveChips}>
          {tonight.sample ? <SampleBadge label="예시" /> : null}
          <View style={styles.liveChip}>
            <View style={styles.liveDot} />
            <Text variant="caption" weight="bold" color="surface">
              실시간
            </Text>
          </View>
        </View>
      </View>
      <Text weight="heavy" tabular style={styles.liveNumber} accessibilityLabel={`오늘 밤 방문 확인 ${tonight.checkins}건`}>
        {tonight.checkins}
        <Text variant="body" weight="bold" color="ink600">
          {' '}
          건 방문 확인
        </Text>
      </Text>
      <View style={styles.spark} accessible accessibilityRole="image" accessibilityLabel={`18시부터 1시간씩 방문 확인 수: ${tonight.hourly.join(', ')}`}>
        {tonight.hourly.map((n, i) => (
          <View key={i} style={[styles.bar, night && { backgroundColor: '#B9C2FF' }, { height: `${Math.max(8, (n / max) * 100)}%` }, i === nowIdx ? styles.barNow : i > nowIdx ? styles.barLater : null]} />
        ))}
      </View>
      <View style={styles.ticks}>
        {['18', '24', '06'].map((h) => (
          <Text key={h} variant="caption" color="ink600" tabular>
            {h}
          </Text>
        ))}
      </View>
      {alerted?.weatherAlert ? <WeatherAlertBanner alert={alerted.weatherAlert} rainPlan={alerted.rainPlan} style={styles.alert} /> : null}
      <View style={styles.liveRows}>
        {tonight.slots.map((s) => (
          <Pressable
            key={s.slotId}
            accessibilityRole="link"
            accessibilityLabel={`${s.placeName} ${s.title}${s.attendance && ATTENDANCE_TEXT[s.attendance] ? `, 셀러 ${ATTENDANCE_TEXT[s.attendance]}` : ''}, 방문 확인 ${s.checkins}건, QR과 심사 화면 열기`}
            onPress={() => router.push({ pathname: '/manage/slots/[id]', params: { id: s.slotId } })}
            style={({ pressed }) => [styles.liveRow, pressed && styles.pressed]}
          >
            <View style={styles.liveName}>
              <Text variant="label" weight="semibold" numberOfLines={1}>
                {s.placeName} · {s.title}
              </Text>
              {/* 확정된 셀러의 출석: 참석 확인, 도착 확인, 노쇼 */}
              {s.attendance && ATTENDANCE_TEXT[s.attendance] ? (
                <Text variant="caption" weight="bold" color={s.attendance === 'NO_SHOW' || s.attendance === 'MISSED' ? 'danger' : s.attendance === 'ARRIVED' || s.attendance === 'RECONFIRMED' ? 'mint600' : 'ink600'} numberOfLines={1}>
                  셀러 {ATTENDANCE_TEXT[s.attendance]}
                </Text>
              ) : null}
            </View>
            <Text variant="label" weight="bold" tabular>
              {s.checkins}건
            </Text>
            <Icon name="chevron" size={14} color="ink500" />
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  shrink: { flexShrink: 1 },
  alert: { marginTop: 12 },
  liveName: { flex: 1, minWidth: 0 },
  pressed: { opacity: 0.6 },
  pending: { marginBottom: 16 },
  more: { marginTop: 8 },
  empty: { borderRadius: 16, backgroundColor: tint(0.05), paddingHorizontal: 16, paddingVertical: 14 },
  quiet: { gap: 4, borderRadius: radius.xl, backgroundColor: tint(0.05), paddingHorizontal: 16, paddingVertical: 14 },
  nextLine: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 32 },
  live: { borderRadius: radius.xl, padding: 16, backgroundImage: 'linear-gradient(160deg, #E3E8FF 0%, #EFE6F6 60%, #FFE4BD 100%)' },
  liveNight: { backgroundImage: 'linear-gradient(160deg, #232762 0%, #3A3180 60%, #6A4A86 100%)' },
  liveTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  liveChips: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  liveChip: { flexDirection: 'row', alignItems: 'center', gap: 5, borderRadius: radius.pill, backgroundColor: colors.night900, paddingHorizontal: 10, paddingVertical: 4 },
  liveDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.morning },
  liveNumber: { fontSize: 32, lineHeight: 40, letterSpacing: -0.8, marginTop: 6 },
  spark: { height: 44, flexDirection: 'row', alignItems: 'flex-end', gap: 4, marginTop: 10 },
  bar: { flex: 1, borderRadius: 3, backgroundColor: colors.night700 },
  barNow: { backgroundColor: colors.morning },
  barLater: { backgroundColor: '#C7CFFC', opacity: 0.45 },
  ticks: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 },
  liveRows: { marginTop: 10, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: tint(0.2) },
  liveRow: { minHeight: 40, flexDirection: 'row', alignItems: 'center', gap: 8 },
  places: { gap: 8 },
  place: { minHeight: 60, flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: radius.lg, backgroundColor: tint(0.05), paddingHorizontal: 16, paddingVertical: 12 },
  placeText: { flex: 1, gap: 2 },
  titleLine: { flexDirection: 'row', alignItems: 'center', gap: 6 },
});
