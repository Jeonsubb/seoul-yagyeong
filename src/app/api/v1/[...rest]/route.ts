import { api, notFound } from '@/lib/api/http';

// /api/v1 아래의 없는 경로: HTML 대신 JSON 봉투로 404를 돌려준다.
const handler = api<{ rest: string[] }>(async () => {
  throw notFound('없는 API 경로예요.');
});

export { handler as GET, handler as POST, handler as PUT, handler as PATCH, handler as DELETE };
