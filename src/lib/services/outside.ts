// 서울의 다른 밤(서울시 공공데이터의 문화행사·야경명소) 조회. 로그인 없이 본다.
// 이 플랫폼의 일정이 아니므로 응답에 출처(source, sources)와 수집 기준 시각(stamp)을 항상 함께 담는다.
import type { OutsideSpot } from '@prisma/client';
import { prisma } from '../db';
import { getMeta } from '../collector/store';
import type { OutsideMeta } from '../collector/outside';
import { OUTSIDE_SOURCE } from '../domain/outside';
import { nightDayStr } from '../time';

/** 오늘 밤 목록에 싣는 문화행사의 최대 수 */
const MAX_EVENTS = 60;

function listShape(s: OutsideSpot) {
  return {
    id: s.id,
    /** CULTURE_EVENT 서울시 문화행사 | NIGHT_VIEW 서울시 야경명소 */
    source: s.source,
    category: s.category,
    title: s.title,
    placeName: s.placeName,
    district: s.district,
    lat: s.lat,
    lng: s.lng,
    startDate: s.startDate,
    endDate: s.endDate,
    timeText: s.timeText,
    isFree: s.isFree,
    imageUrl: s.imageUrl,
    /** 원문 안내 페이지 */
    url: s.url,
    /** 인증키 없이 저장된 샘플 스냅샷에서 온 값이다 */
    sample: s.isSample,
  };
}

async function stampOf() {
  const meta = await getMeta<OutsideMeta>('outside');
  return meta ? { lastSuccessAt: meta.lastSuccessAt, mode: meta.mode } : null;
}

/** 오늘 밤(그 밤의 날짜에 기간이 걸치고 밤 시간이 있는) 문화행사와 야경명소 전체 */
export async function outsideFeed(now = new Date()) {
  const day = nightDayStr(now);
  const [events, spots, stamp] = await Promise.all([
    prisma.outsideSpot.findMany({
      where: { source: 'CULTURE_EVENT', nightOk: true, startDate: { lte: day }, endDate: { gte: day } },
      orderBy: [{ endDate: 'asc' }, { title: 'asc' }],
      take: MAX_EVENTS,
    }),
    prisma.outsideSpot.findMany({ where: { source: 'NIGHT_VIEW' }, orderBy: { title: 'asc' } }),
    stampOf(),
  ]);
  return { day, stamp, sources: OUTSIDE_SOURCE, events: events.map(listShape), spots: spots.map(listShape) };
}

/** 한 건의 자세한 정보. 없으면 null */
export async function outsideDetail(id: string) {
  const s = await prisma.outsideSpot.findUnique({ where: { id } });
  if (!s) return null;
  return {
    ...listShape(s),
    address: s.address,
    feeText: s.feeText,
    description: s.description,
    transit: s.transit,
    fetchedAt: s.fetchedAt,
    sourceInfo: OUTSIDE_SOURCE[s.source],
    stamp: await stampOf(),
  };
}
