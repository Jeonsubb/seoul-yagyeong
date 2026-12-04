import { api, requireUser } from '@/lib/api/http';
import { withdrawApplication } from '@/lib/services/slots';

/** POST /api/v1/applications/{id}/withdraw  접수 상태의 내 지원서를 취소한다. */
export const POST = api<{ id: string }>(async (req, { id }) => {
  const user = await requireUser(req);
  await withdrawApplication(user, id);
  return { id, status: 'WITHDRAWN' };
});
