import { api, assertTrustedOrigin, limit, ok, optionalUser, readJson, validate } from '@/lib/api/http';
import { fileAbuseReport } from '@/lib/services/accounts';
import { abuseSchema } from '@/lib/validation';

/** POST /api/v1/reports  신고 접수. 로그인하지 않아도 할 수 있고, IP 기준으로 횟수를 제한한다. */
export const POST = api(async (req) => {
  await assertTrustedOrigin(req);
  await limit('abuse');
  const input = validate(abuseSchema, await readJson(req));
  const report = await fileAbuseReport(input, (await optionalUser())?.id ?? null);
  return ok({ id: report.id, status: report.status }, 201);
});
