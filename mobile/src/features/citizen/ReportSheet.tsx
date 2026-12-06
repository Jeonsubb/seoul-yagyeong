// 신고 시트. 로그인 없이도 보낼 수 있다(로그인했으면 신고자로 기록된다).
// 사유의 값은 한국어 그대로 보내고(저장·검증에 쓰는 값), 보이는 글자만 화면 언어로 옮긴다.
import { abuseReasonText } from '@shared/i18n/labels';
import { useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { api, isApiError } from '@/api/client';
import { Button, Chip, Notice, Text, TextField, YachiNote, Day } from '@/components';
import { useT } from '@/i18n';
import { colors, layout } from '@/theme';
import { errorText } from './ui';

/** 서버의 ABUSE_REASONS(src/lib/validation.ts)와 같은 값 */
const REASONS = ['허위·과장 정보', '불법·위험 행위', '부적절한 표현', '사기·금전 요구', '기타'] as const;

export function ReportSheet({ visible, onClose, targetType, targetId }: { visible: boolean; onClose: () => void; targetType: 'SLOT' | 'PLACE'; targetId: string }) {
  const t = useT();
  const insets = useSafeAreaInsets();
  const [reason, setReason] = useState<(typeof REASONS)[number] | null>(null);
  const [detail, setDetail] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [done, setDone] = useState(false);

  const close = () => {
    onClose();
    // 닫은 뒤 다시 열면 빈 폼으로 시작한다
    setReason(null);
    setDetail('');
    setError(null);
    setFieldErrors({});
    setDone(false);
  };

  const submit = async () => {
    if (!reason) {
      setFieldErrors({ reason: t('m.report.pickReason') });
      return;
    }
    setPending(true);
    setError(null);
    setFieldErrors({});
    try {
      await api.post('/reports', { targetType, targetId, reason, detail: detail.trim() || null });
      setDone(true);
    } catch (e) {
      if (isApiError(e) && e.fieldErrors) setFieldErrors(e.fieldErrors);
      setError(errorText(e, t));
    } finally {
      setPending(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={close}>
      <Day>
        <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.content, { paddingBottom: Math.max(insets.bottom, 16) + 16, paddingTop: Platform.OS === 'ios' ? 28 : insets.top + 16 }]}>
            <View style={styles.header}>
              <Text variant="title" accessibilityRole="header" style={styles.title}>
                {t('report.formAria')}
              </Text>
              <Button small block={false} variant="secondary" title={t('m.common.close')} onPress={close} />
            </View>

            {done ? (
              <YachiNote expression="celebrate" title={t('m.report.done.title')} body={t('m.report.done.body')} label={t('pamini.celebrating')} />
            ) : (
              <>
                <Text variant="label" weight="semibold" color="ink700" style={styles.label}>
                  {t('report.reason')}
                  {t('common.required')}
                </Text>
                <View style={styles.chips} accessibilityRole="radiogroup" accessibilityLabel={t('report.reason')}>
                  {REASONS.map((r) => (
                    <Chip key={r} label={abuseReasonText(r, t)} selected={reason === r} onPress={() => setReason(r)} />
                  ))}
                </View>
                {fieldErrors.reason ? (
                  <Text variant="label" weight="semibold" color="danger" style={styles.fieldError} accessibilityLiveRegion="polite">
                    {fieldErrors.reason}
                  </Text>
                ) : null}

                <TextField
                  label={t('report.detail')}
                  hint={t('report.detailHint')}
                  error={fieldErrors.detail}
                  value={detail}
                  onChangeText={setDetail}
                  multiline
                  maxLength={500}
                  containerStyle={styles.detail}
                />

                {error && !fieldErrors.reason && !fieldErrors.detail ? <Notice tone="warn" style={styles.error}>{error}</Notice> : null}
                <Button variant="secondary" title={t('report.submit')} loading={pending} onPress={() => void submit()} style={styles.submit} />
              </>
            )}
          </ScrollView>
        </KeyboardAvoidingView>
      </Day>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.paper },
  content: { paddingHorizontal: layout.gutter },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 20 },
  title: { flex: 1 },
  label: { marginBottom: 8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  fieldError: { marginTop: 6 },
  detail: { marginTop: 20 },
  error: { marginTop: 16 },
  submit: { marginTop: 20 },
});
