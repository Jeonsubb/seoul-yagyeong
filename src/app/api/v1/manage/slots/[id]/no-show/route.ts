import { api, limit, readJson, requireManager, validate } from '@/lib/api/http';
import { markNoShow } from '@/lib/services/run-safety';
import { noShowSchema } from '@/lib/validation';

/**
 * POST /api/v1/manage/slots/{id}/no-show  확정된 셀러를 노쇼로 기록하거나(noShow: true) 기록을 지운다(false).
 * 시작하고 30분이 지났는데 도착 확인이 없을 때만 기록할 수 있다.
 */
export const POST = api<{ id: string }>(async (req, { id }) => {
  const { user, flags } = await requireManager(req);
  await limit('write', user.id);
  const { noShow } = validate(noShowSchema, await readJson(req));
  return markNoShow(user, id, noShow, flags);
});
