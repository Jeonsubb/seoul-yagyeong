import { api, limitPublicRead } from '@/lib/api/http';
import { eventsByIds, eventsFeed } from '@/lib/services/api-public';
import { parseEventIds } from '@/lib/services/queries';

/**
 * GET /api/v1/events            오늘 밤과 이번 주(7일 이내)의 확정 콘텐츠
 * GET /api/v1/events?ids=a,b,c  찜 목록용: 주어진 id의 공개 콘텐츠(끝난 일정 포함, 최대 50개)
 */
export const GET = api(async (req) => {
  await limitPublicRead();
  const ids = req.nextUrl.searchParams.get('ids');
  return ids === null ? eventsFeed() : eventsByIds(parseEventIds(ids));
});
