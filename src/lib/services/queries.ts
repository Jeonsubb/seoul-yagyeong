// 화면에서 공통으로 쓰는 조회 함수.

import type { HotspotSnapshot } from '@prisma/client';
import { prisma } from '../db';
import type { QuarterlyMeta, RealtimeMeta, ScoresMeta } from '../collector/store';

export interface DataStampInfo {
  quarterly: QuarterlyMeta | null;
  realtime: RealtimeMeta | null;
  scores: ScoresMeta | null;
}

export async function getDataStamp(): Promise<DataStampInfo> {
  const rows = await prisma.dataMeta.findMany({ where: { key: { in: ['quarterly', 'realtime', 'scores'] } } });
  const get = <T>(k: string) => (rows.find((r) => r.key === k)?.value as T | undefined) ?? null;
  return { quarterly: get<QuarterlyMeta>('quarterly'), realtime: get<RealtimeMeta>('realtime'), scores: get<ScoresMeta>('scores') };
}

/** 실시간 값으로 보기에는 오래된 스냅샷의 기준(분) */
export const STALE_AFTER_MIN = 90;

export interface LiveStatus {
  areaCd: string;
  hotspotName: string;
  snapshot: HotspotSnapshot;
  /** LIVE: 실제 수집, SAMPLE: 저장된 샘플 스냅샷 */
  source: 'LIVE' | 'SAMPLE';
  stale: boolean;
}

/**
 * 장소별 가장 최근 스냅샷. 실제 수집값(LIVE)을 우선하고, 없으면 샘플 스냅샷을 쓴다.
 * 시연용 합성 값(DEMO)은 절대 쓰지 않는다.
 */
export async function latestSnapshots(areaCds: string[], now = new Date()): Promise<Map<string, LiveStatus>> {
  const codes = [...new Set(areaCds.filter(Boolean))];
  const out = new Map<string, LiveStatus>();
  if (codes.length === 0) return out;
  const [hotspots, live, sample] = await Promise.all([
    prisma.hotspot.findMany({ where: { areaCd: { in: codes } } }),
    prisma.hotspotSnapshot.findMany({
      where: { areaCd: { in: codes }, source: 'LIVE' },
      orderBy: [{ areaCd: 'asc' }, { observedAt: 'desc' }],
      distinct: ['areaCd'],
    }),
    prisma.hotspotSnapshot.findMany({
      where: { areaCd: { in: codes }, source: 'SAMPLE' },
      orderBy: [{ areaCd: 'asc' }, { observedAt: 'desc' }],
      distinct: ['areaCd'],
    }),
  ]);
  const names = new Map(hotspots.map((h) => [h.areaCd, h.name]));
  for (const s of [...sample, ...live]) {
    out.set(s.areaCd, {
      areaCd: s.areaCd,
      hotspotName: names.get(s.areaCd) ?? s.areaCd,
      snapshot: s,
      source: s.source === 'LIVE' ? 'LIVE' : 'SAMPLE',
      stale: s.source !== 'LIVE' || now.getTime() - s.observedAt.getTime() > STALE_AFTER_MIN * 60000,
    });
  }
  return out;
}

/** 시민 화면용: 확정됐고 아직 끝나지 않은 7일 이내 일정 */
export async function getPublicEvents(now = new Date()) {
  return prisma.slot.findMany({
    where: {
      status: 'CONFIRMED',
      endAt: { gt: now },
      startAt: { lt: new Date(now.getTime() + 7 * 86400000) },
      place: { status: 'PUBLISHED' },
    },
    include: {
      place: { select: { id: true, name: true, district: true, address: true, lat: true, lng: true, hotspotCd: true, isSample: true, kind: true } },
      applications: {
        where: { status: 'ACCEPTED' },
        take: 1,
        include: { operator: { select: { id: true, name: true, operatorProfile: { select: { displayName: true } } } } },
      },
    },
    orderBy: { startAt: 'asc' },
    take: 200,
  });
}

export type PublicEvent = Awaited<ReturnType<typeof getPublicEvents>>[number];

/** 찜 목록용: 주어진 id 가운데 공개된 콘텐츠(확정·운영완료·정산완료)만. 끝난 일정도 포함한다. */
export async function getPublicEventsByIds(ids: string[]): Promise<PublicEvent[]> {
  if (ids.length === 0) return [];
  return prisma.slot.findMany({
    where: { id: { in: ids }, status: { in: ['CONFIRMED', 'COMPLETED', 'SETTLED'] }, place: { status: 'PUBLISHED' } },
    include: {
      place: { select: { id: true, name: true, district: true, address: true, lat: true, lng: true, hotspotCd: true, isSample: true, kind: true } },
      applications: {
        where: { status: 'ACCEPTED' },
        take: 1,
        include: { operator: { select: { id: true, name: true, operatorProfile: { select: { displayName: true } } } } },
      },
    },
    orderBy: { startAt: 'asc' },
  });
}

/** 주소로 받은 찜 id 목록을 거른다(형식이 맞는 것만, 최대 50개). */
export function parseEventIds(raw: string | null): string[] {
  return (raw ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter((s) => /^[a-z0-9]{10,40}$/.test(s))
    .slice(0, 50);
}

export async function unreadNotificationCount(userId: string): Promise<number> {
  return prisma.notification.count({ where: { userId, readAt: null } });
}

/** 리뷰 평균 별점 */
export async function ratingSummary(targetId: string, direction: 'OPERATOR_TO_PLACE' | 'PLACE_TO_OPERATOR') {
  const r = await prisma.review.aggregate({ where: { targetId, direction }, _avg: { rating: true }, _count: true });
  return { avg: r._avg.rating ? Math.round(r._avg.rating * 10) / 10 : null, count: r._count };
}
