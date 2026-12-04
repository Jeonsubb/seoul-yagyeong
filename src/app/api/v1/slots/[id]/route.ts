import { api, limitPublicRead, notFound, optionalUser } from '@/lib/api/http';
import { getFlags } from '@/lib/flags';
import { slotDetail } from '@/lib/services/api-operator';

/** GET /api/v1/slots/{id}  슬롯 상세. 로그인했으면 내 지원서와 지원할 수 있는지를 함께 돌려준다. */
export const GET = api<{ id: string }>(async (_req, { id }) => {
  await limitPublicRead();
  const detail = await slotDetail(id, await optionalUser(), getFlags());
  if (!detail) throw notFound('자리를 찾을 수 없어요.');
  return detail;
});
