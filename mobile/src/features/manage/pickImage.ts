// 기기의 사진 보관함에서 그림 한 장을 고른다(expo-image-picker). 사진과 서류 올리기가 함께 쓴다.
// quality를 1보다 낮게 줘서 JPEG로 다시 인코딩한다. 서버가 받는 형식(JPG, PNG, WebP)이 아닌 HEIC 원본이 올라가지 않게 하려는 것이다.
import * as ImagePicker from 'expo-image-picker';
import type { PickedImage } from './api';

export type PickResult = { ok: true; image: PickedImage } | { ok: false; message: string | null };

export async function pickImage(maxBytes: number): Promise<PickResult> {
  let res: ImagePicker.ImagePickerResult;
  try {
    res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8, exif: false });
  } catch {
    return { ok: false, message: '사진 보관함을 열지 못했어요.' };
  }
  const a = res.canceled ? null : res.assets[0];
  // 고르지 않고 닫았으면 알릴 것이 없다
  if (!a) return { ok: false, message: null };
  const size = typeof a.fileSize === 'number' ? a.fileSize : null;
  if (size != null && size > maxBytes) return { ok: false, message: `사진은 ${Math.round(maxBytes / 1024 / 1024)}MB 이하만 올릴 수 있어요.` };
  const type = a.mimeType && /^image\/(jpeg|png|webp)$/.test(a.mimeType) ? a.mimeType : 'image/jpeg';
  const ext = type === 'image/png' ? 'png' : type === 'image/webp' ? 'webp' : 'jpg';
  return { ok: true, image: { uri: a.uri, name: a.fileName || `photo.${ext}`, type, size } };
}
