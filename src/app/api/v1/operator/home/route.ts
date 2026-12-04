import { api, requireRole } from '@/lib/api/http';
import { operatorHome } from '@/lib/services/api-operator';

/** GET /api/v1/operator/home  셀러의 "내 활동" */
export const GET = api(async (req) => operatorHome(await requireRole(req, ['OPERATOR'])));
