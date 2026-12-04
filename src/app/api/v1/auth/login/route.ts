import { api, ApiError, limit, readJson, validate } from '@/lib/api/http';
import { issueSession } from '@/lib/auth/session';
import { authenticate } from '@/lib/services/accounts';
import { loginSchema } from '@/lib/validation';

/**
 * POST /api/v1/auth/login  이메일과 비밀번호로 로그인하고 세션 토큰을 받는다.
 * 받은 토큰을 이후 요청의 Authorization: Bearer 헤더에 싣는다. 쿠키는 만들지 않는다.
 * 요청 제한은 웹 로그인과 같은 키를 쓴다(IP 전체, IP+이메일).
 */
export const POST = api(async (req) => {
  await limit('loginIp');
  const { email, password } = validate(loginSchema, await readJson(req));
  await limit('login', email);
  const auth = await authenticate(email, password);
  if (!auth.ok) throw new ApiError(auth.status, auth.message);
  const { token, expiresAt } = await issueSession(auth.user.id, req.headers.get('user-agent'));
  return { token, expiresAt, user: auth.user };
});
