import { api, limit, ok, readJson, requireUser, validate } from '@/lib/api/http';
import { getFlags } from '@/lib/flags';
import { applicationShape } from '@/lib/services/api-operator';
import { applyToSlot } from '@/lib/services/slots';
import { applicationSchema } from '@/lib/validation';

/** POST /api/v1/slots/{id}/applications  지원서를 낸다. agreeRules(운영 규칙 동의)가 true여야 한다. */
export const POST = api<{ id: string }>(async (req, { id }) => {
  const user = await requireUser(req);
  await limit('apply', user.id);
  const { agreeRules: _agree, ...input } = validate(applicationSchema, await readJson(req));
  return ok(applicationShape(await applyToSlot(user, id, input, getFlags())), 201);
});
