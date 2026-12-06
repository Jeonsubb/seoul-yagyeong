// 방문 확인(/c/{코드}). 현장 QR을 찍으면 열린다. 앱 링크 seoulyagyeong://c/{코드}의 도착 화면이기도 하다.
// 화면을 여는 것만으로는 아무것도 보내지 않는다. "다녀왔어요"를 누르면 기기 토큰과 고른 답만 보내고, 성공하면 이 기기에 도장을 찍는다.
// 어느 역할이든 열 수 있다. 시민은 마친 뒤 도장판 탭으로 가고, 로그인한 역할(도장판 탭이 없다)은 이 화면에 남아 "확인했어요"를 본다.
import { NEXT_ACTION_LABEL, VISIT_REASON_LABEL, type NextActionKey, type VisitReasonKey } from '@shared/domain/outcome';
import { formatKstRange } from '@shared/time';
import * as Haptics from 'expo-haptics';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { isApiError } from '@/api/client';
import { useAppRole } from '@/auth/roles';
import { Button, Card, Chip, Icon, Notice, SampleBadge, Screen, Text, YachiNote } from '@/components';
import { useCheckinTarget } from '@/features/citizen/api';
import { submitCheckin } from '@/features/citizen/checkin';
import { ErrorNote, errorText, Loading } from '@/features/citizen/ui';
import { useLocale, useT } from '@/i18n';
import { useCheckin } from '@/stores';

// 선택지의 값과 순서는 도메인 규칙(outcome.ts)에서 가져오고, 보이는 글자만 화면 언어의 문구로 쓴다
const VISIT_REASONS = Object.keys(VISIT_REASON_LABEL) as VisitReasonKey[];
const NEXT_ACTIONS = Object.keys(NEXT_ACTION_LABEL) as NextActionKey[];

export default function CheckinScreen() {
  const { code } = useLocalSearchParams<{ code: string }>();
  const t = useT();
  const locale = useLocale();
  const router = useRouter();
  const citizen = useAppRole() === 'citizen';
  const { data: target, error, isPending, refetch } = useCheckinTarget(code);
  const done = useCheckin(code)?.done === true;
  const [reason, setReason] = useState<VisitReasonKey | null>(null);
  const [nextAction, setNextAction] = useState<NextActionKey | null>(null);
  const [pending, setPending] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const submit = async () => {
    if (!target || pending) return;
    setPending(true);
    setSubmitError(null);
    try {
      await submitCheckin(code, target, { reason, nextAction });
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
      // 도장판 탭에서 방금 다녀온 곳을 기준으로 다음 갈 곳을 보여 준다. 탭 위에 쌓인 화면을 걷고 그 탭을 연다
      if (citizen) router.dismissTo({ pathname: '/(citizen)/stamps', params: { from: target.slotId, checked: '1', ...(target.shops.length ? { coupon: code } : {}) } });
    } catch (e) {
      setSubmitError(errorText(e, t));
      // 받는 시간이 지났을 수 있으니 상태를 다시 받는다
      if (isApiError(e) && e.status === 409) void refetch();
    } finally {
      setPending(false);
    }
  };

  if (!target) {
    const notFound = isApiError(error) && error.isNotFound;
    return (
      <Screen title={t('checkin.title')} backLabel={t('nav.tonight')}>
        {isPending ? (
          <Loading />
        ) : notFound ? (
          <Card>
            <YachiNote expression="surprised" title={t('checkin.error.notFound')} label={t('pamini.surprised')} />
            <Button variant="secondary" title={t('m.scan.again')} onPress={() => router.replace('/scan')} />
          </Card>
        ) : (
          <Card>
            <ErrorNote error={error} onRetry={() => void refetch()} />
          </Card>
        )}
      </Screen>
    );
  }

  const stampsHref = { pathname: '/(citizen)/stamps', params: { from: target.slotId } } as const;

  const canSubmit = target.open && !done;

  return (
    <Screen backLabel={t('nav.tonight')} footer={canSubmit ? <Button title={t('checkin.submit')} loading={pending} onPress={() => void submit()} /> : undefined}>
      <View style={styles.chips}>
        <Chip label={t(`contentType.${target.typeKey}`)} />
        {target.sample ? <SampleBadge /> : null}
      </View>
      <Text variant="title" accessibilityRole="header">
        {target.title}
      </Text>
      <View style={styles.line}>
        <Icon name="pin" size={16} color="ink700" />
        <Text variant="body" color="ink800" style={styles.lineText}>
          {target.place.name} · {target.place.district}
        </Text>
      </View>
      <View style={styles.line}>
        <Icon name="clock" size={16} color="ink700" />
        <Text variant="body" color="ink800" tabular style={styles.lineText}>
          {formatKstRange(new Date(target.startAt), new Date(target.endAt), locale)}
        </Text>
      </View>

      <View style={styles.body}>
        {done ? (
          <Card>
            <Text variant="lead" weight="bold" align="center">
              {t('checkin.done.title')}
            </Text>
            <Text variant="label" color="ink600" align="center" style={styles.doneBody}>
              {t('checkin.done.body')}
            </Text>
            {/* 도장을 근처 참여 상점의 쿠폰으로 바꾼다(방문 확인 한 번에 한 장) */}
            {target.shops.length ? <Button title={t('m.coupon.get')} onPress={() => router.push(`/coupons/pick/${code}` as Href)} style={styles.doneButton} /> : null}
            {citizen ? <Button variant={target.shops.length ? 'secondary' : 'primary'} title={t('checkin.viewStamps')} onPress={() => router.dismissTo(stampsHref)} style={target.shops.length ? styles.doneSecond : styles.doneButton} /> : null}
            <Button
              variant="secondary"
              title={t('common.viewEvent')}
              onPress={() => router.push(`/events/${target.slotId}`)}
              style={citizen ? styles.doneSecond : styles.doneButton}
            />
          </Card>
        ) : !target.open ? (
          <>
            {/* 받지 않는 이유는 판정 코드로 사전에서 찾는다 */}
            <Notice>{target.closedCode ? t(`checkin.window.${target.closedCode}`) : t('checkin.window.CLOSED')}</Notice>
            <Button variant="secondary" title={t('common.viewEvent')} onPress={() => router.push(`/events/${target.slotId}`)} style={styles.closedButton} />
          </>
        ) : (
          <>
            <Text variant="body" weight="semibold" color="ink800" style={styles.question}>
              {t('checkin.q.reason')}
            </Text>
            <View style={styles.choices} accessibilityRole="radiogroup" accessibilityLabel={t('checkin.q.reason')}>
              {VISIT_REASONS.map((k) => (
                <Chip key={k} label={t(`visitReason.${k}`)} selected={reason === k} onPress={() => setReason(reason === k ? null : k)} />
              ))}
            </View>
            <Text variant="body" weight="semibold" color="ink800" style={[styles.question, styles.secondQuestion]}>
              {t('checkin.q.next')}
            </Text>
            <View style={styles.choices} accessibilityRole="radiogroup" accessibilityLabel={t('checkin.q.next')}>
              {NEXT_ACTIONS.map((k) => (
                <Chip key={k} label={t(`nextAction.${k}`)} selected={nextAction === k} onPress={() => setNextAction(nextAction === k ? null : k)} />
              ))}
            </View>
            <Text variant="label" color="ink600" style={styles.note}>
              {t('checkin.note')}
            </Text>
            {submitError ? (
              <Notice tone="warn" style={styles.error}>
                {submitError}
              </Notice>
            ) : null}
          </>
        )}
      </View>
      {target.sample ? (
        <Text variant="caption" color="ink600" style={styles.sampleNote}>
          {t('checkin.sampleNote')}
        </Text>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6, marginBottom: 8 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6 },
  lineText: { flex: 1 },
  body: { marginTop: 24 },
  doneBody: { marginTop: 4 },
  doneButton: { marginTop: 16 },
  doneSecond: { marginTop: 8 },
  closedButton: { marginTop: 16 },
  question: { marginBottom: 10 },
  secondQuestion: { marginTop: 24 },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  note: { marginTop: 20 },
  error: { marginTop: 12 },
  sampleNote: { marginTop: 16 },
});
