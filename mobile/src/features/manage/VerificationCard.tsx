// 확인용 서류 한 종류(운영 근거, 음식 가능): 지금 상태를 보여 주고 서류 사진을 올린다. 다시 올리면 확인 대기로 돌아간다.
// 올린 서류는 Authorization 헤더를 붙여 받아야 해서, API 클라이언트로 받아 메모리의 data: 주소로 보여 준다(기기에 저장하지 않는다).
import { useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { VERIFICATION_KINDS, VERIFICATION_STATUS_LABEL, type VerificationKindKey, type VerificationStatusKey } from '@shared/domain/verification';
import { Button, Chip, SampleBadge, Text, TextField } from '@/components';
import { dangerTint, radius, tint } from '@/theme';
import { fetchVerificationImage, uploadVerification, type PickedImage, type VerificationState } from './api';
import { announce, errorText } from './format';
import { pickImage } from './pickImage';
import { ResultLine } from './ui';

const STATUS_TONE: Record<VerificationStatusKey, 'lamp' | 'success' | 'danger'> = { PENDING: 'lamp', APPROVED: 'success', REJECTED: 'danger' };

export function VerificationCard({ kind, placeId, current, maxBytes }: { kind: VerificationKindKey; placeId: string; current: VerificationState | null; maxBytes: number }) {
  const meta = VERIFICATION_KINDS[kind];
  const [picked, setPicked] = useState<PickedImage | null>(null);
  const [note, setNote] = useState(current?.note ?? '');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [file, setFile] = useState<{ state: 'idle' | 'loading' | 'shown'; uri?: string }>({ state: 'idle' });

  const say = (ok: boolean, text: string) => {
    setMsg({ ok, text });
    announce(text);
  };

  const choose = async () => {
    setMsg(null);
    const res = await pickImage(maxBytes);
    if (res.ok) setPicked(res.image);
    else if (res.message) say(false, res.message);
  };

  const upload = async () => {
    if (!picked) return say(false, '서류 사진을 골라 주세요.');
    setBusy(true);
    setMsg(null);
    try {
      await uploadVerification(kind, placeId, picked, note);
      setPicked(null);
      setFile({ state: 'idle' });
      say(true, '서류를 올렸어요. 확인되면 알려 드려요.');
    } catch (e) {
      say(false, errorText(e, '서류를 올리지 못했어요.'));
    } finally {
      setBusy(false);
    }
  };

  const toggleFile = async () => {
    if (!current) return;
    if (file.state === 'shown') return setFile({ state: 'idle' });
    setFile({ state: 'loading' });
    setMsg(null);
    try {
      const uri = await fetchVerificationImage(current.id);
      setFile({ state: 'shown', uri });
    } catch (e) {
      setFile({ state: 'idle' });
      say(false, errorText(e, '서류를 불러오지 못했어요.'));
    }
  };


  return (
    <View style={styles.wrap}>
      <View style={styles.head}>
        <Text variant="lead" weight="bold">
          {meta.label}
        </Text>
        <Chip label={current ? VERIFICATION_STATUS_LABEL[current.status] : '미제출'} tone={current ? STATUS_TONE[current.status] : 'default'} />
        {current?.isSample ? <SampleBadge /> : null}
      </View>
      <Text variant="label" color="ink600">
        {meta.doc} · {meta.unlocks}
      </Text>

      {current?.status === 'REJECTED' && current.reviewNote ? (
        <View accessibilityRole="alert" style={styles.rejected}>
          <Text variant="body" weight="semibold" color="danger">
            반려 사유: {current.reviewNote}
          </Text>
        </View>
      ) : null}

      {current?.hasFile ? (
        <>
          <Button small block={false} variant="secondary" title={file.state === 'shown' ? '올린 서류 닫기' : '올린 서류 보기'} loading={file.state === 'loading'} onPress={() => void toggleFile()} />
          {file.state === 'shown' && file.uri ? (
            <Image source={{ uri: file.uri }} resizeMode="contain" accessible accessibilityRole="image" accessibilityLabel={`${meta.label} 서류 사진`} style={styles.doc} />
          ) : null}
        </>
      ) : null}

      {picked ? <Image source={{ uri: picked.uri }} resizeMode="contain" accessible accessibilityRole="image" accessibilityLabel="고른 서류 사진 미리 보기" style={styles.doc} /> : null}
      <Button small variant="secondary" title={picked ? '서류 사진 다시 고르기' : '서류 사진 고르기'} disabled={busy} onPress={() => void choose()} />
      <TextField label="설명" value={note} onChangeText={setNote} maxLength={200} placeholder="허가 번호, 발급처 등" accessibilityLabel={`${meta.label} 서류 설명`} />
      <Button small variant="secondary" title={current ? '서류 다시 올리기' : '서류 올리기'} loading={busy} disabled={!picked} onPress={() => void upload()} />
      {msg ? <ResultLine ok={msg.ok} text={msg.text} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 12 },
  head: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  rejected: { borderRadius: radius.md, backgroundColor: dangerTint(0.07), paddingHorizontal: 14, paddingVertical: 10 },
  doc: { width: '100%', height: 280, borderRadius: radius.md, backgroundColor: tint(0.06) },
});
