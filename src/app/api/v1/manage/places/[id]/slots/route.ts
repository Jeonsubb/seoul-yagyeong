import { api, ApiError, limit, ok, readJson, requireManager, validate } from '@/lib/api/http';
import { slotShape } from '@/lib/services/api-shapes';
import { createSlot, toSlotInput } from '@/lib/services/slots';
import { slotSchema } from '@/lib/validation';

/** POST /api/v1/manage/places/{id}/slots  슬롯을 올린다. 날짜와 시각은 한국 시각 기준의 문자열이다. */
export const POST = api<{ id: string }>(async (req, { id }) => {
  const { user, flags } = await requireManager(req);
  await limit('write', user.id);
  const body = await readJson(req);
  const fields = validate(slotSchema, body);
  // 보증금을 보내지 않으면 공간에 설정한 보증금을 쓴다(2단계 민간 공간에만 해당).
  const deposit = (body as { depositAmount?: unknown } | null)?.depositAmount;
  const conv = toSlotInput(fields, deposit === undefined || deposit === null || deposit === '');
  if (!conv.ok) throw new ApiError(400, conv.message, conv.fieldErrors);
  const slot = await createSlot(user, id, conv.input, flags);
  return ok(slotShape(slot, slot.place), 201);
});
