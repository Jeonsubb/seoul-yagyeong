import { api, ApiError, limit, readJson, requireManager, validate } from '@/lib/api/http';
import { decideApplication } from '@/lib/services/slots';
import { decisionSchema } from '@/lib/validation';

/**
 * POST /api/v1/manage/applications/{id}/decision  지원서를 수락하거나 거절한다.
 * 수락(accept)은 슬롯 확정이다. 운영 규칙을 확인했다는 agreeRules가 true여야 하고, 다른 접수 건은 함께 거절된다.
 */
export const POST = api<{ id: string }>(async (req, { id }) => {
  const { user, flags } = await requireManager(req);
  await limit('write', user.id);
  const body = await readJson(req);
  const decision = (body as { decision?: unknown } | null)?.decision;
  if (decision !== 'accept' && decision !== 'reject') {
    throw new ApiError(400, '입력한 내용을 다시 확인해 주세요.', { decision: 'decision은 accept 또는 reject여야 해요.' });
  }
  const { slotId } = await decideApplication(user, id, decision, validate(decisionSchema, body), flags);
  return { id, slotId, status: decision === 'accept' ? 'ACCEPTED' : 'REJECTED' };
});
