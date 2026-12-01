import { revalidatePath } from 'next/cache';
import { NextResponse, type NextRequest } from 'next/server';
import { getCurrentUser } from '@/lib/auth/session';
import { env } from '@/lib/env';
import { getFlags } from '@/lib/flags';
import { clientIp, hit, LIMITS } from '@/lib/rate-limit';
import { addPlacePhoto } from '@/lib/services/places';
import { ServiceError } from '@/lib/services/slots';
import { deleteImage, saveImage, UploadError } from '@/lib/upload';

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

/** 거점 사진 업로드. 권한·요청 제한·용량·형식을 모두 서버에서 검사한다. */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!sameOrigin(req)) return json('허용되지 않은 요청이에요.', 403);
  const user = await getCurrentUser();
  if (!user) return json('로그인이 필요해요.', 401);
  const r = hit(`upload:${await clientIp()}:${user.id}`, LIMITS.upload.limit, LIMITS.upload.windowMs);
  if (!r.ok) return json(`요청이 너무 많아요. ${r.retryAfterSec}초 뒤에 다시 시도해 주세요.`, 429);

  // 본문을 읽기 전에 Content-Length로 먼저 거른다(여유 64KB는 multipart 경계·필드 분량).
  const len = Number(req.headers.get('content-length') ?? '0');
  if (!len || len > env.uploadMaxBytes + 64 * 1024) return json(`사진은 ${Math.round(env.uploadMaxBytes / 1024 / 1024)}MB 이하만 올릴 수 있어요.`, 413);

  const { id } = await params;
  let fd: FormData;
  try {
    fd = await req.formData();
  } catch {
    return json('파일을 읽지 못했어요.', 400);
  }
  const file = fd.get('file');
  const alt = String(fd.get('alt') ?? '').trim().slice(0, 100);
  if (!(file instanceof File)) return json('사진 파일을 골라 주세요.', 400);
  if (alt.length < 2) return json('사진 설명(대체 텍스트)을 2자 이상 적어 주세요.', 400);

  let name: string | null = null;
  try {
    name = await saveImage(file);
    await addPlacePhoto(user, id, name, alt, getFlags());
    revalidatePath(`/manage/places/${id}`);
    return NextResponse.json({ ok: true });
  } catch (e) {
    if (name) await deleteImage(name);
    if (e instanceof UploadError) return json(e.message, 400);
    if (e instanceof ServiceError) return json(e.message, 403);
    console.error('[upload]', e);
    return json('사진을 올리지 못했어요.', 500);
  }
}
