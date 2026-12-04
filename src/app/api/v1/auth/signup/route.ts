import { api, ApiError, limit, ok, readJson, validate } from '@/lib/api/http';
import { issueSession } from '@/lib/auth/session';
import { getFlags } from '@/lib/flags';
import { registerUser } from '@/lib/services/accounts';
import { signupSchema } from '@/lib/validation';

/**
 * POST /api/v1/auth/signup  가입하고 바로 로그인한다(토큰을 돌려준다).
 * 셀러는 바로 쓸 수 있고(ACTIVE), 호스트는 운영자 승인 전까지 PENDING이다.
 */
export const POST = api(async (req) => {
  await limit('signup');
  const input = validate(signupSchema, await readJson(req));
  const created = await registerUser(input, getFlags());
  if (!created.ok) throw new ApiError(created.status, created.message, created.fieldErrors);
  const { token, expiresAt } = await issueSession(created.user.id, req.headers.get('user-agent'));
  return ok({ token, expiresAt, user: created.user }, 201);
});
