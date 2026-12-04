import { api, limitPublicRead, notFound } from '@/lib/api/http';
import { eventDetail } from '@/lib/services/api-public';

/** GET /api/v1/events/{slotId}  콘텐츠 상세 */
export const GET = api<{ slotId: string }>(async (_req, { slotId }) => {
  await limitPublicRead();
  const event = await eventDetail(slotId);
  if (!event) throw notFound('콘텐츠를 찾을 수 없어요.');
  return event;
});
