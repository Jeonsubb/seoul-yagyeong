import { api, ApiError, limit, optionalString, readJson, requireManager } from '@/lib/api/http';
import { transitionSlot } from '@/lib/services/slots';

const EVENTS = ['CLOSE_RECRUITING', 'REOPEN', 'COMPLETE', 'CANCEL'] as const;
type ManagerEvent = (typeof EVENTS)[number];

/** POST /api/v1/manage/slots/{id}/events  슬롯 상태를 바꾼다: 모집 마감, 다시 모집, 운영완료, 취소(reason 선택). */
export const POST = api<{ id: string }>(async (req, { id }) => {
  const { user, flags } = await requireManager(req);
  await limit('write', user.id);
  const body = await readJson(req);
  const event = (body as { event?: unknown } | null)?.event;
  if (typeof event !== 'string' || !(EVENTS as readonly string[]).includes(event)) {
    throw new ApiError(400, '입력한 내용을 다시 확인해 주세요.', { event: `event는 ${EVENTS.join(', ')} 중 하나여야 해요.` });
  }
  const status = await transitionSlot(user, id, event as ManagerEvent, flags, { reason: optionalString(body, 'reason', 200) });
  return { id, status };
});
