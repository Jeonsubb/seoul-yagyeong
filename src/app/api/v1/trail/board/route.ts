import { api, limitPublicRead } from '@/lib/api/http';
import { trailBoard } from '@/lib/services/api-public';

/** GET /api/v1/trail/board  최근 7일의 동네(자치구) 순위 */
export const GET = api(async () => {
  await limitPublicRead();
  return trailBoard();
});
