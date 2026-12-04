import { NextResponse, type NextRequest } from 'next/server';
import { getLocale } from '@/lib/i18n';
import { clientIp, hit, LIMITS } from '@/lib/rate-limit';
import { toEventItem } from '@/lib/services/events';
import { getPublicEventsByIds, latestSnapshots, parseEventIds } from '@/lib/services/queries';

export const dynamic = 'force-dynamic';

/** 찜 목록 화면용: 주어진 id의 공개 콘텐츠만 돌려준다(최대 50개). */
export async function GET(req: NextRequest) {
  const r = hit(`api:${await clientIp()}`, LIMITS.api.limit, LIMITS.api.windowMs);
  if (!r.ok) return NextResponse.json({ error: '요청이 너무 많아요.' }, { status: 429, headers: { 'Retry-After': String(r.retryAfterSec) } });

  const ids = parseEventIds(req.nextUrl.searchParams.get('ids'));
  if (ids.length === 0) return NextResponse.json({ events: [] });

  const now = new Date();
  const locale = await getLocale();
  const slots = await getPublicEventsByIds(ids);
  const live = await latestSnapshots(slots.map((s) => s.place.hotspotCd ?? ''), now);
  return NextResponse.json({ events: slots.map((s) => toEventItem(s, now, live, locale)) }, { headers: { 'Cache-Control': 'no-store' } });
}
