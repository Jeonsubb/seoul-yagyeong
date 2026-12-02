// 사진 업로드 처리: 용량·형식을 서버에서 검사하고, sharp로 다시 인코딩해 저장한다.
// 다시 인코딩하면 위치 정보 등 메타데이터가 제거되고, 이미지가 아닌 파일은 걸러진다.

import { randomBytes } from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import { env } from './env';

export type ImageKind = 'jpeg' | 'png' | 'webp';

/** 파일 앞부분(매직 바이트)으로 실제 형식을 판별한다. 확장자·Content-Type은 믿지 않는다. */
export function sniffImage(buf: Uint8Array): ImageKind | null {
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'jpeg';
  if (
    buf.length >= 8 &&
    buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47 &&
    buf[4] === 0x0d && buf[5] === 0x0a && buf[6] === 0x1a && buf[7] === 0x0a
  ) return 'png';
  if (
    buf.length >= 12 &&
    buf[0] === 0x52 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x46 &&
    buf[8] === 0x57 && buf[9] === 0x45 && buf[10] === 0x42 && buf[11] === 0x50
  ) return 'webp';
  return null;
}

export class UploadError extends Error {}

export const UPLOAD_SUBDIR = 'places';
export const MAX_PHOTOS_PER_PLACE = 6;
/** 확인용 서류를 두는 곳. 공개 주소(/uploads)로는 읽을 수 없고, 올린 사람과 플랫폼 관리자만 인증된 경로로 본다. */
export const DOCS_SUBDIR = 'docs';

export function checkUpload(size: number, head: Uint8Array, maxBytes: number): ImageKind {
  if (size <= 0) throw new UploadError('빈 파일이에요.');
  if (size > maxBytes) throw new UploadError(`사진은 ${Math.round(maxBytes / 1024 / 1024)}MB 이하만 올릴 수 있어요.`);
  const kind = sniffImage(head);
  if (!kind) throw new UploadError('JPG, PNG, WebP 사진만 올릴 수 있어요.');
  return kind;
}

/** 검증 후 WebP로 변환해 저장하고, 서버가 만든 파일 이름을 돌려준다. */
export async function saveImage(file: File, subdir: string = UPLOAD_SUBDIR): Promise<string> {
  const buf = Buffer.from(await file.arrayBuffer());
  checkUpload(buf.length, buf.subarray(0, 16), env.uploadMaxBytes);
  let out: Buffer;
  try {
    out = await sharp(buf, { limitInputPixels: 40_000_000 })
      .rotate()
      .resize({ width: 1600, height: 1600, fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 82 })
      .toBuffer();
  } catch {
    throw new UploadError('사진을 읽을 수 없어요. 다른 파일로 시도해 주세요.');
  }
  const name = `${Date.now().toString(36)}-${randomBytes(8).toString('hex')}.webp`;
  const dir = path.resolve(env.uploadDir, subdir);
  await fs.mkdir(dir, { recursive: true });
  await fs.writeFile(path.join(dir, name), out);
  return name;
}

const SAFE_NAME = /^[a-z0-9]+-[a-f0-9]{16}\.webp$/;

/** 저장된 사진을 읽는다. 서버가 만든 이름 형식이 아니면 거부한다(경로 조작 방지). */
export async function readImage(name: string, subdir: string = UPLOAD_SUBDIR): Promise<Buffer | null> {
  if (!SAFE_NAME.test(name)) return null;
  try {
    return await fs.readFile(path.resolve(env.uploadDir, subdir, name));
  } catch {
    return null;
  }
}

export async function deleteImage(name: string, subdir: string = UPLOAD_SUBDIR) {
  if (!SAFE_NAME.test(name)) return;
  await fs.rm(path.resolve(env.uploadDir, subdir, name), { force: true });
}
