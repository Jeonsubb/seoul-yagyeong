// 밤 도장판의 서버 쪽 조회: 다음 갈 곳과 동네 순위. 도장 자체는 기기에만 있고 서버는 모른다.

import { prisma } from '../db';
import { districtBoard, pickNext, walkMinutes, type DistrictScore } from '../domain/trail';
import type { Locale } from '../i18n/config';
import { toEventItem, type EventItem } from './events';
import { loadRuns } from './outcomes';
import { getPublicEvents, latestSnapshots } from './queries';

export type NextEvent = EventItem & { distanceM: number; walkMin: number };

export interface NextPlaces {
  fromPlace: string;
  near: NextEvent[];
  far: NextEvent[];
  later: NextEvent[];
}

/** 종류별로 넘기는 최대 개수. 기기에서 이미 도장을 찍은 곳을 빼고 보여 주므로 넉넉히 넘긴다. */
export const NEXT_TAKE = { near: 8, far: 6, later: 6 } as const;

/** "다음 갈 곳"의 출발점: 공개된 일정(확정·운영완료·정산완료)이고 수락된 지원서가 있는 슬롯. 아니면 null. */
export async function findTrailOrigin(fromSlotId: string) {
  if (!/^[a-z0-9]{10,40}$/i.test(fromSlotId)) return null;
  const from = await prisma.slot.findFirst({
    where: { id: fromSlotId, status: { in: ['CONFIRMED', 'COMPLETED', 'SETTLED'] }, place: { status: 'PUBLISHED' } },
    select: { id: true, place: { select: { name: true, lat: true, lng: true } }, applications: { where: { status: 'ACCEPTED' }, take: 1, select: { title: true } } },
  });
  if (!from || !from.applications[0]) return null;
  return from;
}

/**
 * 방금 다녀온 슬롯에서 이어 갈 만한 오늘 밤 콘텐츠.
 * 주소의 슬롯 id만 쓰고 아무것도 저장하지 않는다. 공개된 일정이 아니면 null.
 */
export async function nextEvents(fromSlotId: string, now = new Date(), locale: Locale = 'ko'): Promise<NextPlaces | null> {
  const from = await findTrailOrigin(fromSlotId);
  if (!from) return null;
  const slots = await getPublicEvents(now);
  const live = await latestSnapshots(slots.map((s) => s.place.hotspotCd ?? ''), now);
  const events = slots.map((s) => toEventItem(s, now, live, locale));
  const picks = pickNext({ slotId: from.id, lat: from.place.lat, lng: from.place.lng }, events);
  // 기기에서 이미 도장을 찍은 곳을 빼고 보여 주므로 넉넉히 넘긴다.
  const take = (list: (EventItem & { distanceM: number })[], n: number) => list.slice(0, n).map((e) => ({ ...e, walkMin: walkMinutes(e.distanceM) }));
  return { fromPlace: from.place.name, near: take(picks.near, NEXT_TAKE.near), far: take(picks.far, NEXT_TAKE.far), later: take(picks.later, NEXT_TAKE.later) };
}

/** 동네 순위에 넣는 기간(일) */
export const BOARD_DAYS = 7;

/**
 * 최근 7일의 동네(자치구) 순위. 개인이 아니라 동네 단위로만 센다.
 * 호스트의 현장 인원과 대조된 운영(현장 기록이 있고 방문 확인이 현장 인원을 넘지 않음)의 방문 확인만 센다.
 * 순위가 걸려도 가짜 방문 확인으로 올릴 수 없게 하려는 것이고, 심사용 누적과 같은 기준이다.
 * 실제 운영의 집계가 있으면 그것만 보여 주고, 없을 때만 예시 운영의 집계를 "예시"로 보여 준다. 둘을 섞지 않는다.
 */
export async function weeklyDistrictBoard(now = new Date()): Promise<{ board: DistrictScore[]; sample: boolean }> {
  const runs = await loadRuns({ startAt: { gte: new Date(now.getTime() - BOARD_DAYS * 86400000) } });
  const verified = runs.filter((r) => r.record.outcome?.headcount != null && r.record.checkins.length <= r.record.outcome.headcount);
  const rows = (sample: boolean) => verified.filter((r) => r.sample === sample).map((r) => ({ district: r.district, placeName: r.placeName, checkins: r.record.checkins.length }));
  const real = districtBoard(rows(false));
  return real.length ? { board: real, sample: false } : { board: districtBoard(rows(true)), sample: true };
}
