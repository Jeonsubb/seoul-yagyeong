import { api, limitPublicRead, notFound } from '@/lib/api/http';
import { trailNext } from '@/lib/services/api-public';

/** GET /api/v1/trail/next?from={slotId}  방금 다녀온 곳에서 이어 갈 곳(가까운 곳, 먼 곳, 이번 주) */
export const GET = api(async (req) => {
  await limitPublicRead();
  const next = await trailNext(req.nextUrl.searchParams.get('from') ?? '');
  if (!next) throw notFound('출발한 콘텐츠를 찾을 수 없어요.');
  return next;
});
