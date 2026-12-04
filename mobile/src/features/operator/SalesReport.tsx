// 매출 신고(수익 배분 슬롯)와 배분 내역. POST /operator/slots/{id}/sales
// 금액은 계산하지 않고 정산 기록에 남은 값(신고 시점의 비율로 서버가 계산한 값)을 그대로 보여 준다.
import { useState } from 'react';
import { AccessibilityInfo, StyleSheet, View } from 'react-native';
import { Button, Card, Notice, SampleBadge, Text, TextField } from '@/components';
import { radius, tint } from '@/theme';
import { reportSales, type ApplicationItem, type RevenueSplit } from './api';
import { count, errorText, fieldErrorsOf, shareText, whenLine, won } from './ui';

/** 신고 매출과 거점·플랫폼·셀러 몫. 셀러가 보는 화면이라 셀러 몫을 굵게 적는다 */
export function SplitView({ split }: { split: RevenueSplit }) {
  const rows: [string, number, boolean][] = [
    ['신고 매출', split.salesAmount, false],
    [`거점 몫 (${split.placeSharePct}%)`, split.placeShareAmount, false],
    [`플랫폼 수수료 (${split.platformFeePct}%)`, split.platformFeeAmount, false],
    ['셀러 몫', split.operatorNet, true],
  ];
  return (
    <View style={styles.split}>
      {rows.map(([label, amount, strong]) => (
        <View key={label} style={styles.splitRow} accessible accessibilityLabel={`${label} ${won(amount)}`}>
          <Text weight={strong ? 'bold' : 'regular'} color={strong ? 'ink900' : 'ink700'} style={styles.splitLabel}>
            {label}
          </Text>
          <Text weight={strong ? 'bold' : 'regular'} tabular>
            {won(amount)}
          </Text>
        </View>
      ))}
    </View>
  );
}

export function SalesReportCard({
  item,
  open,
  primary,
  onOpen,
  onReported,
}: {
  item: ApplicationItem;
  /** 입력 폼을 펼친다. 폼은 한 번에 하나만 보인다 */
  open: boolean;
  /** 이 화면의 주요(노란) 버튼으로 그릴지 */
  primary: boolean;
  onOpen: () => void;
  onReported: () => Promise<unknown> | void;
}) {
  const split = item.settlement?.revenueSplit ?? null;
  const [digits, setDigits] = useState(split ? String(split.salesAmount) : '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const submit = async () => {
    if (busy) return;
    if (digits === '') {
      setError('매출을 적어 주세요. 없었으면 0');
      return;
    }
    setBusy(true);
    setError(null);
    setFailure(null);
    setSaved(false);
    try {
      await reportSales(item.slotId, Number(digits));
      await onReported();
      setSaved(true);
      AccessibilityInfo.announceForAccessibility('매출을 신고했어요.');
    } catch (e) {
      const fe = fieldErrorsOf(e).salesAmount;
      if (fe) setError(fe);
      else setFailure(errorText(e, '매출을 신고하지 못했어요.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card>
      <View style={styles.head}>
        <Text variant="lead" weight="semibold" style={styles.title}>
          {item.place.name} · {item.title}
        </Text>
        {item.slot.sample ? <SampleBadge label="예시" /> : null}
      </View>
      <Text variant="label" color="ink600" tabular>
        {whenLine(item.slot)} · {shareText(item.slot)}
      </Text>
      {split ? <SplitView split={split} /> : null}
      {open ? (
        <View style={styles.form}>
          <TextField
            label="이번 운영의 매출(원)"
            hint="없었으면 0"
            value={digits === '' ? '' : count(Number(digits))}
            onChangeText={(t) => {
              setDigits(t.replace(/[^0-9]/g, '').replace(/^0+(?=\d)/, '').slice(0, 10));
              setError(null);
            }}
            error={error}
            keyboardType="number-pad"
            inputMode="numeric"
            returnKeyType="done"
          />
          {failure ? <Notice tone="warn">{failure}</Notice> : null}
          {saved ? <Notice>매출을 신고했어요. 정산 전까지는 다시 신고할 수 있어요.</Notice> : null}
          <Button variant={primary ? 'primary' : 'secondary'} title={split ? '매출 다시 신고' : '매출 신고'} loading={busy} onPress={submit} />
        </View>
      ) : (
        <Button small variant="secondary" title={split ? '매출 다시 신고' : '매출 신고'} onPress={onOpen} style={styles.openButton} />
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, marginBottom: 2 },
  title: { flexShrink: 1 },
  split: { backgroundColor: tint(0.06), borderRadius: radius.lg, paddingHorizontal: 16, paddingVertical: 12, gap: 6, marginTop: 14 },
  splitRow: { flexDirection: 'row', alignItems: 'baseline', gap: 16 },
  splitLabel: { flex: 1 },
  form: { gap: 12, marginTop: 16 },
  openButton: { marginTop: 14 },
});
