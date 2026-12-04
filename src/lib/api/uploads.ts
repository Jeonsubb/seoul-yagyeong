// 사진·서류 올리기의 공통 처리(multipart). 기존 경로(/api/places/{id}/photos, /api/verifications)와
// /api/v1의 같은 기능이 함께 쓴다. 인증과 출처 확인은 호출하는 쪽이 먼저 한다.
// 순서: 요청 제한 → 용량(Content-Length) → 본문 읽기 → 항목 확인 → 이미지 저장 → 서비스 호출. 실패하면 저장한 파일을 지운다.

import type { NextRequest } from 'next/server';
import type { SessionUser } from '../auth/session';
import { VERIFICATION_KINDS, type VerificationKindKey } from '../domain/verification';
import { env } from '../env';
import { getFlags } from '../flags';
import { addPlacePhoto } from '../services/places';
import { submitVerification } from '../services/verifications';
import { deleteImage, DOCS_SUBDIR, saveImage } from '../upload';
import { ApiError, limit } from './http';

const maxMb = () => Math.round(env.uploadMaxBytes / 1024 / 1024);

async function readUpload(req: NextRequest, user: SessionUser, what: string): Promise<FormData> {
  await limit('upload', user.id);
  // 본문을 읽기 전에 Content-Length로 먼저 거른다(여유 64KB는 multipart 경계·필드 분량).
  const len = Number(req.headers.get('content-length') ?? '0');
  if (!len || len > env.uploadMaxBytes + 64 * 1024) throw new ApiError(413, `${what}은 ${maxMb()}MB 이하만 올릴 수 있어요.`);
  try {
    return await req.formData();
  } catch {
    throw new ApiError(400, '파일을 읽지 못했어요.');
  }
}

/** 거점 사진 올리기. 항목: file(이미지), alt(사진 설명 2~100자) */
export async function uploadPlacePhoto(req: NextRequest, user: SessionUser, placeId: string) {
  const fd = await readUpload(req, user, '사진');
  const file = fd.get('file');
  const alt = String(fd.get('alt') ?? '').trim().slice(0, 100);
  if (!(file instanceof File)) throw new ApiError(400, '사진 파일을 골라 주세요.', { file: '사진 파일을 골라 주세요.' });
  if (alt.length < 2) throw new ApiError(400, '사진 설명(대체 텍스트)을 2자 이상 적어 주세요.', { alt: '사진 설명을 2자 이상 적어 주세요.' });

  const name = await saveImage(file);
  try {
    return await addPlacePhoto(user, placeId, name, alt, getFlags());
  } catch (e) {
    await deleteImage(name);
    throw e;
  }
}

/** 확인용 서류 올리기. 항목: kind, file(이미지), note(선택), placeId(거점 서류일 때). 서류 이미지는 비공개 폴더에 저장한다. */
export async function uploadVerification(req: NextRequest, user: SessionUser) {
  const fd = await readUpload(req, user, '서류 사진');
  const kind = String(fd.get('kind') ?? '');
  if (!(kind in VERIFICATION_KINDS)) throw new ApiError(400, '서류 종류를 확인해 주세요.', { kind: '서류 종류를 확인해 주세요.' });
  const file = fd.get('file');
  if (!(file instanceof File)) throw new ApiError(400, '서류 사진을 골라 주세요.', { file: '서류 사진을 골라 주세요.' });
  const note = String(fd.get('note') ?? '').trim().slice(0, 200) || null;
  const placeId = String(fd.get('placeId') ?? '') || null;

  const name = await saveImage(file, DOCS_SUBDIR);
  try {
    return await submitVerification(user, { kind: kind as VerificationKindKey, placeId, fileName: name, note }, getFlags());
  } catch (e) {
    await deleteImage(name, DOCS_SUBDIR);
    throw e;
  }
}
