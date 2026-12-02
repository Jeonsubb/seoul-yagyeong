import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth/session';
import { prisma } from '@/lib/db';
import { DOCS_SUBDIR, readImage } from '@/lib/upload';

export const dynamic = 'force-dynamic';

/** 확인용 서류 보기. 올린 사람과 플랫폼 관리자만 볼 수 있다. 캐시하지 않는다. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return new NextResponse('로그인이 필요해요.', { status: 401 });
  const { id } = await params;
  const v = await prisma.verification.findUnique({ where: { id }, select: { userId: true, fileName: true } });
  // 권한이 없으면 있는지 없는지도 알려 주지 않는다
  if (!v || !v.fileName || (user.role !== 'ADMIN' && v.userId !== user.id)) return new NextResponse('찾을 수 없어요.', { status: 404 });
  const buf = await readImage(v.fileName, DOCS_SUBDIR);
  if (!buf) return new NextResponse('찾을 수 없어요.', { status: 404 });
  return new NextResponse(new Uint8Array(buf), { headers: { 'content-type': 'image/webp', 'cache-control': 'private, no-store', 'x-content-type-options': 'nosniff' } });
}
