// 확정된 셀러의 출석: 참석 확인(시작 24시간 전부터)과 현장 도착 확인(시작 2시간 전부터, 안전 점검과 함께).
// 도착 확인은 점검 항목을 모두 확인해야 보낼 수 있고, 점검한 항목은 서버에 동의 기록으로 남는다.
import type { AttendanceState } from '@shared/domain/run-safety';
import { useState } from 'react';
import { AccessibilityInfo, Linking, Modal, Platform, Pressable, ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Day, Icon, Notice, Text } from '@/components';
import { postAttendance, type Attendance } from '@/features/operator/api';
import { CheckRow, errorText } from '@/features/operator/ui';
import { colors, tint } from '@/theme';

/** 출석 상태를 적는 짧은 글. 아직 할 일이 없으면 null */
export const ATTENDANCE_TEXT: Record<AttendanceState, string | null> = {
  NONE: null,
  RECONFIRM_DUE: '참석 확인 전',
  RECONFIRMED: '참석 확인 완료',
  ARRIVE_DUE: '도착 확인 전',
  ARRIVED: '도착 확인 완료',
  MISSED: '도착 확인 없음',
  NO_SHOW: '노쇼로 기록됨',
};

/** 전화번호가 적혀 있고 예시가 아니면 전화 걸 주소를 돌려준다 */
function telOf(contact: string): string | null {
  if (contact.includes('(예시)')) return null;
  const m = /0\d{1,2}[-\s]?\d{3,4}[-\s]?\d{4}/.exec(contact);
  return m ? `tel:${m[0].replace(/[-\s]/g, '')}` : null;
}

/** 현장 비상 연락처 한 줄. 번호가 있으면 눌러서 전화를 건다 */
export function EmergencyContact({ contact, style }: { contact: string; style?: StyleProp<ViewStyle> }) {
  const tel = telOf(contact);
  const body = (
    <>
      <Icon name="bell" size={18} strokeWidth={2.1} color="night700" />
      <View style={styles.contactText}>
        <Text variant="caption" weight="semibold" color="ink600">
          현장 비상 연락처
        </Text>
        <Text variant="body" weight="semibold" selectable>
          {contact}
        </Text>
      </View>
    </>
  );
  return tel ? (
    <Pressable accessibilityRole="button" accessibilityLabel={`현장 비상 연락처 ${contact}, 전화 걸기`} onPress={() => void Linking.openURL(tel).catch(() => undefined)} style={({ pressed }) => [styles.contact, pressed && styles.pressed, style]}>
      {body}
    </Pressable>
  ) : (
    <View accessible accessibilityLabel={`현장 비상 연락처 ${contact}`} style={[styles.contact, style]}>
      {body}
    </View>
  );
}

/**
 * 지금 할 출석 버튼. 참석 확인을 받을 때는 "참석 확인", 도착 확인을 받을 때는 "도착 확인"(안전 점검 시트가 열린다).
 * 할 일이 없으면 아무것도 그리지 않는다. onDone은 서버에 남긴 뒤 목록을 다시 받는 함수다.
 */
export function AttendanceAction({ slotId, attendance, onDone, style }: { slotId: string; attendance: Attendance; onDone: () => Promise<unknown> | void; style?: StyleProp<ViewStyle> }) {
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const [sheet, setSheet] = useState(false);
  const { state } = attendance;
  if (state !== 'RECONFIRM_DUE' && state !== 'ARRIVE_DUE') return null;

  const send = async (action: 'RECONFIRM' | 'ARRIVE') => {
    if (busy) return false;
    setBusy(true);
    setFailure(null);
    try {
      await postAttendance(slotId, action);
      await onDone();
      AccessibilityInfo.announceForAccessibility(action === 'ARRIVE' ? '도착을 확인했어요.' : '참석을 확인했어요.');
      return true;
    } catch (e) {
      setFailure(errorText(e, action === 'ARRIVE' ? '도착 확인을 남기지 못했어요.' : '참석 확인을 남기지 못했어요.'));
      return false;
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={[styles.action, style]}>
      {state === 'RECONFIRM_DUE' ? <Button title="참석 확인" loading={busy} onPress={() => void send('RECONFIRM')} /> : <Button title="도착 확인" onPress={() => setSheet(true)} />}
      {failure && !sheet ? <Notice tone="warn">{failure}</Notice> : null}
      <ArrivalSheet
        visible={sheet}
        attendance={attendance}
        busy={busy}
        failure={failure}
        onClose={() => setSheet(false)}
        onSubmit={async () => {
          if (await send('ARRIVE')) setSheet(false);
        }}
      />
    </View>
  );
}

/** 도착 확인 시트: 안전 점검 항목을 모두 확인해야 보낼 수 있다 */
function ArrivalSheet({ visible, attendance, busy, failure, onClose, onSubmit }: { visible: boolean; attendance: Attendance; busy: boolean; failure: string | null; onClose: () => void; onSubmit: () => void }) {
  const insets = useSafeAreaInsets();
  const [checked, setChecked] = useState<boolean[]>(() => attendance.safetyItems.map(() => false));
  const all = checked.every(Boolean);
  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <Day>
        <View style={[styles.sheet, { paddingTop: Platform.OS === 'ios' ? 18 : insets.top + 10 }]}>
          <View style={styles.sheetHead}>
            <Text variant="section" weight="heavy" accessibilityRole="header" style={styles.flex}>
              도착 확인
            </Text>
            <Pressable accessibilityRole="button" accessibilityLabel="닫기" hitSlop={10} onPress={onClose}>
              <Icon name="close" size={22} color="ink700" />
            </Pressable>
          </View>
          <ScrollView contentContainerStyle={styles.sheetBody} showsVerticalScrollIndicator={false}>
            <Text variant="body" weight="bold">
              현장 안전 점검 {checked.filter(Boolean).length}/{checked.length}
            </Text>
            {attendance.safetyItems.map((label, i) => (
              <CheckRow key={label} boxed label={label} checked={checked[i]} onChange={(next) => setChecked((prev) => prev.map((v, j) => (j === i ? next : v)))} />
            ))}
            {attendance.emergencyContact ? <EmergencyContact contact={attendance.emergencyContact} style={styles.sheetContact} /> : null}
            {failure ? <Notice tone="warn">{failure}</Notice> : null}
          </ScrollView>
          <View style={[styles.sheetFoot, { paddingBottom: Math.max(insets.bottom, 16) }]}>
            <Button title="도착 확인" disabled={!all} loading={busy} onPress={onSubmit} />
          </View>
        </View>
      </Day>
    </Modal>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  pressed: { opacity: 0.6 },
  action: { gap: 10 },
  contact: { flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 16, backgroundColor: tint(0.06), paddingHorizontal: 14, paddingVertical: 11 },
  contactText: { flex: 1, gap: 1 },
  sheet: { flex: 1, backgroundColor: colors.paper },
  sheetHead: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, marginBottom: 6 },
  sheetBody: { gap: 10, paddingHorizontal: 20, paddingTop: 8, paddingBottom: 24 },
  sheetContact: { marginTop: 6 },
  sheetFoot: { paddingHorizontal: 20, paddingTop: 10 },
});
