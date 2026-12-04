import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth/session';
import { readVerificationFile } from '@/lib/services/verifications';

export const dynamic = 'force-dynamic';

/** 확인용 서류 보기. 올린 사람과 운영자만 볼 수 있다. 캐시하지 않는다. (JSON API는 /api/v1/verifications/{id}/file) */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return new NextResponse('로그인이 필요해요.', { status: 401 });
  const { id } = await params;
  // 권한이 없으면 있는지 없는지도 알려 주지 않는다
  const buf = await readVerificationFile(user, id);
  if (!buf) return new NextResponse('찾을 수 없어요.', { status: 404 });
  return new NextResponse(new Uint8Array(buf), { headers: { 'content-type': 'image/webp', 'cache-control': 'private, no-store', 'x-content-type-options': 'nosniff' } });
}
