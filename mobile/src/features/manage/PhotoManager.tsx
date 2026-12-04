// 거점 사진: 올린 사진 목록(지우기)과 새 사진 올리기. 사진 설명(대체 텍스트)이 있어야 올릴 수 있다.
import { useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { API_URL } from '@/api/client';
import { Button, Text, TextField } from '@/components';
import { radius, tint } from '@/theme';
import { deletePlacePhoto, uploadPlacePhoto, type PickedImage, type PlacePhoto } from './api';
import { announce, errorText, fieldErrorsOf } from './format';
import { pickImage } from './pickImage';
import { ResultLine } from './ui';

export function PhotoManager({ placeId, photos, maxBytes, maxCount }: { placeId: string; photos: PlacePhoto[]; maxBytes: number; maxCount: number }) {
  const [picked, setPicked] = useState<PickedImage | null>(null);
  const [alt, setAlt] = useState('');
  const [altError, setAltError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const maxMb = Math.round(maxBytes / 1024 / 1024);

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
    if (!picked) return;
    if (alt.trim().length < 2) {
      setAltError('사진 설명을 2자 이상 적어 주세요.');
      announce('사진 설명을 2자 이상 적어 주세요.');
      return;
    }
    setBusy(true);
    setMsg(null);
    setAltError(null);
    try {
      await uploadPlacePhoto(placeId, picked, alt);
      setPicked(null);
      setAlt('');
      say(true, '사진을 올렸어요.');
    } catch (e) {
      setAltError(fieldErrorsOf(e).alt ?? null);
      say(false, fieldErrorsOf(e).file ?? errorText(e, '사진을 올리지 못했어요.'));
    } finally {
      setBusy(false);
    }
  };

  const remove = async (photo: PlacePhoto) => {
    setDeleting(photo.id);
    setMsg(null);
    try {
      await deletePlacePhoto(photo.id);
      say(true, '사진을 지웠어요.');
    } catch (e) {
      say(false, errorText(e, '사진을 지우지 못했어요.'));
    } finally {
      setDeleting(null);
    }
  };

  return (
    <View style={styles.wrap}>
      {photos.length === 0 ? (
        <Text variant="body" color="ink600">
          아직 올린 사진이 없어요.
        </Text>
      ) : (
        <View style={styles.list}>
          {photos.map((p) => (
            <View key={p.id} style={styles.item}>
              <Image source={{ uri: `${API_URL}${p.url}` }} accessible accessibilityRole="image" accessibilityLabel={p.alt} style={styles.photo} />
              <View style={styles.itemBody}>
                <Text variant="body" color="ink800" numberOfLines={3}>
                  {p.alt}
                </Text>
                <Button small block={false} variant="danger" title="지우기" accessibilityLabel={`사진 지우기: ${p.alt}`} loading={deleting === p.id} disabled={deleting !== null} onPress={() => void remove(p)} />
              </View>
            </View>
          ))}
        </View>
      )}

      {photos.length >= maxCount ? (
        <Text variant="body" color="ink600">
          사진은 {maxCount}장까지 올릴 수 있어요.
        </Text>
      ) : picked ? (
        <View style={styles.form}>
          <Image source={{ uri: picked.uri }} accessible accessibilityRole="image" accessibilityLabel="고른 사진 미리 보기" style={styles.preview} />
          <TextField
            label="사진 설명"
            value={alt}
            onChangeText={(v) => {
              setAlt(v);
              setAltError(null);
            }}
            maxLength={100}
            placeholder="예: 가로등이 켜진 골목 입구 전경"
            hint="화면을 볼 수 없는 분께 읽어 드려요."
            error={altError}
          />
          <View style={styles.row}>
            <Button small variant="secondary" title="다시 고르기" disabled={busy} onPress={() => void choose()} style={styles.half} />
            <Button small variant="secondary" title="사진 올리기" loading={busy} onPress={() => void upload()} style={styles.half} />
          </View>
        </View>
      ) : (
        <View style={styles.form}>
          <Button variant="secondary" title="사진 고르기" onPress={() => void choose()} />
          <Text variant="label" color="ink600">
            JPG·PNG·WebP, {maxMb}MB 이하 · 최대 {maxCount}장
          </Text>
        </View>
      )}
      {msg ? <ResultLine ok={msg.ok} text={msg.text} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 16 },
  list: { gap: 12 },
  item: { flexDirection: 'row', gap: 12 },
  photo: { width: 112, height: 84, borderRadius: radius.md, backgroundColor: tint(0.08) },
  itemBody: { flex: 1, gap: 8, justifyContent: 'space-between' },
  form: { gap: 12 },
  preview: { width: '100%', aspectRatio: 4 / 3, borderRadius: radius.lg, backgroundColor: tint(0.08) },
  row: { flexDirection: 'row', gap: 10 },
  half: { flex: 1, alignSelf: 'auto' },
});
