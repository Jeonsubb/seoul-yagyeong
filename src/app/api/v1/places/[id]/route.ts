import { api, limitPublicRead, notFound } from '@/lib/api/http';
import { getFlags } from '@/lib/flags';
import { placePage } from '@/lib/services/api-public';

/** GET /api/v1/places/{id}  거점 소개(공개 화면) */
export const GET = api<{ id: string }>(async (_req, { id }) => {
  await limitPublicRead();
  const place = await placePage(id, getFlags());
  if (!place) throw notFound('자리를 찾을 수 없어요.');
  return place;
});
