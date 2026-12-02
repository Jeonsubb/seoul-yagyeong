import { NextResponse, type NextRequest } from 'next/server';
import { getCurrentUser } from '@/lib/auth/session';
import { VERIFICATION_KINDS, type VerificationKindKey } from '@/lib/domain/verification';
import { env } from '@/lib/env';
import { getFlags } from '@/lib/flags';
import { clientIp, hit, LIMITS } from '@/lib/rate-limit';
import { ServiceError } from '@/lib/services/slots';
import { submitVerification } from '@/lib/services/verifications';
import { deleteImage, DOCS_SUBDIR, saveImage, UploadError } from '@/lib/upload';

export const dynamic = 'force-dynamic';

const json = (message: string, status: number) => NextResponse.json({ ok: false, message }, { status });

/** 요청이 같은 출처에서 왔는지 확인한다(쿠키 인증을 쓰는 POST이므로 CSRF 방지). */
function sameOrigin(req: NextRequest): boolean {
  const origin = req.headers.get('origin');
  if (!origin) return false;
  try {
    const o = new URL(origin);
    const host = req.headers.get('x-forwarded-host') ?? req.headers.get('host');
    return o.host === host || origin === env.appUrl;
  } catch {
    return false;
  }
}

/** 확인용 서류 올리기. 서류 이미지는 비공개 폴더에 저장한다. */
export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) return json('허용되지 않은 요청이에요.', 403);
  const user = await getCurrentUser();
  if (!user) return json('로그인이 필요해요.', 401);
  const r = hit(`upload:${await clientIp()}:${user.id}`, LIMITS.upload.limit, LIMITS.upload.windowMs);
  if (!r.ok) return json(`요청이 너무 많아요. ${r.retryAfterSec}초 뒤에 다시 시도해 주세요.`, 429);
  const len = Number(req.headers.get('content-length') ?? '0');
  if (!len || len > env.uploadMaxBytes + 64 * 1024) return json(`서류 사진은 ${Math.round(env.uploadMaxBytes / 1024 / 1024)}MB 이하만 올릴 수 있어요.`, 413);

  let fd: FormData;
  try {
    fd = await req.formData();
  } catch {
    return json('파일을 읽지 못했어요.', 400);
  }
  const kind = String(fd.get('kind') ?? '');
  if (!(kind in VERIFICATION_KINDS)) return json('서류 종류를 확인해 주세요.', 400);
  const file = fd.get('file');
  if (!(file instanceof File)) return json('서류 사진을 골라 주세요.', 400);
  const note = String(fd.get('note') ?? '').trim().slice(0, 200) || null;
  const placeId = String(fd.get('placeId') ?? '') || null;

  let name: string | null = null;
  try {
    name = await saveImage(file, DOCS_SUBDIR);
    await submitVerification(user, { kind: kind as VerificationKindKey, placeId, fileName: name, note }, getFlags());
    return NextResponse.json({ ok: true });
  } catch (e) {
    if (name) await deleteImage(name, DOCS_SUBDIR);
    if (e instanceof UploadError) return json(e.message, 400);
    if (e instanceof ServiceError) return json(e.message, 403);
    console.error('[verification]', e);
    return json('서류를 올리지 못했어요.', 500);
  }
}
