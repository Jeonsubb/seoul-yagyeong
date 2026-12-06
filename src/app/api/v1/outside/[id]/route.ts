import { api, limitPublicRead, notFound } from '@/lib/api/http';
import { outsideDetail } from '@/lib/services/outside';

/** GET /api/v1/outside/{id}  서울의 다른 밤 한 건(원문 링크, 요금, 교통, 설명, 출처) */
export const GET = api<{ id: string }>(async (_req, { id }) => {
  await limitPublicRead();
  const item = await outsideDetail(id);
  if (!item) throw notFound('정보를 찾을 수 없어요.');
  return item;
});
