import { api, limitPublicRead, notFound } from '@/lib/api/http';
import { scoreDetail } from '@/lib/services/api-public';

/** GET /api/v1/score/{trdarCd}?category=  상권 점수 상세 */
export const GET = api<{ trdarCd: string }>(async (req, { trdarCd }) => {
  await limitPublicRead();
  const detail = await scoreDetail(trdarCd, req.nextUrl.searchParams.get('category'));
  if (!detail) throw notFound('상권을 찾을 수 없어요.');
  return detail;
});
