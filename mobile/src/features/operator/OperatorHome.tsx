// 셀러의 홈 탭(내 활동). GET /operator/home 하나로 그린다.
// 프로필 → 내 성과 → 매출 신고 → 리뷰 → 확정된 일정 → 지원 현황 → 받은 리뷰 순서다.
// 알림은 알림 탭에, 계정과 로그아웃은 내 정보 탭에 있다.
// 노란 버튼은 하나만 둔다: 프로필 만들기 > 매출 신고 > 리뷰 남기기 순으로 그 자리를 차지한다.
import { CONTENT_TYPE_LABEL } from '@shared/domain/content-types';
import { formatKstDate } from '@shared/time';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Alert, Pressable, RefreshControl, StyleSheet, View } from 'react-native';
import { Button, Card, Chip, Icon, Notice, SampleBadge, Screen, Text, YachiNote, YachiSays } from '@/components';
import { colors } from '@/theme';
import { fetchOperatorHome, operatorHomeKey, withdrawApplication, type ApplicationItem, type ApplicationStatus, type OperatorHomeData, type ReceivedReview } from './api';
import { useKeyboardReveal } from './keyboard';
import { OutcomeSummary } from './OutcomeSummary';
import { ReviewCard } from './ReviewForm';
import { SalesReportCard } from './SalesReport';
import { EmptyNote, FoldList, LoadError, SectionTitle, SlotStatusChip, Stars, errorText, feeText, whenLine } from './ui';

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
      title="내 활동"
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
  const { profile, rating, outcome, upcoming, toReportSales, toReview, applications, receivedReviews } = data;
  // 매출을 아직 신고하지 않은 첫 자리의 폼을 펼쳐 둔다
  const [salesOpen, setSalesOpen] = useState<string | null>(() => (toReportSales.find((a) => !a.settlement?.revenueSplit) ?? toReportSales[0])?.id ?? null);
  const [withdrawing, setWithdrawing] = useState<string | null>(null);
  const [withdrawError, setWithdrawError] = useState<string | null>(null);

  const primaryIs: 'profile' | 'sales' | 'review' | null = !profile ? 'profile' : toReportSales.length ? 'sales' : toReview.length ? 'review' : null;
  const totalApps = applications.pending.length + applications.past.length;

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

  return (
    <View>
      {!profile ? (
        <Card>
          <YachiSays size={64}>프로필부터 만들어 줘. 그래야 지원할 수 있어!</YachiSays>
          <Button title="프로필 만들기" onPress={() => router.push('/operator/profile' as Href)} style={styles.profileButton} />
        </Card>
      ) : (
        <Card>
          <View style={styles.profile}>
            <View style={styles.flex}>
              <View style={styles.titleLine}>
                <Text variant="section" style={styles.shrink}>
                  {profile.displayName}
                </Text>
                {profile.isSample ? <SampleBadge label="예시" /> : null}
              </View>
              <Text variant="label" color="ink600" style={styles.profileSub}>
                {profile.contentTypes.map((t) => CONTENT_TYPE_LABEL[t]).join(' · ')}
                {profile.region ? ` · ${profile.region}` : ''}
              </Text>
              {rating.avg != null ? (
                <View style={styles.rating}>
                  <Stars value={rating.avg} />
                  <Text variant="label" weight="semibold" tabular>
                    {rating.avg}
                  </Text>
                  <Text variant="label" color="ink600">
                    거점 리뷰 {rating.count}개
                  </Text>
                </View>
              ) : null}
            </View>
            <Button small variant="secondary" block={false} title="수정" accessibilityLabel="프로필 수정" onPress={() => router.push('/operator/profile' as Href)} />
          </View>
        </Card>
      )}

      {outcome.summary.runs > 0 ? (
        <View style={styles.section}>
          <SectionTitle title="내 성과" accessory={outcome.sample ? <SampleBadge /> : null} />
          <OutcomeSummary summary={outcome.summary} />
        </View>
      ) : null}

      {toReportSales.length ? (
        <View style={styles.section}>
          <SectionTitle title={`매출 신고 ${toReportSales.length}건`} />
          <View style={styles.cards}>
            {toReportSales.slice(0, 5).map((a) => (
              <SalesReportCard key={a.id} item={a} open={salesOpen === a.id} primary={primaryIs === 'sales'} onOpen={() => setSalesOpen(a.id)} onReported={reload} />
            ))}
          </View>
        </View>
      ) : null}

      {toReview.length ? (
        <View style={styles.section}>
          <SectionTitle title={`리뷰를 기다리는 자리 ${toReview.length}곳`} />
          <ReviewCard key={toReview[0].id} item={toReview[0]} primary={primaryIs === 'review'} onDone={reload} />
        </View>
      ) : null}

      <View style={styles.section}>
        <SectionTitle title="확정된 일정" />
        {upcoming.length === 0 ? <EmptyNote>아직 확정된 일정이 없어요.</EmptyNote> : <FoldList items={upcoming} keyOf={(a) => a.id} render={upcomingRow} />}
      </View>

      <View style={styles.section}>
        <SectionTitle title="지원 현황" aside={`심사 대기 ${applications.pending.length}건`} />
        {withdrawError ? (
          <Notice tone="warn" style={styles.notice}>
            {withdrawError}
          </Notice>
        ) : null}
        {totalApps === 0 ? (
          <Card>
            <YachiNote expression="sleepy" label="졸린 야치" title="아직 지원한 자리가 없어요" body="모집 중인 자리를 둘러보세요.">
              <Button small variant="secondary" block={false} title="자리 찾기" onPress={() => router.navigate('/(seller)/slots')} style={styles.center} />
            </YachiNote>
          </Card>
        ) : applications.pending.length === 0 ? (
          <EmptyNote>결과를 기다리는 지원서가 없어요.</EmptyNote>
        ) : (
          <FoldList items={applications.pending} keyOf={(a) => a.id} render={appRow} />
        )}
        {applications.past.length ? (
          <FoldList items={applications.past.slice(0, 30)} initial={0} keyOf={(a) => a.id} render={appRow} moreLabel={() => `지난 지원 ${applications.past.length}건 보기`} style={styles.past} />
        ) : null}
        {applications.past.length > 30 ? (
          <Text variant="caption" color="ink600" style={styles.pastNote}>
            지난 지원은 최근 30건만 보여 줘요.
          </Text>
        ) : null}
      </View>

      {receivedReviews.length ? (
        <View style={styles.section}>
          <SectionTitle title="거점에서 받은 리뷰" />
          <FoldList items={receivedReviews} keyOf={(r) => r.id} render={reviewRow} moreLabel={(n) => `${n}개 더 보기`} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  shrink: { flexShrink: 1 },
  center: { alignSelf: 'center', marginTop: 8 },
  pressed: { opacity: 0.7 },
  loading: { paddingVertical: 64, alignItems: 'center' },
  section: { marginTop: 28 },
  cards: { gap: 12 },
  notice: { marginBottom: 10 },
  profile: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  profileSub: { marginTop: 2 },
  profileButton: { marginTop: 14 },
  rating: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6 },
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
