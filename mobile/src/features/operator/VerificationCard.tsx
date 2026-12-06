// 확인용 서류 한 종류: 지금 상태를 보여 주고, 사진을 찍거나 골라서 올린다(POST /verifications, multipart).
// 다시 올리면 확인 대기로 돌아간다. 올린 서류는 로그인 토큰을 붙여 받아야 해서 직접 내려받아 보여 준다(기기에 저장하지 않는다).
import { VERIFICATION_KINDS, VERIFICATION_STATUS_LABEL, type VerificationKindKey, type VerificationStatusKey } from '@shared/domain/verification';
import * as ImagePicker from 'expo-image-picker';
import { useEffect, useState } from 'react';
import { AccessibilityInfo, ActivityIndicator, Image, Modal, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Chip, Icon, Notice, Text, TextField, Day } from '@/components';
import { colors, dangerTint, radius, tint } from '@/theme';
import { fetchVerificationImage, uploadVerification, type PickedImage, type VerificationState } from './api';
import { errorText } from './ui';

const STATUS_TONE: Record<VerificationStatusKey, 'lamp' | 'success' | 'danger'> = { PENDING: 'lamp', APPROVED: 'success', REJECTED: 'danger' };
const ALLOWED = ['image/jpeg', 'image/png', 'image/webp'];
const EXT: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };

function mimeOf(asset: ImagePicker.ImagePickerAsset): string {
  if (asset.mimeType) return asset.mimeType === 'image/jpg' ? 'image/jpeg' : asset.mimeType;
  const ext = (asset.fileName ?? asset.uri).split('.').pop()?.toLowerCase() ?? '';
  return ext === 'jpg' || ext === 'jpeg' ? 'image/jpeg' : ext === 'png' ? 'image/png' : ext === 'webp' ? 'image/webp' : `image/${ext}`;
}

export interface VerificationCardProps {
  kind: Extract<VerificationKindKey, 'OPERATOR_BUSINESS' | 'OPERATOR_FOOD'>;
  current: VerificationState | null;
  /** 올릴 수 있는 사진의 최대 크기(바이트). GET /meta의 upload.maxBytes */
  maxBytes: number;
  /** 올린 뒤에 상태를 다시 받는다 */
  onUploaded: () => Promise<unknown> | void;
}

export function VerificationCard({ kind, current, maxBytes, onUploaded }: VerificationCardProps) {
  const meta = VERIFICATION_KINDS[kind];
  const maxMb = Math.round(maxBytes / 1024 / 1024);
  const [picked, setPicked] = useState<PickedImage | null>(null);
  const [note, setNote] = useState(current?.note ?? '');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [viewing, setViewing] = useState(false);

  const say = (ok: boolean, text: string) => {
    setMsg({ ok, text });
    AccessibilityInfo.announceForAccessibility(text);
  };

  const pick = async (source: 'camera' | 'library') => {
    setMsg(null);
    try {
      if (source === 'camera') {
        const perm = await ImagePicker.requestCameraPermissionsAsync();
        if (!perm.granted) return say(false, '카메라를 쓰려면 설정에서 카메라 접근을 허용해 주세요.');
      }
      const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.8, exif: false };
      const res = source === 'camera' ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync(options);
      const asset = res.canceled ? null : res.assets[0];
      if (!asset) return;
      const type = mimeOf(asset);
      if (!ALLOWED.includes(type)) return say(false, 'JPG, PNG, WebP 사진만 올릴 수 있어요.');
      if (asset.fileSize != null && asset.fileSize > maxBytes) return say(false, `서류 사진은 ${maxMb}MB 이하만 올릴 수 있어요.`);
      setPicked({ uri: asset.uri, name: asset.fileName ?? `${kind.toLowerCase()}.${EXT[type]}`, type, size: asset.fileSize ?? null });
    } catch {
      say(false, source === 'camera' ? '이 기기에서는 카메라를 쓸 수 없어요. 앨범에서 골라 주세요.' : '사진을 불러오지 못했어요.');
    }
  };

  const upload = async () => {
    if (busy) return;
    if (!picked) return say(false, '서류 사진을 골라 주세요.');
    setBusy(true);
    setMsg(null);
    try {
      await uploadVerification(kind, picked, note);
      await onUploaded();
      setPicked(null);
      say(true, '서류를 올렸어요. 확인되면 알려 드려요.');
    } catch (e) {
      say(false, errorText(e, '서류를 올리지 못했어요.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.root}>
      <View style={styles.head}>
        <Text variant="lead" weight="bold">
          {meta.label}
        </Text>
        {current ? <Chip label={VERIFICATION_STATUS_LABEL[current.status]} tone={STATUS_TONE[current.status]} /> : <Chip label="미제출" />}
      </View>
      <Text variant="label" color="ink600">
        {meta.doc} · {meta.unlocks}
      </Text>
      {current?.status === 'REJECTED' && current.reviewNote ? (
        <View style={styles.rejected} accessibilityRole="alert">
          <Text weight="medium" color="danger">
            반려 사유: {current.reviewNote}
          </Text>
        </View>
      ) : null}
      {current?.hasFile ? <Button small variant="secondary" block={false} title="올린 서류 보기" accessibilityLabel={`${meta.label} 올린 서류 보기`} onPress={() => setViewing(true)} /> : null}

      {picked ? (
        <View style={styles.picked}>
          <Image source={{ uri: picked.uri }} style={styles.thumb} resizeMode="cover" accessibilityLabel="고른 서류 사진" />
          <View style={styles.pickedText}>
            <Text weight="semibold" numberOfLines={1}>
              {picked.name}
            </Text>
            {picked.size != null ? (
              <Text variant="label" color="ink600" tabular>
                {picked.size >= 1024 * 1024 ? `${(picked.size / 1024 / 1024).toFixed(1)}MB` : `${Math.max(1, Math.round(picked.size / 1024))}KB`}
              </Text>
            ) : null}
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel="고른 사진 빼기" onPress={() => setPicked(null)} style={styles.remove}>
            <Icon name="close" size={18} color="ink700" />
          </Pressable>
        </View>
      ) : null}

      <View style={styles.pickRow}>
        <Button small variant="secondary" title="사진 찍기" accessibilityLabel={`${meta.label} 서류 사진 찍기`} disabled={busy} onPress={() => void pick('camera')} style={styles.pickButton} />
        <Button small variant="secondary" title="앨범에서 고르기" accessibilityLabel={`${meta.label} 서류 앨범에서 고르기`} disabled={busy} onPress={() => void pick('library')} style={styles.pickButton} />
      </View>

      {picked ? (
        <>
          <TextField label="설명" placeholder="허가 번호, 발급처 등" value={note} onChangeText={setNote} maxLength={200} returnKeyType="done" />
          <Button variant="secondary" title={current ? '서류 다시 올리기' : '서류 올리기'} loading={busy} onPress={upload} />
        </>
      ) : null}

      {msg ? <Notice tone={msg.ok ? 'info' : 'warn'}>{msg.text}</Notice> : null}

      {viewing && current ? <DocumentViewer id={current.id} title={meta.label} onClose={() => setViewing(false)} /> : null}
    </View>
  );
}

/** 올린 서류를 화면 가득 보여 준다. 열 때마다 새로 받고, 닫으면 버린다. */
function DocumentViewer({ id, title, onClose }: { id: string; title: string; onClose: () => void }) {
  const insets = useSafeAreaInsets();
  const [uri, setUri] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    fetchVerificationImage(id, controller.signal)
      .then((u) => setUri(u))
      .catch((e) => {
        if (!controller.signal.aborted) setError(errorText(e, '서류를 불러오지 못했어요.'));
      });
    return () => controller.abort();
  }, [id, attempt]);

  return (
    <Modal visible animationType="slide" onRequestClose={onClose} presentationStyle="fullScreen">
      <Day>
        <View style={[styles.viewer, { paddingTop: insets.top + 8, paddingBottom: Math.max(insets.bottom, 16) }]}>
          <View style={styles.viewerHead}>
            <Text variant="section" accessibilityRole="header" style={styles.viewerTitle}>
              {title} 서류
            </Text>
          </View>
          <View style={styles.viewerBody}>
            {uri ? (
              <Image source={{ uri }} style={styles.viewerImage} resizeMode="contain" accessibilityLabel={`${title} 서류 사진`} onError={() => setError('서류 사진을 표시하지 못했어요.')} />
            ) : error ? null : (
              <ActivityIndicator color={colors.night700} accessibilityLabel="불러오는 중" />
            )}
            {error ? (
              <View style={styles.viewerError}>
                <Notice tone="warn">{error}</Notice>
                <Button
                  small
                  variant="secondary"
                  block={false}
                  title="다시 시도"
                  onPress={() => {
                    setError(null);
                    setUri(null);
                    setAttempt((n) => n + 1);
                  }}
                  style={styles.retry}
                />
              </View>
            ) : null}
          </View>
          <Button variant="secondary" title="닫기" onPress={onClose} style={styles.viewerClose} />
        </View>
      </Day>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { gap: 12 },
  head: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  rejected: { backgroundColor: dangerTint(0.07), borderRadius: radius.md, paddingHorizontal: 14, paddingVertical: 10 },
  picked: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: tint(0.06), borderRadius: radius.lg, padding: 10 },
  thumb: { width: 56, height: 56, borderRadius: radius.sm, backgroundColor: tint(0.1) },
  pickedText: { flex: 1 },
  remove: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 22 },
  pickRow: { flexDirection: 'row', gap: 8 },
  pickButton: { flex: 1 },
  viewer: { flex: 1, backgroundColor: colors.paper, paddingHorizontal: 20 },
  viewerHead: { flexDirection: 'row', alignItems: 'center', minHeight: 52 },
  viewerTitle: { flex: 1 },
  viewerBody: { flex: 1, alignItems: 'center', justifyContent: 'center', marginTop: 12 },
  viewerClose: { marginTop: 16 },
  viewerImage: { width: '100%', height: '100%', borderRadius: radius.md },
  viewerError: { alignSelf: 'stretch' },
  retry: { alignSelf: 'center', marginTop: 12 },
});
