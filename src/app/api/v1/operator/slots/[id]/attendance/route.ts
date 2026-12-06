import { api, limit, readJson, requireUser, validate } from '@/lib/api/http';
import { arriveAtSlot, reconfirmAttendance } from '@/lib/services/run-safety';
import { attendanceSchema } from '@/lib/validation';

/**
 * POST /api/v1/operator/slots/{id}/attendance  확정된 셀러의 출석을 남긴다.
 * action이 RECONFIRM이면 참석 확인(시작 24시간 전부터), ARRIVE면 현장 도착 확인(시작 2시간 전부터 끝날 때까지).
 * 도착 확인은 안전 점검 항목을 모두 확인했다는 safetyChecked: true가 있어야 한다.
 */
export const POST = api<{ id: string }>(async (req, { id }) => {
  const user = await requireUser(req);
  await limit('write', user.id);
  const input = validate(attendanceSchema, await readJson(req));
  return input.action === 'RECONFIRM' ? reconfirmAttendance(user, id) : arriveAtSlot(user, id, input.safetyChecked);
});
