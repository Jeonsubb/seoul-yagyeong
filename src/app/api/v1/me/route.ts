import { api, requireUser } from '@/lib/api/http';
import { accountOverview } from '@/lib/services/accounts';

/** GET /api/v1/me  내 계정, 셀러 프로필과 서류 상태, 안 읽은 알림 수 */
export const GET = api(async (req) => accountOverview(await requireUser(req)));
