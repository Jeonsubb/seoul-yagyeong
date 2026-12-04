import { api, requireManager } from '@/lib/api/http';
import { manageReport } from '@/lib/services/api-manage';
import { reportDays } from '@/lib/services/manage';

/** GET /api/v1/manage/places/{id}/report?days=14|28|56&demo=1  효과 리포트 */
export const GET = api<{ id: string }>(async (req, { id }) => {
  const { user, flags } = await requireManager(req);
  const sp = req.nextUrl.searchParams;
  return manageReport(user, id, flags, { days: reportDays(sp.get('days')), demo: sp.get('demo') === '1' });
});
