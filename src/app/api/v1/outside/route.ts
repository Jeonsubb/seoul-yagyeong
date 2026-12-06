import { api, limitPublicRead } from '@/lib/api/http';
import { outsideFeed } from '@/lib/services/outside';

/** GET /api/v1/outside  서울의 다른 밤: 오늘 밤의 서울시 문화행사와 야경명소(공공데이터, 출처와 함께) */
export const GET = api(async () => {
  await limitPublicRead();
  return outsideFeed();
});
