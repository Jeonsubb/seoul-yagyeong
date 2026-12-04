import { api, readJson, requireUser, validate } from '@/lib/api/http';
import { reportSales } from '@/lib/services/slots';
import { salesSchema } from '@/lib/validation';

/** POST /api/v1/operator/slots/{id}/sales  수익 배분 자리의 매출을 신고한다. 정산 전까지는 다시 신고할 수 있다. */
export const POST = api<{ id: string }>(async (req, { id }) => {
  const user = await requireUser(req);
  const { salesAmount } = validate(salesSchema, await readJson(req));
  // 돌려주는 값: 신고한 매출과 거점 몫, 플랫폼 수수료, 셀러에게 남는 금액(원)
  return reportSales(user, id, salesAmount);
});
