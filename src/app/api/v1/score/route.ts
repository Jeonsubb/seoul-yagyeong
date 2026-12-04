import { api, limitPublicRead } from '@/lib/api/http';
import { scoreOverview } from '@/lib/services/api-public';

/** GET /api/v1/score?gu=&category=&all=1  야간 입지 점수: 순위와 지도에 그릴 상권 */
export const GET = api(async (req) => {
  await limitPublicRead();
  const sp = req.nextUrl.searchParams;
  return scoreOverview({ gu: sp.get('gu'), category: sp.get('category'), includeWeak: sp.get('all') === '1' });
});
