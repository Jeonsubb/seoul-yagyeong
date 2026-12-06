// 슬롯 심사 화면의 부품: 지원자 카드(수락·거절), 현장 기록, 리뷰 쓰기, 정산, 상태 변경 버튼, 수익 배분 내역.
// 폼은 한 번에 하나만 펴고, 처리 결과와 오류는 그 폼 바로 아래에 적는다.
import { useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import { CONTENT_TYPE_LABEL } from '@shared/domain/content-types';
import { MERCHANT_REACTION_LABEL, type MerchantReactionKey } from '@shared/domain/outcome';
import { formatKstDate } from '@shared/time';
import { Button, Card, Chip, SampleBadge, Text, TextField } from '@/components';
import { decideApplication, saveOutcome, sendNoShow, sendSlotEvent, settleSlot, writeReview, type Candidate, type OutcomeRecord, type RevenueSplitRecord, type SlotEventKey } from './api';
import { announce, errorText, fieldErrorsOf, numberOrRaw, won } from './format';
import { CumulativeSummaryView } from './OutcomeViews';
import { Check, Disclosure, FieldGroup, ResultLine, Rows, StarPicker, Stars } from './ui';

type Msg = { ok: boolean; text: string } | null;

/** 요청을 보내고 결과 문장을 만든다. 성공·실패를 화면 낭독기에도 알린다. */
function useAction() {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<Msg>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const run = async (fn: () => Promise<unknown>, okText: string | null, failText: string) => {
    setBusy(true);
    setMsg(null);
    setFieldErrors({});
    try {
      await fn();
      if (okText) {
        setMsg({ ok: true, text: okText });
        announce(okText);
      }
      return true;
    } catch (e) {
      const text = errorText(e, failText);
      setFieldErrors(fieldErrorsOf(e));
      setMsg({ ok: false, text });
      announce(text);
      return false;
    } finally {
      setBusy(false);
    }
  };
  return { busy, msg, fieldErrors, run, clear: () => setMsg(null) };
}

// ── 지원자 ──

export type OpenForm = { id: string; kind: 'accept' | 'reject' } | null;

function Labeled({ label, children }: { label: string; children: string }) {
  return (
    <View>
      <Text variant="caption" weight="semibold" color="ink600">
        {label}
      </Text>
      <Text variant="body" color="ink800">
        {children}
      </Text>
    </View>
  );
}

export function CandidateCard({ candidate: a, canAccept, open, onOpen }: { candidate: Candidate; canAccept: boolean; open: OpenForm; onOpen: (next: OpenForm) => void }) {
  const [agree, setAgree] = useState(false);
  const [acceptNote, setAcceptNote] = useState('');
  const [rejectNote, setRejectNote] = useState('');
  const action = useAction();
  const mine = open?.id === a.id ? open.kind : null;

  const toggle = (kind: 'accept' | 'reject') => (next: boolean) => {
    action.clear();
    onOpen(next ? { id: a.id, kind } : null);
  };

  return (
    <Card style={styles.candidate}>
      <View>
        <View style={styles.tags}>
          <Text variant="lead" weight="bold" style={styles.shrink}>
            {a.operatorName}
          </Text>
          {a.isSample ? <SampleBadge /> : null}
        </View>
        {a.rating.avg != null ? (
          <Stars value={a.rating.avg} count={a.rating.count} />
        ) : (
          <Text variant="label" color="ink500">
            리뷰 없음
          </Text>
        )}
      </View>
      {a.verified.business || a.verified.food ? (
        <View style={styles.tags}>
          {a.verified.business ? <Chip label="사업자 확인됨" tone="success" /> : null}
          {a.verified.food ? <Chip label="영업신고 확인됨" tone="success" /> : null}
        </View>
      ) : null}
      {a.history ? <CumulativeSummaryView summary={a.history} /> : null}
      <ReliabilityLine reliability={a.reliability} />

      <Labeled label="콘텐츠">{`${CONTENT_TYPE_LABEL[a.contentType] ?? a.contentType} · ${a.title}`}</Labeled>
      <Labeled label="소개">{a.intro}</Labeled>
      <Labeled label="운영 계획">{a.plan}</Labeled>
      {a.operatorBio ? <Labeled label="셀러 소개">{a.operatorBio}</Labeled> : null}

      <Text variant="caption" color="ink600">
        {formatKstDate(new Date(a.createdAt))} 지원 · 운영 규칙 사전 동의함
      </Text>
      {a.portfolioUrl ? (
        <Button small block={false} variant="ghost" title="포트폴리오 열기" accessibilityRole="link" onPress={() => void Linking.openURL(a.portfolioUrl!).catch(() => announce('주소를 열지 못했어요.'))} />
      ) : null}

      <View>
        {canAccept ? (
          <Disclosure title="이 팀으로 확정하기" tone="accent" open={mine === 'accept'} onToggle={toggle('accept')}>
            <Check label="운영 규칙을 함께 지키기로 확인했어요. (양쪽 동의가 기록돼요)" checked={agree} onChange={setAgree} error={action.fieldErrors.agreeRules} />
            <TextField label="셀러에게 남길 메모 (선택)" value={acceptNote} onChangeText={setAcceptNote} maxLength={300} placeholder="예: 18시 30분부터 설치할 수 있어요." error={action.fieldErrors.note} />
            <Button
              title="수락하고 확정"
              loading={action.busy}
              accessibilityLabel={`${a.operatorName} 수락하고 확정`}
              onPress={() => void action.run(() => decideApplication(a.id, 'accept', { agreeRules: agree, note: acceptNote }), null, '확정하지 못했어요.')}
            />
            {action.msg ? <ResultLine ok={action.msg.ok} text={action.msg.text} /> : null}
          </Disclosure>
        ) : null}
        <Disclosure title="거절하기" open={mine === 'reject'} onToggle={toggle('reject')}>
          <TextField label="거절 사유 (선택)" value={rejectNote} onChangeText={setRejectNote} maxLength={300} hint="셀러에게 전달돼요." error={action.fieldErrors.note} />
          <Button
            variant="danger"
            title="거절"
            loading={action.busy}
            accessibilityLabel={`${a.operatorName} 거절`}
            onPress={() => void action.run(() => decideApplication(a.id, 'reject', { note: rejectNote }), null, '거절하지 못했어요.')}
          />
          {action.msg ? <ResultLine ok={action.msg.ok} text={action.msg.text} /> : null}
        </Disclosure>
      </View>
    </Card>
  );
}

// ── 현장 기록 ──

const REACTIONS: { value: MerchantReactionKey | null; label: string }[] = [
  ...(Object.keys(MERCHANT_REACTION_LABEL) as MerchantReactionKey[]).map((k) => ({ value: k, label: MERCHANT_REACTION_LABEL[k] })),
  { value: null, label: '모름' },
];

/** 호스트가 운영이 끝난 뒤 적는다. 세 값 모두 비울 수 있고, 다시 저장하면 덮어쓴다. */
export function OutcomeForm({ slotId, defaults, primary }: { slotId: string; defaults: OutcomeRecord | null; primary: boolean }) {
  const [headcount, setHeadcount] = useState(defaults?.headcount != null ? String(defaults.headcount) : '');
  const [reaction, setReaction] = useState<MerchantReactionKey | null>(defaults?.merchantReaction ?? null);
  const [complaints, setComplaints] = useState(defaults?.complaintCount != null ? String(defaults.complaintCount) : '');
  const action = useAction();

  const save = () =>
    action.run(
      () =>
        saveOutcome(slotId, {
          // 숫자가 아닌 글자는 그대로 보내서 서버의 안내 문구를 받는다
          headcount: numberOrRaw(headcount) as number | null,
          merchantReaction: reaction,
          complaintCount: numberOrRaw(complaints) as number | null,
        }),
      '현장 기록을 저장했어요.',
      '현장 기록을 저장하지 못했어요.',
    );

  return (
    <View style={styles.form}>
      <TextField label="현장 인원" value={headcount} onChangeText={setHeadcount} keyboardType="number-pad" hint="가장 붐빌 때 대략" error={action.fieldErrors.headcount} />
      <FieldGroup label="주변 상인 반응" error={action.fieldErrors.merchantReaction}>
        <View accessibilityRole="radiogroup" style={styles.chips}>
          {REACTIONS.map((r) => (
            <Chip key={r.label} label={r.label} selected={reaction === r.value} onPress={() => setReaction(r.value)} />
          ))}
        </View>
      </FieldGroup>
      <TextField label="민원 건수" value={complaints} onChangeText={setComplaints} keyboardType="number-pad" hint="모르면 비워 두세요" error={action.fieldErrors.complaintCount} />
      <Button variant={primary ? 'primary' : 'secondary'} title="현장 기록 저장" loading={action.busy} onPress={() => void save()} />
      {action.msg ? <ResultLine ok={action.msg.ok} text={action.msg.text} /> : null}
    </View>
  );
}

// ── 리뷰 ──

export function ReviewForm({ slotId, targetName }: { slotId: string; targetName: string }) {
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const action = useAction();
  return (
    <View style={styles.form}>
      <FieldGroup label={`${targetName}은(는) 어땠나요?`} error={action.fieldErrors.rating}>
        <StarPicker value={rating} onChange={setRating} />
      </FieldGroup>
      <TextField label="리뷰" value={comment} onChangeText={setComment} multiline maxLength={500} hint="5~500자" error={action.fieldErrors.comment} style={styles.comment} />
      <Button variant="secondary" title="리뷰 남기기" loading={action.busy} onPress={() => void action.run(() => writeReview(slotId, rating, comment.trim()), null, '리뷰를 남기지 못했어요.')} />
      {action.msg ? <ResultLine ok={action.msg.ok} text={action.msg.text} /> : null}
    </View>
  );
}

// ── 정산 ──

export function SettleForm({ slotId, free }: { slotId: string; free: boolean }) {
  const [memo, setMemo] = useState('');
  const action = useAction();
  return (
    <View style={styles.form}>
      <TextField label="정산 메모 (선택)" value={memo} onChangeText={setMemo} maxLength={200} hint={free ? '무료 슬롯이라 완료 기록만 남겨요.' : '입금일·방법 등'} error={action.fieldErrors.memo} />
      <Button title="정산완료로 표시" loading={action.busy} onPress={() => void action.run(() => settleSlot(slotId, memo), null, '정산완료로 바꾸지 못했어요.')} />
      {action.msg ? <ResultLine ok={action.msg.ok} text={action.msg.text} /> : null}
    </View>
  );
}

/** 수익 배분 내역: 신고 매출과 거점·플랫폼·셀러 몫. 정산 기록에 남은 값(신고 시점의 비율)을 그대로 보여 준다. */
export function RevenueSplitView({ split }: { split: RevenueSplitRecord }) {
  return (
    <Rows
      rows={[
        { label: '신고 매출', value: won(split.salesAmount) },
        { label: `거점 몫 (${split.placeSharePct}%)`, value: won(split.placeShareAmount), strong: true },
        { label: `플랫폼 수수료 (${split.platformFeePct}%)`, value: won(split.platformFeeAmount) },
        { label: '셀러 몫', value: won(split.operatorNet) },
      ]}
    />
  );
}

// ── 출석 ──

/** 지난 운영의 출석 기록 한 줄: "지난 운영 13회 · 노쇼 없음". 운영 이력이 없으면 그리지 않는다 */
export function ReliabilityLine({ reliability: r }: { reliability: { runs: number; noShows: number } }) {
  if (r.runs === 0) return null;
  return (
    <Text variant="label" weight="semibold" color={r.noShows ? 'danger' : 'mint600'} tabular>
      지난 운영 {r.runs}회 · {r.noShows ? `노쇼 ${r.noShows}회` : '노쇼 없음'}
    </Text>
  );
}

/** 노쇼 기록과 취소. 시작하고 30분이 지났는데 도착 확인이 없을 때만 기록할 수 있다(서버가 한 번 더 확인한다) */
export function NoShowControl({ slotId, marked, canMark }: { slotId: string; marked: boolean; canMark: boolean }) {
  const action = useAction();
  if (!marked && !canMark) return null;
  return (
    <View style={styles.form}>
      {marked ? (
        <Button small variant="secondary" title="노쇼 기록 지우기" loading={action.busy} onPress={() => void action.run(() => sendNoShow(slotId, false), null, '기록을 지우지 못했어요.')} />
      ) : (
        <Button small variant="danger" title="오지 않았어요 (노쇼 기록)" loading={action.busy} onPress={() => void action.run(() => sendNoShow(slotId, true), null, '노쇼로 기록하지 못했어요.')} />
      )}
      {action.msg ? <ResultLine ok={action.msg.ok} text={action.msg.text} /> : null}
    </View>
  );
}

// ── 상태 변경 ──

export function SlotEventButton({ slotId, event, title, variant = 'secondary' }: { slotId: string; event: Exclude<SlotEventKey, 'CANCEL'>; title: string; variant?: 'primary' | 'secondary' }) {
  const action = useAction();
  return (
    <View style={styles.form}>
      <Button variant={variant} title={title} loading={action.busy} onPress={() => void action.run(() => sendSlotEvent(slotId, event), null, '상태를 바꾸지 못했어요.')} />
      {action.msg ? <ResultLine ok={action.msg.ok} text={action.msg.text} /> : null}
    </View>
  );
}

/** 취소는 사유를 적는 칸을 편 뒤에 한 번 더 눌러야 한다. 사유는 지원자에게 알림으로 간다. */
export function CancelSlot({ slotId }: { slotId: string }) {
  const [reason, setReason] = useState('');
  const action = useAction();
  return (
    <Disclosure title="이 슬롯 취소하기" tone="danger">
      <TextField label="취소 사유 (선택)" value={reason} onChangeText={setReason} maxLength={200} hint="지원자에게 전달돼요." error={action.fieldErrors.reason} />
      <Button variant="danger" title="슬롯 취소" loading={action.busy} onPress={() => void action.run(() => sendSlotEvent(slotId, 'CANCEL', reason), null, '취소하지 못했어요.')} />
      {action.msg ? <ResultLine ok={action.msg.ok} text={action.msg.text} /> : null}
    </Disclosure>
  );
}

const styles = StyleSheet.create({
  shrink: { flexShrink: 1 },
  tags: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 },
  candidate: { gap: 12 },
  form: { gap: 12 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  comment: { minHeight: 96 },
});
