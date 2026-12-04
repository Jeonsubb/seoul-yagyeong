import { api, requireManager } from '@/lib/api/http';
import { manageHome } from '@/lib/services/api-manage';

/** GET /api/v1/manage/home  관리 홈: 지금 할 일과 내 자리 */
export const GET = api(async (req) => {
  const { user, kind, flags } = await requireManager(req);
  return manageHome(user, kind, flags);
});
