// JSON API(/api/v1)의 시민용 조회. 로그인 없이 볼 수 있는 것만 다룬다.
// 판정(오늘 밤 구간, 추천, 방문 확인 가능 시간, 다음 갈 곳, 점수 구간)은 웹 화면과 같은 domain·services 함수를 쓰고,
// 여기서는 그 결과를 값(키·숫자·시각)으로 정리한다.

import { prisma } from '../db';
import { DISTRICTS, isDistrict } from '../districts';
import { CONTENT_TYPES, isContentTypeEnabled, type ContentTypeKey } from '../domain/content-types';
import { AGE_BANDS, DEFAULT_PLACE_SHARE_PCT, MAX_PLACE_SHARE_PCT, PLATFORM_FEE_PCT, type AgeBandKey } from '../domain/fees';
import { CHECKIN_CLOSES_AFTER_MIN, CHECKIN_OPENS_BEFORE_MIN, checkinWindow } from '../domain/outcome';
import type { Flags } from '../domain/permissions';
import { categoriesFor, PLACE_CATEGORIES } from '../domain/place-categories';
import {
  industryCategory,
  LIVE_MIN_SAMPLES,
  SCORE_CATEGORIES,
  scoreBand,
  WEIGHT_GAP,
  WEIGHT_SUPPLY,
  type ScoreCategory,
  type ScoreComponents,
} from '../domain/score';
import type { SlotStatusKey } from '../domain/slot-status';
import { classifyTonight, type TonightBucket } from '../domain/tonight';
import { pickNext, walkMinutes } from '../domain/trail';
import { VERIFICATION_KINDS } from '../domain/verification';
import { env } from '../env';
import { MAX_PHOTOS_PER_PLACE } from '../upload';
import { liveShape, photoShape, rulesShape, slotShape, type LiveShape } from './api-shapes';
import { markRecommended, toEventItem, type EventItem } from './events';
import { findCheckinTarget } from './outcomes';
import { getDataStamp, getPublicEvents, getPublicEventsByIds, latestSnapshots, ratingSummary, type LiveStatus, type PublicEvent } from './queries';
import { shopsOfPlace } from './coupons';
import { weatherAlertsFor } from './run-safety';
import { syncSlotStatuses } from './slots';
import { BOARD_DAYS, findTrailOrigin, NEXT_TAKE, weeklyDistrictBoard } from './trail';

// ── 오늘 밤 콘텐츠 ──

export interface EventShape {
  id: string;
  /** 시민에게 보이는 콘텐츠 이름(수락된 지원서의 제목) */
  title: string;
  typeKey: ContentTypeKey;
  intro: string;
  /** 셀러 활동명. 없으면 null */
  operatorName: string | null;
  /** 추천 연령대. 비어 있으면 전 연령 */
  ages: AgeBandKey[];
  startAt: string;
  endAt: string;
  status: SlotStatusKey;
  /** NOW 진행 중, SOON 오늘 밤 시작, WEEK 7일 이내, null 끝났거나 그보다 먼 일정 */
  bucket: TonightBucket | null;
  isSample: boolean;
  sample: boolean;
  place: { id: string; name: string; district: string; address: string; lat: number; lng: number; isSample: boolean };
  live: LiveShape | null;
  recommended: boolean;
  /** 추천 이유의 사전 키(event.recommend.quiet | event.recommend.notCrowded) */
  recommendReasonKey: string | null;
}

function eventShape(slot: PublicEvent, item: EventItem, live: Map<string, LiveStatus>): EventShape {
  const app = slot.applications[0];
  return {
    id: slot.id,
    title: item.title,
    typeKey: item.typeKey,
    intro: item.intro,
    operatorName: app ? (app.operator.operatorProfile?.displayName ?? app.operator.name) : null,
    ages: item.ages,
    startAt: slot.startAt.toISOString(),
    endAt: slot.endAt.toISOString(),
    status: slot.status,
    bucket: item.bucket,
    isSample: slot.isSample,
    sample: item.isSample,
    place: { id: slot.place.id, name: slot.place.name, district: slot.place.district, address: slot.place.address, lat: slot.place.lat, lng: slot.place.lng, isSample: slot.place.isSample },
    live: liveShape(slot.place.hotspotCd ? live.get(slot.place.hotspotCd) : undefined),
    recommended: item.recommended,
    recommendReasonKey: item.recommendKey ?? null,
  };
}

/** 슬롯 → 콘텐츠. 구간 분류와 추천은 웹의 "오늘 밤" 화면과 같은 함수로 판정한다. */
async function eventShapes(slots: PublicEvent[], now: Date, recommend: boolean): Promise<{ events: EventShape[]; live: Map<string, LiveStatus> }> {
  const live = await latestSnapshots(slots.map((s) => s.place.hotspotCd ?? ''), now);
  const items = slots.map((s) => toEventItem(s, now, live));
  if (recommend) markRecommended(items);
  return { events: slots.map((s, i) => eventShape(s, items[i], live)), live };
}

/** 오늘 밤과 이번 주(7일 이내)의 확정 콘텐츠. 시작 시각순. */
export async function eventsFeed(now = new Date()) {
  // 수집기가 꺼져 있어도 끝난 일정이 "진행 중"으로 남지 않게 여기서도 상태를 맞춘다(웹 첫 화면과 같다).
  await syncSlotStatuses(now).catch(() => undefined);
  const { events, live } = await eventShapes(await getPublicEvents(now), now, true);
  const count = (b: TonightBucket) => events.filter((e) => e.bucket === b).length;
  // 화면 머리의 날씨 한 줄: 실제 수집값이 있으면 그것을, 없으면 아무 스냅샷이나 쓴다.
  const any = [...live.values()].find((l) => l.source === 'LIVE' && !l.stale) ?? [...live.values()][0];
  return {
    now,
    counts: { NOW: count('NOW'), SOON: count('SOON'), WEEK: count('WEEK') },
    weather: any ? { temp: any.snapshot.temp, sky: any.snapshot.skyStatus, precptType: any.snapshot.precptType, source: any.source, stale: any.stale, observedAt: any.snapshot.observedAt } : null,
    events,
  };
}

/** 찜 목록용: 주어진 id의 공개 콘텐츠. 끝난 일정도 포함한다(bucket이 null). */
export async function eventsByIds(ids: string[], now = new Date()) {
  const { events } = await eventShapes(await getPublicEventsByIds(ids), now, false);
  return { now, events };
}

/** 콘텐츠 상세. 공개된 일정이 아니면 null. */
export async function eventDetail(id: string, now = new Date()) {
  const slot = await prisma.slot.findFirst({
    where: { id, status: { in: ['CONFIRMED', 'COMPLETED', 'SETTLED'] }, place: { status: 'PUBLISHED' } },
    include: {
      place: true,
      applications: { where: { status: 'ACCEPTED' }, take: 1, include: { operator: { select: { id: true, name: true, operatorProfile: { select: { displayName: true } } } } } },
    },
  });
  const app = slot?.applications[0];
  if (!slot || !app) return null;
  const [liveMap, operatorRating, alerts, shops] = await Promise.all([
    latestSnapshots(slot.place.hotspotCd ? [slot.place.hotspotCd] : [], now),
    ratingSummary(app.operatorId, 'PLACE_TO_OPERATOR'),
    weatherAlertsFor([{ id: slot.id, startAt: slot.startAt, endAt: slot.endAt, status: slot.status, hotspotCd: slot.place.hotspotCd }], now),
    shopsOfPlace(slot.placeId),
  ]);
  const { place } = slot;
  return {
    id: slot.id,
    title: app.title,
    typeKey: app.contentType,
    intro: app.intro,
    portfolioUrl: app.portfolioUrl,
    ages: app.targetAges,
    startAt: slot.startAt,
    endAt: slot.endAt,
    status: slot.status,
    bucket: classifyTonight(now, slot),
    ended: slot.endAt.getTime() <= now.getTime(),
    /** 비·눈이 올 때의 계획(PROCEED 그대로, POSTPONE 미룸, CANCEL 취소). 정하지 않았으면 null */
    rainPlan: slot.rainPlan,
    /** 운영 시간에 걸친 비·눈·한파 예보(실제 수집 예보가 있을 때만). 24시간 안에 시작하는 일정에만 있다 */
    weatherAlert: alerts.get(slot.id) ?? null,
    isSample: slot.isSample,
    sample: slot.isSample || place.isSample,
    operatorId: app.operatorId,
    operatorName: app.operator.operatorProfile?.displayName ?? app.operator.name,
    operatorRating,
    place: { id: place.id, name: place.name, district: place.district, address: place.address, lat: place.lat, lng: place.lng, isSample: place.isSample, rules: rulesShape(place) },
    live: liveShape(place.hotspotCd ? liveMap.get(place.hotspotCd) : undefined),
    /** 이 거점의 참여 상점: 현장 QR로 도장을 찍으면 이 가운데 한 곳의 쿠폰으로 바꿀 수 있다 */
    shops,
  };
}

// ── 거점 소개 ──

/** 거점의 공개 화면. 공개 상태가 아니거나 꺼져 있는 2단계 공간이면 null. */
export async function placePage(id: string, flags: Flags, now = new Date()) {
  const place = await prisma.place.findUnique({
    where: { id },
    include: {
      photos: { orderBy: { sortOrder: 'asc' } },
      owner: { select: { organization: true } },
      slots: {
        where: { status: 'RECRUITING', applyDeadline: { gt: now } },
        orderBy: { startAt: 'asc' },
        take: 10,
        include: { _count: { select: { applications: true } } },
      },
    },
  });
  if (!place || place.status !== 'PUBLISHED' || (place.kind === 'PRIVATE_SPACE' && !flags.privateSpaces)) return null;

  const [liveMap, ownerRating, reviews, score] = await Promise.all([
    latestSnapshots(place.hotspotCd ? [place.hotspotCd] : [], now),
    ratingSummary(place.ownerId, 'OPERATOR_TO_PLACE'),
    prisma.review.findMany({
      where: { direction: 'OPERATOR_TO_PLACE', slot: { placeId: id } },
      orderBy: { createdAt: 'desc' },
      take: 5,
      include: { author: { select: { operatorProfile: { select: { displayName: true } }, name: true } } },
    }),
    place.trdarCd ? prisma.nightScore.findUnique({ where: { trdarCd_category: { trdarCd: place.trdarCd, category: 'ALL' } } }) : null,
  ]);
  return {
    id: place.id,
    kind: place.kind,
    category: place.category,
    name: place.name,
    organization: place.owner.organization,
    description: place.description,
    address: place.address,
    district: place.district,
    lat: place.lat,
    lng: place.lng,
    isSample: place.isSample,
    photos: place.photos.map(photoShape),
    rules: rulesShape(place),
    live: liveShape(place.hotspotCd ? liveMap.get(place.hotspotCd) : undefined),
    // 야간 입지 점수(전체 업종). 상세는 /score/{trdarCd}
    nightScore: score && place.trdarCd ? { trdarCd: place.trdarCd, score: score.score, band: scoreBand(score.score) } : null,
    rating: {
      // 이 거점에 달린 최근 리뷰 5개의 평균과, 호스트가 받은 전체 리뷰의 평균
      recentAvg: reviews.length ? Math.round((reviews.reduce((t, r) => t + r.rating, 0) / reviews.length) * 10) / 10 : null,
      recentCount: reviews.length,
      ownerAvg: ownerRating.avg,
      ownerCount: ownerRating.count,
    },
    reviews: reviews.map((r) => ({ id: r.id, rating: r.rating, comment: r.comment, authorName: r.author.operatorProfile?.displayName ?? r.author.name, createdAt: r.createdAt, isSample: r.isSample })),
    openSlots: place.slots.map((s) => ({ ...slotShape(s, place), applicantCount: s._count.applications })),
  };
}

// ── 방문 확인 ──

/** 방문 확인 화면에 필요한 값: 대상과, 지금 받을 수 있는지. 코드가 맞지 않으면 null. 여는 것만으로는 아무것도 기록하지 않는다. */
export async function checkinInfo(code: string, now = new Date()) {
  const target = await findCheckinTarget(code);
  if (!target) return null;
  const { slot, sample } = target;
  const win = checkinWindow({ status: slot.status, startAt: slot.startAt, endAt: slot.endAt, sample }, now);
  const shops = await shopsOfPlace(slot.placeId);
  return {
    slotId: slot.id,
    title: target.title,
    typeKey: target.contentType,
    startAt: slot.startAt,
    endAt: slot.endAt,
    status: slot.status,
    isSample: slot.isSample,
    sample,
    place: { name: slot.place.name, district: slot.place.district, lat: slot.place.lat, lng: slot.place.lng, isSample: slot.place.isSample },
    open: win.ok,
    /** 받지 않는 이유(CANCELLED | NOT_CONFIRMED | TOO_EARLY | CLOSED). 문구는 사전의 checkin.window.{코드} */
    closedCode: win.ok ? null : win.code,
    /** 방문 확인 뒤에 쿠폰으로 바꿀 수 있는 참여 상점(POST /checkins/{code}/coupon) */
    shops,
  };
}

// ── 밤 도장판 ──

/** 방금 다녀온 슬롯에서 이어 갈 곳. 고르는 규칙(pickNext)과 개수는 웹 도장판과 같다. 공개된 일정이 아니면 null. */
export async function trailNext(fromSlotId: string, now = new Date()) {
  const from = await findTrailOrigin(fromSlotId);
  if (!from) return null;
  const { events } = await eventShapes(await getPublicEvents(now), now, false);
  const picks = pickNext(
    { slotId: from.id, lat: from.place.lat, lng: from.place.lng },
    events.map((e) => ({ id: e.id, lat: e.place.lat, lng: e.place.lng, bucket: e.bucket, startAt: e.startAt, event: e })),
  );
  const take = (list: { event: EventShape; distanceM: number }[], n: number) => list.slice(0, n).map((p) => ({ ...p.event, distanceM: p.distanceM, walkMin: walkMinutes(p.distanceM) }));
  return {
    from: { slotId: from.id, title: from.applications[0].title, placeName: from.place.name, lat: from.place.lat, lng: from.place.lng },
    near: take(picks.near, NEXT_TAKE.near),
    far: take(picks.far, NEXT_TAKE.far),
    later: take(picks.later, NEXT_TAKE.later),
  };
}

/** 최근 7일의 동네 순위. sample이 true면 실제 집계가 없어 예시 운영의 집계를 보여 주는 것이다. */
export async function trailBoard(now = new Date()) {
  await syncSlotStatuses(now).catch(() => undefined);
  const { board, sample } = await weeklyDistrictBoard(now);
  return { days: BOARD_DAYS, sample, board };
}

// ── 야간 입지 점수 ──

const scoreCategoryOf = (v: string | null | undefined): ScoreCategory => (SCORE_CATEGORIES.some((c) => c.key === v) ? (v as ScoreCategory) : 'ALL');
/** 지도에 그리는 원의 반지름(m). 넓이가 상권 면적에 비례한다(경계가 아니라 근사 표시). */
const circleRadiusM = (areaSqm: number) => Math.round(Math.max(60, Math.sqrt(areaSqm / Math.PI)));

/** 점수 지도와 순위. gu가 자치구 이름이 아니면 서울 전체, category를 모르면 전체 업종으로 본다. */
export async function scoreOverview(q: { gu?: string | null; category?: string | null; includeWeak?: boolean }) {
  const category = scoreCategoryOf(q.category);
  const gu = isDistrict(q.gu) ? q.gu : null;
  const includeWeak = !!q.includeWeak;
  const [scores, areas] = await Promise.all([
    prisma.nightScore.findMany({ where: { category }, select: { trdarCd: true, score: true, components: true } }),
    prisma.tradeArea.findMany({ where: gu ? { guName: gu } : undefined }),
  ]);
  const areaBy = new Map(areas.map((a) => [a.trdarCd, a]));
  const points = [];
  for (const s of scores) {
    const a = areaBy.get(s.trdarCd);
    if (!a) continue;
    const f = (s.components as unknown as ScoreComponents).flags;
    points.push({
      trdarCd: a.trdarCd,
      name: a.name,
      gu: a.guName,
      type: a.typeName,
      lat: a.lat,
      lng: a.lng,
      areaSqm: a.areaSqm,
      radiusM: circleRadiusM(a.areaSqm),
      score: s.score,
      band: scoreBand(s.score),
      /** 매출 데이터가 없거나 표본 점포가 적다. 순위에서는 빼고 지도에는 그린다 */
      weak: f.noSales || f.lowSample,
    });
  }
  const ranked = points.filter((p) => includeWeak || !p.weak).sort((a, b) => b.score - a.score);
  return { category, gu, includeWeak, rankedCount: ranked.length, top: ranked.slice(0, 20), points };
}

const HOUR_BANDS = ['00-06', '06-11', '11-14', '14-17', '17-21', '21-24'] as const;

/** 상권 점수 상세: 구성 요소별 수치와 시간대별 비중. 상권이 없으면 null. */
export async function scoreDetail(trdarCd: string, categoryRaw?: string | null) {
  if (!/^\d{5,10}$/.test(trdarCd)) return null;
  const category = scoreCategoryOf(categoryRaw);
  const [area, row] = await Promise.all([
    prisma.tradeArea.findUnique({ where: { trdarCd } }),
    prisma.nightScore.findUnique({ where: { trdarCd_category: { trdarCd, category } } }),
  ]);
  if (!area) return null;
  const areaShape = { trdarCd: area.trdarCd, name: area.name, gu: area.guName, dong: area.dongName, type: area.typeName, lat: area.lat, lng: area.lng, areaSqm: area.areaSqm, radiusM: circleRadiusM(area.areaSqm) };
  // 유동인구 데이터가 없는 상권은 점수를 계산하지 못한다.
  if (!row) return { area: areaShape, category, scored: false as const };

  const [flpop, sales] = await Promise.all([
    prisma.tradeAreaFlpop.findFirst({ where: { trdarCd, quarter: row.quarter } }),
    prisma.tradeAreaSales.findMany({ where: { trdarCd, quarter: row.quarter } }),
  ]);
  const inCat = sales.filter((s) => category === 'ALL' || industryCategory(s.industryCd) === category);
  const sumAmt = (k: 'amt0006' | 'amt0611' | 'amt1114' | 'amt1417' | 'amt1721' | 'amt2124') => inCat.reduce((t, s) => t + s[k], 0);
  const amtBands = [sumAmt('amt0006'), sumAmt('amt0611'), sumAmt('amt1114'), sumAmt('amt1417'), sumAmt('amt1721'), sumAmt('amt2124')];
  const popBands = flpop ? [flpop.tz0006, flpop.tz0611, flpop.tz1114, flpop.tz1417, flpop.tz1721, flpop.tz2124] : [];
  const sharePct = (arr: number[]) => {
    const total = arr.reduce((a, b) => a + b, 0);
    return total > 0 ? arr.map((v) => Math.round((v / total) * 1000) / 10) : null;
  };
  return {
    area: areaShape,
    category,
    scored: true as const,
    score: row.score,
    baseScore: row.baseScore,
    liveAdj: row.liveAdj,
    band: scoreBand(row.score),
    quarter: row.quarter,
    computedAt: row.computedAt,
    /** 구성 요소별 원값·백분위(demand, supply, gap, shortage, base, live, topNightIndustries, flags) */
    components: row.components as unknown as ScoreComponents,
    /** 하루 전체에서 차지하는 비중(%). 구간 길이가 달라 시간당 값은 아니다. 데이터가 없으면 null */
    hourly: { bands: HOUR_BANDS, popSharePct: sharePct(popBands), salesSharePct: sharePct(amtBands) },
    formula: { weightSupply: WEIGHT_SUPPLY, weightGap: WEIGHT_GAP, liveMinSamples: LIVE_MIN_SAMPLES },
  };
}

// ── 앱 설정값 ──

/** 앱이 화면을 그릴 때 필요한 설정값과 데이터 기준 시각 */
export async function appMeta(flags: Flags, now = new Date()) {
  const stamp = await getDataStamp();
  return {
    serverTime: now,
    /** 공공데이터 기준: quarterly(상권 분기 데이터), realtime(실시간 수집), scores(점수 계산). mode가 SAMPLE이면 저장된 샘플이다 */
    dataStamp: stamp,
    flags,
    contentTypes: CONTENT_TYPES.map((c) => ({ key: c.key, enabled: isContentTypeEnabled(c.key, flags) })),
    placeCategories: PLACE_CATEGORIES.map((c) => {
      const kind = categoriesFor('PRIVATE_SPACE').includes(c.key) ? ('PRIVATE_SPACE' as const) : ('HUB' as const);
      return { key: c.key, kind, enabled: kind === 'HUB' || flags.privateSpaces };
    }),
    ageBands: AGE_BANDS.map((a) => a.key),
    scoreCategories: SCORE_CATEGORIES.map((c) => c.key),
    districts: DISTRICTS,
    fees: { platformFeePct: PLATFORM_FEE_PCT, maxPlaceSharePct: MAX_PLACE_SHARE_PCT, defaultPlaceSharePct: DEFAULT_PLACE_SHARE_PCT },
    checkin: { opensBeforeMin: CHECKIN_OPENS_BEFORE_MIN, closesAfterMin: CHECKIN_CLOSES_AFTER_MIN },
    upload: { maxBytes: env.uploadMaxBytes, maxPhotosPerPlace: MAX_PHOTOS_PER_PLACE },
    verificationKinds: (Object.keys(VERIFICATION_KINDS) as (keyof typeof VERIFICATION_KINDS)[]).map((key) => ({ key, for: VERIFICATION_KINDS[key].for })),
  };
}
