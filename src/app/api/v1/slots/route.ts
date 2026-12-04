import { api, limitPublicRead } from '@/lib/api/http';
import { getFlags } from '@/lib/flags';
import { slotSearch } from '@/lib/services/api-operator';

/** GET /api/v1/slots?type=&gu=&from=&to=&fee=&cat=  모집 중인 슬롯 검색. 로그인 없이도 볼 수 있다. */
export const GET = api(async (req) => {
  await limitPublicRead();
  const sp = req.nextUrl.searchParams;
  return slotSearch({ type: sp.get('type'), gu: sp.get('gu'), from: sp.get('from'), to: sp.get('to'), fee: sp.get('fee'), cat: sp.get('cat') }, getFlags());
});
