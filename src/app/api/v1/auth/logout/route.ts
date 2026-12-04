import { api, assertTrustedOrigin } from '@/lib/api/http';
import { revokeCurrentSession } from '@/lib/auth/session';

/** POST /api/v1/auth/logout  지금 쓰는 세션을 지운다. 이미 만료된 토큰이어도 성공으로 답한다. */
export const POST = api(async (req) => {
  await assertTrustedOrigin(req);
  await revokeCurrentSession();
  return {};
});
