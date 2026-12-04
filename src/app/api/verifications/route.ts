import { NextResponse, type NextRequest } from 'next/server';
import { ApiError, sameOrigin } from '@/lib/api/http';
import { uploadVerification } from '@/lib/api/uploads';
import { getCurrentUser, getSessionToken } from '@/lib/auth/session';
import { ServiceError } from '@/lib/services/slots';
import { UploadError } from '@/lib/upload';

export const dynamic = 'force-dynamic';

const json = (message: string, status: number) => NextResponse.json({ ok: false, message }, { status });

/**
 * 확인용 서류 올리기(웹 화면용). 서류 이미지는 비공개 폴더에 저장한다.
 * 쿠키로 인증하는 요청은 같은 출처에서 온 것만 받는다(CSRF 방지). Bearer 토큰 요청은 출처를 보지 않는다.
 * 앱은 같은 처리를 하는 /api/v1/verifications를 쓴다.
 */
export async function POST(req: NextRequest) {
  if ((await getSessionToken()).via === 'cookie' && !sameOrigin(req)) return json('허용되지 않은 요청이에요.', 403);
  const user = await getCurrentUser();
  if (!user) return json('로그인이 필요해요.', 401);
  try {
    await uploadVerification(req, user);
    return NextResponse.json({ ok: true });
  } catch (e) {
    if (e instanceof ApiError) return json(e.message, e.status);
    if (e instanceof UploadError) return json(e.message, 400);
    if (e instanceof ServiceError) return json(e.message, 403);
    console.error('[verification]', e);
    return json('서류를 올리지 못했어요.', 500);
  }
}
