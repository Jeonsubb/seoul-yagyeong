import { api, requireManager } from '@/lib/api/http';
import { manageSlot } from '@/lib/services/api-manage';

/** GET /api/v1/manage/slots/{id}  슬롯 심사 화면: 지원자 비교, 확정된 셀러, 방문 확인, 성과, 정산 */
export const GET = api<{ id: string }>(async (req, { id }) => {
  const { user, flags } = await requireManager(req);
  return manageSlot(user, id, flags);
});
