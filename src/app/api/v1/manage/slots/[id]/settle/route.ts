import { api, limit, optionalString, readJson, requireManager } from '@/lib/api/http';
import { settleSlot } from '@/lib/services/slots';

/** POST /api/v1/manage/slots/{id}/settle  정산완료로 바꾼다(memo 선택). 수익 배분 자리는 매출 신고 뒤에만 할 수 있다. */
export const POST = api<{ id: string }>(async (req, { id }) => {
  const { user, flags } = await requireManager(req);
  await limit('write', user.id);
  await settleSlot(user, id, flags, optionalString(await readJson(req), 'memo', 200));
  return { id, status: 'SETTLED' };
});
