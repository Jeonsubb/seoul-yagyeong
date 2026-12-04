import { api, limit, readJson, requireManager, validate } from '@/lib/api/http';
import { saveOutcome } from '@/lib/services/outcomes';
import { outcomeSchema } from '@/lib/validation';

/** PUT /api/v1/manage/slots/{id}/outcome  현장 기록(현장 인원, 상인 반응, 민원 건수)을 저장한다. 세 값 모두 비울 수 있다. */
export const PUT = api<{ id: string }>(async (req, { id }) => {
  const { user, flags } = await requireManager(req);
  await limit('write', user.id);
  const input = validate(outcomeSchema, await readJson(req));
  await saveOutcome(user, id, input, flags);
  return { slotId: id, ...input };
});
