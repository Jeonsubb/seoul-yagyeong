// 슬롯 심사 화면. 상태에 따라 보이는 것이 달라진다:
//   모집중·심사중 → 지원자 비교와 수락·거절 / 확정 → 확정된 셀러와 방문 확인 QR / 운영완료·정산완료 → 이 밤의 성과, 현장 기록, 리뷰, 정산
// 할 수 있는 일은 서버가 준 값(availableEvents, canAccept, canRecordOutcome, canSettle, reviews.canWrite)을 따른다.
import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { RefreshControl, StyleSheet, View } from 'react-native';
import { CONTENT_TYPE_LABEL } from '@shared/domain/content-types';
import { feeLabel, shareDetail } from '@shared/domain/fees';
import { RAIN_PLAN_LABEL } from '@shared/domain/run-safety';
import { formatKstDateTime, formatKstRange } from '@shared/time';
import { Button, Card, Chip, Divider, Notice, SampleBadge, Screen, Text } from '@/components';
import { slotQuery, type Candidate, type ManageSlotData, type ReviewRecord } from '@/features/manage/api';
import { RunSummaryView } from '@/features/manage/OutcomeViews';
import { QrCard } from '@/features/manage/QrCard';
import { CancelSlot, CandidateCard, NoShowControl, OutcomeForm, ReviewForm, RevenueSplitView, SettleForm, SlotEventButton, type OpenForm } from '@/features/manage/SlotParts';
import { Disclosure, ErrorBlock, LoadingBlock, ManageGate, SectionTitle, Stars, StatusBadge, StatusStepper, Well } from '@/features/manage/ui';
import { ATTENDANCE_TEXT } from '@/features/safety/Attendance';
import { WeatherAlertBanner } from '@/features/safety/WeatherAlert';
import { colors } from '@/theme';

const APP_LABEL: Record<Candidate['status'], string> = { SUBMITTED: '접수', ACCEPTED: '수락', REJECTED: '거절', WITHDRAWN: '지원 취소' };

export default function ManageSlotScreen() {
  return (
    <ManageGate title="슬롯">
      <SlotLoader />
    </ManageGate>
  );
}

function SlotLoader() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, error, isPending, refetch, isRefetching } = useQuery(slotQuery(id));
  if (isPending || error || !data) {
    return (
      <Screen title="슬롯" backLabel="거점">
        {isPending ? <LoadingBlock /> : <ErrorBlock error={error} onRetry={() => void refetch()} />}
      </Screen>
    );
  }
  return <SlotReview data={data} refreshing={isRefetching} onRefresh={() => void refetch()} />;
}

function SlotReview({ data, refreshing, onRefresh }: { data: ManageSlotData; refreshing: boolean; onRefresh: () => void }) {
  const router = useRouter();
  const { slot, place, accepted, candidates, others, checkin, runSummary, reviews, settlement } = data;
  const [open, setOpen] = useState<OpenForm>(null);
  const [allOthers, setAllOthers] = useState(false);

  const when = formatKstRange(new Date(slot.startAt), new Date(slot.endAt));
  const ran = slot.status === 'COMPLETED' || slot.status === 'SETTLED';
  const comparing = slot.status === 'RECRUITING' || slot.status === 'REVIEWING';
  const can = (e: (typeof data.availableEvents)[number]) => data.availableEvents.includes(e);
  const split = settlement?.revenueSplit ?? null;
  const shownOthers = allOthers ? others : others.slice(0, 3);

  return (
    <Screen
      title={slot.title}
      subtitle={`${place.name} · ${when}`}
      backLabel={place.name}
      scrollProps={{ refreshControl: <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.night700} /> }}
    >
      <View style={styles.tags}>
        <StatusBadge status={slot.status} />
        <Chip label={feeLabel(slot.feeType, slot.amount, slot.sharePct)} />
        {slot.sample ? <SampleBadge /> : null}
      </View>

      {slot.status !== 'CANCELLED' ? (
        <View style={styles.block}>
          <StatusStepper status={slot.status} />
        </View>
      ) : (
        <Notice tone="warn" style={styles.block}>
          {`취소된 슬롯이에요.${slot.cancelReason ? ` 사유: ${slot.cancelReason}` : ''}`}
        </Notice>
      )}

      {data.overlapCount > 0 ? (
        <Notice style={styles.block}>
          <Text variant="body" color="ink800">
            같은 시간대에 이 거점의 다른 슬롯이{' '}
            <Text variant="body" weight="bold">
              {data.overlapCount}개
            </Text>{' '}
            {ran ? '있었어요.' : '있어요.'}
          </Text>
        </Notice>
      ) : null}

      {data.weatherAlert ? <WeatherAlertBanner alert={data.weatherAlert} rainPlan={slot.rainPlan} style={styles.block} /> : null}

      <Card style={styles.block}>
        <View style={styles.conditions}>
          <Condition label="면적·설비" value={`${slot.areaSqm}m² · 전기 ${slot.hasPower ? '가능' : '없음'} · 수도 ${slot.hasWater ? '가능' : '없음'}`} />
          <Condition label="모집 마감" value={formatKstDateTime(new Date(slot.applyDeadline))} />
          <Condition label="허용 콘텐츠" value={slot.allowedTypes.map((t) => CONTENT_TYPE_LABEL[t] ?? t).join(' · ')} />
          {slot.rainPlan ? <Condition label="비·눈이 올 때" value={RAIN_PLAN_LABEL[slot.rainPlan]} /> : null}
        </View>
        {slot.note ? (
          <>
            <View style={styles.divider}>
              <Divider />
            </View>
            <Text variant="body" color="ink800">
              {slot.note}
            </Text>
          </>
        ) : null}
      </Card>

      {slot.status === 'RECRUITING' && can('CLOSE_RECRUITING') ? (
        <Card style={styles.block}>
          <Text variant="body" color="ink800" style={styles.cardLead}>
            지원자{' '}
            <Text variant="body" weight="bold">
              {candidates.length}명
            </Text>
            . 마감일이 지나면 자동으로 심사가 시작돼요.
          </Text>
          <SlotEventButton slotId={slot.id} event="CLOSE_RECRUITING" title="모집 마감하고 심사 시작" variant="primary" />
        </Card>
      ) : null}

      {accepted ? (
        <>
          <SectionTitle title="확정된 셀러" />
          <Card>
            <View style={styles.tags}>
              <Text variant="lead" weight="bold" style={styles.shrink}>
                {accepted.operatorName}
              </Text>
              {accepted.isSample ? <SampleBadge /> : null}
            </View>
            <Text variant="body" color="ink700" style={styles.sub}>
              {CONTENT_TYPE_LABEL[accepted.contentType] ?? accepted.contentType} · {accepted.title}
            </Text>
            <Text variant="body" color="ink800" style={styles.plan}>
              {accepted.plan}
            </Text>
            {/* 출석: 참석 확인, 도착 확인(안전 점검), 노쇼 기록 */}
            {data.attendance && ATTENDANCE_TEXT[data.attendance.state] ? (
              <>
                <View style={styles.divider}>
                  <Divider />
                </View>
                <Text variant="body" weight="semibold">
                  출석
                </Text>
                <Text variant="label" weight="semibold" color={data.attendance.state === 'NO_SHOW' || data.attendance.state === 'MISSED' ? 'danger' : data.attendance.state === 'ARRIVED' || data.attendance.state === 'RECONFIRMED' ? 'mint600' : 'ink700'} tabular style={styles.sub}>
                  {ATTENDANCE_TEXT[data.attendance.state]}
                  {attendanceDetail(data.attendance.state, accepted)}
                </Text>
                <View style={styles.noShow}>
                  <NoShowControl slotId={slot.id} marked={!!accepted.noShowAt} canMark={data.attendance.canMarkNoShow} />
                </View>
              </>
            ) : null}
            {data.agreements.length ? (
              <>
                <View style={styles.divider}>
                  <Divider />
                </View>
                <Text variant="body" weight="semibold">
                  운영 규칙 동의 기록
                </Text>
                {data.agreements.map((ag) => (
                  <Text key={`${ag.role}-${ag.userName}`} variant="label" color="ink700" tabular style={styles.sub}>
                    {ag.userName} ({ag.role === 'OPERATOR' ? '셀러' : '호스트'}) · {formatKstDateTime(new Date(ag.agreedAt))}
                  </Text>
                ))}
                {data.agreementText ? (
                  <Disclosure title="동의한 규칙 원문 보기">
                    <Well>
                      <Text variant="label" color="ink800">
                        {data.agreementText}
                      </Text>
                    </Well>
                  </Disclosure>
                ) : null}
              </>
            ) : null}
          </Card>
          {slot.status === 'CONFIRMED' ? (
            <Button small variant="ghost" title="시민 화면에서 보기" accessibilityRole="link" onPress={() => router.push(`/events/${slot.id}` as Href)} style={styles.linkButton} />
          ) : null}
        </>
      ) : null}

      {checkin ? (
        <>
          <SectionTitle title="방문 확인 QR" />
          <QrCard url={checkin.url} count={checkin.count} title={accepted?.title ?? slot.title} when={`${place.name} · ${when}`} />
          {data.coupons.issued > 0 ? (
            <Text variant="label" weight="semibold" color="ink700" tabular style={styles.sub}>
              골목 상점 쿠폰 발급 {data.coupons.issued}장 · 사용 {data.coupons.redeemed}장
            </Text>
          ) : null}
        </>
      ) : null}

      {ran && runSummary ? (
        <>
          <SectionTitle title="이 밤의 성과" accessory={slot.sample ? <SampleBadge /> : undefined} />
          <RunSummaryView summary={runSummary} />
        </>
      ) : null}
      {data.canRecordOutcome ? (
        <Card style={styles.block}>
          <Text variant="lead" weight="bold" accessibilityRole="header" style={styles.cardTitle}>
            현장 기록
          </Text>
          {/* 정산 버튼이 있는 화면에서는 노란 버튼을 정산에 양보한다 */}
          <OutcomeForm slotId={slot.id} defaults={data.outcome} primary={!data.canSettle} />
        </Card>
      ) : null}

      {comparing ? (
        <>
          <SectionTitle title="지원자 비교" count={`${candidates.length}명`} note={candidates.length ? (data.canAccept ? '한 팀을 수락하면 확정돼요.' : '모집을 마감하면 확정할 수 있어요.') : undefined} />
          {candidates.length === 0 ? (
            <Well>
              <Text variant="body" color="ink600">
                아직 접수된 지원서가 없어요.
              </Text>
            </Well>
          ) : (
            <View style={styles.list}>
              {candidates.map((a) => (
                <CandidateCard key={a.id} candidate={a} canAccept={data.canAccept} open={open} onOpen={setOpen} />
              ))}
            </View>
          )}
        </>
      ) : null}

      {ran ? (
        <>
          <SectionTitle title="운영 후 마무리" />
          <View style={styles.list}>
            {reviews.theirs ? <ReviewCard title="셀러가 남긴 리뷰" review={reviews.theirs} /> : null}
            {reviews.mine ? (
              <ReviewCard title="내가 남긴 리뷰" review={reviews.mine} />
            ) : reviews.canWrite && accepted ? (
              <Card>
                <ReviewForm slotId={slot.id} targetName={accepted.operatorName} />
              </Card>
            ) : null}

            {slot.feeType === 'REVENUE_SHARE' ? (
              <Card style={styles.gap}>
                <View>
                  <Text variant="lead" weight="bold" accessibilityRole="header">
                    수익 배분
                  </Text>
                  <Text variant="label" color="ink600">
                    {shareDetail(slot.sharePct ?? 0, slot.platformFeePct ?? undefined)}
                  </Text>
                </View>
                {split ? (
                  <RevenueSplitView split={split} />
                ) : (
                  <Well>
                    <Text variant="body" color="ink600">
                      셀러의 매출 신고를 기다리고 있어요.
                    </Text>
                  </Well>
                )}
                {data.canSettle ? <SettleForm slotId={slot.id} free={false} /> : null}
              </Card>
            ) : data.canSettle ? (
              <Card style={styles.gap}>
                <Text variant="body" color="ink800">
                  {slot.feeType === 'FREE' ? '무료 슬롯이에요.' : `${feeLabel(slot.feeType, slot.amount)} 정산이 끝나면 완료로 표시해요.`}
                </Text>
                <SettleForm slotId={slot.id} free={slot.feeType === 'FREE'} />
              </Card>
            ) : null}

            {slot.status === 'SETTLED' ? (
              <Notice>{`정산완료${settlement?.settledAt ? ` · ${formatKstDateTime(new Date(settlement.settledAt))}` : ''}${settlement?.memo ? ` · ${settlement.memo}` : ''}`}</Notice>
            ) : null}
          </View>
        </>
      ) : null}

      {others.length ? (
        <>
          <SectionTitle title="그 밖의 지원서" count={others.length} />
          <Card flush>
            {shownOthers.map((a, i) => (
              <View key={a.id}>
                {i > 0 ? <Divider inset={20} /> : null}
                <View style={styles.otherRow}>
                  <Text variant="body" color="ink800" style={styles.otherText}>
                    {a.operatorName} · {a.title}
                  </Text>
                  <Chip label={APP_LABEL[a.status] ?? a.status} />
                </View>
              </View>
            ))}
          </Card>
          {others.length > 3 && !allOthers ? <Button small variant="ghost" title={`${others.length - 3}개 더 보기`} onPress={() => setAllOthers(true)} /> : null}
        </>
      ) : null}

      {can('REOPEN') || can('COMPLETE') || can('CANCEL') ? (
        <View style={styles.actions}>
          {can('REOPEN') ? <SlotEventButton slotId={slot.id} event="REOPEN" title="다시 모집하기" /> : null}
          {can('COMPLETE') ? <SlotEventButton slotId={slot.id} event="COMPLETE" title="운영완료로 표시" variant="primary" /> : null}
          {can('CANCEL') ? <CancelSlot slotId={slot.id} /> : null}
        </View>
      ) : null}

      <View style={styles.rules}>
        <Disclosure title="이 자리의 운영 규칙 보기">
          <Well>
            <Text variant="label" color="ink800">
              {place.rulesText}
            </Text>
          </Well>
        </Disclosure>
      </View>
    </Screen>
  );
}

/** 출석 상태 옆에 적는 시각: 노쇼는 기록한 시각, 도착은 도착한 시각(안전 점검 포함), 그 밖에는 참석 확인 여부 */
function attendanceDetail(state: NonNullable<ManageSlotData['attendance']>['state'], a: Candidate): string {
  const at = (iso: string) => formatKstDateTime(new Date(iso));
  if (state === 'NO_SHOW') return a.noShowAt ? ` · ${at(a.noShowAt)}` : '';
  if (state === 'ARRIVED') return a.arrivedAt ? ` · ${at(a.arrivedAt)} · 안전 점검 완료` : '';
  if (state === 'RECONFIRMED') return a.reconfirmedAt ? ` · ${at(a.reconfirmedAt)}` : '';
  if (state === 'ARRIVE_DUE' || state === 'MISSED') return a.reconfirmedAt ? ' · 참석 확인함' : ' · 참석 확인 없음';
  return '';
}

function Condition({ label, value }: { label: string; value: string }) {
  return (
    <View accessible accessibilityLabel={`${label} ${value}`}>
      <Text variant="label" color="ink600">
        {label}
      </Text>
      <Text variant="body" weight="semibold" tabular>
        {value}
      </Text>
    </View>
  );
}

function ReviewCard({ title, review }: { title: string; review: ReviewRecord }) {
  return (
    <Card>
      <Text variant="body" weight="semibold">
        {title}
      </Text>
      <View style={[styles.tags, styles.sub]}>
        <Stars value={review.rating} />
        {review.isSample ? <SampleBadge /> : null}
      </View>
      <Text variant="body" color="ink800" style={styles.sub}>
        {review.comment}
      </Text>
    </Card>
  );
}

const styles = StyleSheet.create({
  shrink: { flexShrink: 1 },
  tags: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 },
  block: { marginTop: 16 },
  conditions: { gap: 12 },
  divider: { marginVertical: 16 },
  cardLead: { marginBottom: 14 },
  cardTitle: { marginBottom: 14 },
  sub: { marginTop: 4 },
  noShow: { marginTop: 10 },
  plan: { marginTop: 10 },
  linkButton: { marginTop: 4 },
  list: { gap: 12 },
  gap: { gap: 14 },
  otherRow: { minHeight: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, paddingHorizontal: 20, paddingVertical: 12 },
  otherText: { flex: 1 },
  actions: { marginTop: 32, gap: 8 },
  rules: { marginTop: 16 },
});
