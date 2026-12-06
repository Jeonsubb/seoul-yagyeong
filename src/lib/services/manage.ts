// 거점 관리 화면의 조회: 관리 홈, 슬롯 심사 화면, 효과 리포트.
// 웹 화면(src/app/manage)과 JSON API(/api/v1/manage)가 같은 함수를 쓴다.

import type { Place } from '@prisma/client';
import { prisma } from '../db';
import { canManagePlace, type Actor, type Flags, type PlaceKindKey } from '../domain/permissions';
import type { LivingPopMeta } from '../collector/living-pop';
import { livingNightly } from '../domain/living-pop';
import { compareOperation, MIN_DAYS_FOR_CLAIM, nightlyStats } from '../domain/report';
import { checkinUrl } from '../qr';
import { addDaysKst, fromKst, kstDateStr, nightDayStr } from '../time';
import { ensureCheckinCode, operatorSummaries, overlappingSlotCount, placeRuns, slotRunSummary, summarizeByType } from './outcomes';
import { getDataStamp } from './queries';
import { verifiedIds } from './verifications';

/** 관리 홈: 내 자리와 슬롯 상태별 개수, 지금 할 일(심사할 슬롯, 리뷰·정산이 남은 슬롯). 운영자는 모든 자리를 본다. */
export async function loadManageHome(user: { id: string; role: Actor['role'] }, kind: PlaceKindKey) {
  const isAdmin = user.role === 'ADMIN';
  const places = await prisma.place.findMany({
    where: isAdmin ? {} : { ownerId: user.id, kind },
    include: { _count: { select: { slots: true } }, slots: { select: { status: true } } },
    orderBy: { createdAt: 'asc' },
  });
  // 지금 할 일: 심사할 슬롯을 먼저(가까운 일정순), 그다음 리뷰·정산이 남은 슬롯(최근 종료순)
  const todoInclude = {
    place: { select: { name: true, isSample: true } },
    _count: { select: { applications: { where: { status: 'SUBMITTED' as const } } } },
    reviews: { where: { direction: 'PLACE_TO_OPERATOR' as const } },
  };
  const placeWhere = isAdmin ? {} : { ownerId: user.id, kind };
  const [reviewing, completed] = await Promise.all([
    prisma.slot.findMany({ where: { place: placeWhere, status: 'REVIEWING' }, include: todoInclude, orderBy: { startAt: 'asc' }, take: 12 }),
    prisma.slot.findMany({ where: { place: placeWhere, status: 'COMPLETED' }, include: todoInclude, orderBy: { startAt: 'desc' }, take: 8 }),
  ]);
  const todo = [...reviewing, ...completed].slice(0, 12);
  const tonight = await loadTonightRuns(placeWhere);
  return { isAdmin, places, todo, tonight };
}

/** 오늘 밤 구간(그 밤의 18시부터 다음 날 6시까지)을 1시간씩 나눈 칸 수 */
export const NIGHT_HOURS = 12;

/**
 * 오늘 밤 내 자리의 운영: 오늘 밤 구간에 걸친 확정(또는 끝난) 슬롯과 슬롯별 방문 확인 수,
 * 구간 전체의 시간대별 방문 확인 수(18시부터 1시간씩 12칸). 오늘 밤 운영이 없으면 다음 확정 일정 하나를 함께 돌려준다.
 */
export async function loadTonightRuns(placeWhere: object, now = new Date()) {
  const day = nightDayStr(now);
  const from = fromKst(day, '18:00')!;
  const to = fromKst(addDaysKst(day, 1), '06:00')!;
  const slots = await prisma.slot.findMany({
    where: { place: placeWhere, status: { in: ['CONFIRMED', 'COMPLETED', 'SETTLED'] }, startAt: { lt: to }, endAt: { gt: from } },
    include: {
      place: { select: { id: true, name: true, isSample: true, hotspotCd: true } },
      checkins: { select: { createdAt: true } },
      applications: { where: { status: 'ACCEPTED' }, take: 1, select: { reconfirmedAt: true, arrivedAt: true, noShowAt: true } },
    },
    orderBy: { startAt: 'asc' },
  });
  const hourly = Array.from({ length: NIGHT_HOURS }, () => 0);
  for (const s of slots)
    for (const c of s.checkins) {
      const i = Math.floor((c.createdAt.getTime() - from.getTime()) / 3_600_000);
      if (i >= 0 && i < NIGHT_HOURS) hourly[i]++;
    }
  const next = slots.length
    ? null
    : await prisma.slot.findFirst({
        where: { place: placeWhere, status: 'CONFIRMED', startAt: { gte: to } },
        include: { place: { select: { id: true, name: true, isSample: true, hotspotCd: true } }, applications: { where: { status: 'ACCEPTED' }, take: 1, select: { reconfirmedAt: true, arrivedAt: true, noShowAt: true } } },
        orderBy: { startAt: 'asc' },
      });
  return { from, to, slots, hourly, next };
}

/** 내가 관리할 수 있는 자리를 사진과 함께 불러온다. 없으면 NOT_FOUND, 내 자리가 아니면 FORBIDDEN. */
export async function findManagedPlace(user: Actor, placeId: string, flags: Flags) {
  const place = await prisma.place.findUnique({ where: { id: placeId }, include: { photos: { orderBy: { sortOrder: 'asc' } } } });
  if (!place) return { status: 'NOT_FOUND' as const };
  if (!canManagePlace(user, place, flags).ok) return { status: 'FORBIDDEN' as const };
  return { status: 'OK' as const, place };
}

/** 자리의 슬롯 목록(최근 일정부터 150개)과 지원 건수 */
export async function listPlaceSlots(placeId: string) {
  return prisma.slot.findMany({ where: { placeId }, include: { _count: { select: { applications: true } } }, orderBy: { startAt: 'desc' }, take: 150 });
}

/**
 * 슬롯 심사 화면에 필요한 모든 것: 슬롯과 지원서, 지원자 비교에 쓸 이력, 방문 확인 주소와 성과 요약, 겹치는 슬롯 수.
 * 슬롯이 없으면 NOT_FOUND, 내가 관리할 수 없는 자리의 슬롯이면 FORBIDDEN.
 * 확정된 뒤에 처음 열면 방문 확인 코드를 만든다.
 */
export async function loadManageSlot(user: Actor, id: string, flags: Flags) {
  const slot = await prisma.slot.findUnique({
    where: { id },
    include: {
      place: true,
      settlement: true,
      outcome: true,
      reviews: { include: { author: { select: { name: true } } } },
      agreements: { where: { stage: 'CONFIRM' }, include: { user: { select: { name: true, role: true } } }, orderBy: { agreedAt: 'asc' } },
      applications: { include: { operator: { select: { id: true, name: true, operatorProfile: true } } }, orderBy: { createdAt: 'asc' } },
    },
  });
  if (!slot) return { status: 'NOT_FOUND' as const };
  if (!canManagePlace(user, slot.place, flags).ok) return { status: 'FORBIDDEN' as const };

  const isSample = slot.isSample || slot.place.isSample;
  const accepted = slot.applications.find((a) => a.status === 'ACCEPTED');
  const ran = slot.status === 'COMPLETED' || slot.status === 'SETTLED';
  const hasCheckin = !!accepted && (slot.status === 'CONFIRMED' || ran);
  const comparing = slot.status === 'RECRUITING' || slot.status === 'REVIEWING';

  // 지원자 비교에 쓸 이력: 받은 리뷰 평균과 지난 운영의 성과.
  // 성과는 이 슬롯과 같은 종류(예시/실제)의 운영만 센다. 예시 계정의 수치가 실제 심사에 섞이지 않게 하려는 것이다.
  const operatorIds = slot.applications.map((a) => a.operatorId);
  const [ratings, history, overlap, checkinCode, runSummary] = await Promise.all([
    prisma.review.groupBy({ by: ['targetId'], where: { targetId: { in: operatorIds }, direction: 'PLACE_TO_OPERATOR' }, _avg: { rating: true }, _count: true }),
    comparing ? operatorSummaries(operatorIds, isSample) : null,
    slot.status === 'CANCELLED' ? 0 : overlappingSlotCount(slot.placeId, slot.startAt, slot.endAt, slot.id),
    hasCheckin ? ensureCheckinCode(slot.id) : null,
    hasCheckin ? slotRunSummary(slot.id) : null,
  ]);
  // 서류가 확인된 지원자
  const [bizOk, foodOk] = await Promise.all([verifiedIds('OPERATOR_BUSINESS', operatorIds), verifiedIds('OPERATOR_FOOD', operatorIds)]);
  const ratingBy = new Map(ratings.map((r) => [r.targetId, { avg: r._avg.rating ? Math.round(r._avg.rating * 10) / 10 : null, count: r._count }]));
  const checkinLink = checkinCode ? checkinUrl(checkinCode) : null;

  const candidates = slot.applications.filter((a) => a.status === 'SUBMITTED');
  const others = slot.applications.filter((a) => a.status !== 'SUBMITTED' && a.status !== 'ACCEPTED');
  const myReview = slot.reviews.find((r) => r.direction === 'PLACE_TO_OPERATOR');
  const theirReview = slot.reviews.find((r) => r.direction === 'OPERATOR_TO_PLACE');
  return { status: 'OK' as const, slot, isSample, accepted, ran, hasCheckin, comparing, ratingBy, history, overlap, checkinCode, checkinLink, runSummary, bizOk, foodOk, candidates, others, myReview, theirReview };
}

export type ManageSlotView = Extract<Awaited<ReturnType<typeof loadManageSlot>>, { status: 'OK' }>;

/**
 * 서울 생활인구(행정동별)로 본 운영일과 비운영일. 거점의 행정동은 연결된 상권의 행정동 코드를 쓴다.
 * 연결된 상권이 없거나 받아 둔 생활인구가 없으면 null. 값은 실제 수집값(또는 샘플 스냅샷)이고 합성하지 않는다.
 */
export async function loadLivingComparison(trdarCd: string | null, since: Date, until: Date, opDates: Set<string>) {
  if (!trdarCd) return null;
  const [dong, metaRow] = await Promise.all([
    prisma.tradeArea.findUnique({ where: { trdarCd }, select: { dongCd: true, dongName: true, guName: true } }),
    prisma.dataMeta.findUnique({ where: { key: 'livingPop' } }),
  ]);
  const meta = (metaRow?.value as LivingPopMeta | undefined) ?? null;
  if (!dong || !meta) return null;
  const rows = await prisma.livingPop.findMany({
    where: { dongCd: dong.dongCd, date: { gte: kstDateStr(since), lte: kstDateStr(until) } },
    select: { date: true, hour: true, pop: true, pop2030: true },
  });
  const nightly = livingNightly(rows);
  const cmp = compareOperation(nightly, opDates);
  const share = (days: typeof nightly) => {
    const xs = days.map((d) => d.share2030).filter((v): v is number => v != null);
    return xs.length ? Math.round((xs.reduce((a, b) => a + b, 0) / xs.length) * 10) / 10 : null;
  };
  return {
    dong,
    mode: meta.mode,
    /** 받아 둔 마지막 날짜. 자료가 닷새쯤 늦게 올라와서 최근 며칠은 비어 있다 */
    lastDate: meta.lastDate,
    nightly,
    cmp,
    enough: cmp.op.days >= MIN_DAYS_FOR_CLAIM && cmp.nonOp.days >= MIN_DAYS_FOR_CLAIM,
    /** 야간 인구 가운데 20~39세의 비중(%): 운영일과 비운영일의 평균 */
    share2030: { op: share(nightly.filter((d) => opDates.has(d.date))), nonOp: share(nightly.filter((d) => !opDates.has(d.date))) },
  };
}

/** 리포트 기간(일). 모르는 값이면 28일. */
export function reportDays(raw: string | null | undefined): 14 | 28 | 56 {
  return raw === '14' ? 14 : raw === '56' ? 56 : 28;
}

/**
 * 효과 리포트: 콘텐츠 운영일과 비운영일의 야간 지표 비교, 운영별 성과, 분기 참고 지표.
 * demo가 true면 실제 수집값 대신 시연용 합성 시계열(DEMO)로 계산한다. 그 수치는 실제가 아니다.
 */
export async function loadPlaceReport(place: Pick<Place, 'id' | 'hotspotCd' | 'trdarCd'>, days: number, demo: boolean, now = new Date()) {
  const id = place.id;
  const since = new Date(now.getTime() - days * 86400000);

  const [hotspot, slots, stamp, liveCount, demoCount, runs] = await Promise.all([
    place.hotspotCd ? prisma.hotspot.findUnique({ where: { areaCd: place.hotspotCd } }) : null,
    prisma.slot.findMany({
      where: { placeId: id, status: { in: ['CONFIRMED', 'COMPLETED', 'SETTLED'] }, startAt: { gte: since, lte: now } },
      include: { applications: { where: { status: 'ACCEPTED' }, take: 1, include: { operator: { select: { name: true, operatorProfile: { select: { displayName: true } } } } } } },
      orderBy: { startAt: 'desc' },
    }),
    getDataStamp(),
    place.hotspotCd ? prisma.hotspotSnapshot.count({ where: { areaCd: place.hotspotCd, source: 'LIVE', observedAt: { gte: since } } }) : 0,
    place.hotspotCd ? prisma.hotspotSnapshot.count({ where: { areaCd: place.hotspotCd, source: 'DEMO', observedAt: { gte: since } } }) : 0,
    // 운영별 성과: 현장 기록과 방문 확인
    placeRuns(id, since),
  ]);
  const runBy = new Map(runs.map((r) => [r.slotId, r.summary]));
  const byType = summarizeByType(runs);

  const points = place.hotspotCd
    ? await prisma.hotspotSnapshot.findMany({
        where: { areaCd: place.hotspotCd, source: demo ? 'DEMO' : 'LIVE', observedAt: { gte: since, lte: now } },
        select: { observedAt: true, popMin: true, popMax: true, payCnt: true, payAmtMin: true, payAmtMax: true },
        orderBy: { observedAt: 'asc' },
      })
    : [];
  const nightly = nightlyStats(points);
  const opDates = new Set(slots.map((s) => kstDateStr(s.startAt)));
  const cmp = compareOperation(nightly, opDates);
  const enough = cmp.op.days >= MIN_DAYS_FOR_CLAIM && cmp.nonOp.days >= MIN_DAYS_FOR_CLAIM;

  // 분기 참고 지표 (운영일/비운영일을 구분할 수 없는 값)
  const quarter = stamp.quarterly?.quarter;
  const [area, flpop, sales] = place.trdarCd && quarter
    ? await Promise.all([
        prisma.tradeArea.findUnique({ where: { trdarCd: place.trdarCd } }),
        prisma.tradeAreaFlpop.findFirst({ where: { trdarCd: place.trdarCd, quarter } }),
        prisma.tradeAreaSales.aggregate({ where: { trdarCd: place.trdarCd, quarter }, _sum: { amount: true, amt1721: true, amt2124: true } }),
      ])
    : [null, null, null];
  const nightSales = (sales?._sum.amt1721 ?? 0) + (sales?._sum.amt2124 ?? 0);
  const living = await loadLivingComparison(place.trdarCd, since, now, opDates);
  return { since, hotspot, slots, stamp, liveCount, demoCount, runs, runBy, byType, nightly, opDates, cmp, enough, quarter, area, flpop, sales, nightSales, living };
}
