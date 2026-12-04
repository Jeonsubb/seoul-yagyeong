import { api, notFound, requireUser } from '@/lib/api/http';
import { readVerificationFile } from '@/lib/services/verifications';

/**
 * GET /api/v1/verifications/{id}/file  확인용 서류 이미지(image/webp).
 * 올린 사람과 운영자만 볼 수 있다. 권한이 없으면 있는지 없는지도 알려 주지 않는다(404). 캐시하지 않는다.
 */
export const GET = api<{ id: string }>(async (req, { id }) => {
  const user = await requireUser(req);
  const buf = await readVerificationFile(user, id);
  if (!buf) throw notFound();
  return new Response(new Uint8Array(buf), { headers: { 'content-type': 'image/webp', 'cache-control': 'private, no-store', 'x-content-type-options': 'nosniff' } });
});
