import { api, limitPublicRead } from '@/lib/api/http';
import { getFlags } from '@/lib/flags';
import { appMeta } from '@/lib/services/api-public';

/** GET /api/v1/meta  데이터 기준 시각, 기능 플래그, 선택할 수 있는 유형과 자리 종류, 수수료 */
export const GET = api(async () => {
  await limitPublicRead();
  return appMeta(getFlags());
});
