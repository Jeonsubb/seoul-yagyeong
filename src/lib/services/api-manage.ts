// JSON API(/api/v1/manage)의 호스트용 조회. 웹 화면과 같은 조회 함수(./manage)의 결과를 값으로 정리한다.

import { canCreatePlace, type Actor, type Flags, type PlaceKindKey } from '../domain/permissions';
import { MIN_DAYS_FOR_CLAIM } from '../domain/report';
import { attendanceState, canMarkNoShow } from '../domain/run-safety';
import { checkSlotEvent, type SlotEvent, type SlotStatusKey } from '../domain/slot-status';
import { applicationShape } from './api-operator';
import { photoShape, rulesShape, settlementShape, slotShape } from './api-shapes';
import { findManagedPlace, listPlaceSlots, loadManageHome, loadManageSlot, loadPlaceReport, type ManageSlotView } from './manage';
import { manageShops, slotCouponCounts } from './coupons';
import { reliabilityOf, weatherAlertsFor } from './run-safety';
import { ServiceError, rulesText, syncSlotStatuses } from './slots';
import { verificationsOf } from './verifications';

const STATUSES: SlotStatusKey[] = ['RECRUITING', 'REVIEWING', 'CONFIRMED', 'COMPLETED', 'SETTLED', 'CANCELLED'];

/** 관리 홈: 지금 할 일과 내 자리 */
export async function manageHome(user: Actor, kind: PlaceKindKey, flags: Flags, now = new Date()) {
  await syncSlotStatuses().catch(() => undefined);
  const { places, todo, tonight } = await loadManageHome(user, kind);
  const runs = [...tonight.slots, ...(tonight.next ? [tonight.next] : [])];
  const alerts = await weatherAlertsFor(runs.map((s) => ({ id: s.id, startAt: s.startAt, endAt: s.endAt, status: s.status, hotspotCd: s.place.hotspotCd })), now);
  /** 확정된 셀러의 출석 상태와 날씨 경고, 우천 계획 */
  const safety = (s: (typeof runs)[number]) => ({ attendance: s.applications[0] ? attendanceState(s.applications[0], s, now) : null, weatherAlert: alerts.get(s.id) ?? null, rainPlan: s.rainPlan });
  return {
    kind,
    /** PENDING이면 승인 대기라 자리를 등록할 수 없다 */
    accountStatus: user.status,
    canCreatePlace: canCreatePlace(user, kind, flags).ok,
    todo: todo.map((s) => ({
      slotId: s.id,
      title: s.title,
      status: s.status,
      startAt: s.startAt,
      endAt: s.endAt,
      isSample: s.isSample,
      sample: s.isSample || s.place.isSample,
      placeName: s.place.name,
      /** REVIEW_APPLICANTS 지원자 심사, REVIEW_AND_SETTLE 리뷰와 정산, SETTLE 정산만 남음 */
      task: s.status === 'REVIEWING' ? ('REVIEW_APPLICANTS' as const) : s.reviews.length ? ('SETTLE' as const) : ('REVIEW_AND_SETTLE' as const),
      /** 접수 상태의 지원서 수 */
      applicantCount: s._count.applications,
    })),
    /**
     * 오늘 밤 내 자리의 운영. hourly는 from(그 밤 18시)부터 1시간씩 12칸의 방문 확인 수이고,
     * 오늘 밤 운영이 없으면 next에 다음 확정 일정 하나가 온다. sample은 예시 자리·예시 일정이 섞였다는 뜻이다.
     */
    tonight: {
      from: tonight.from,
      to: tonight.to,
      checkins: tonight.hourly.reduce((a, b) => a + b, 0),
      hourly: tonight.hourly,
      sample: tonight.slots.some((s) => s.isSample || s.place.isSample),
      slots: tonight.slots.map((s) => ({
        slotId: s.id,
        title: s.title,
        status: s.status,
        startAt: s.startAt,
        endAt: s.endAt,
        placeId: s.place.id,
        placeName: s.place.name,
        checkins: s.checkins.length,
        sample: s.isSample || s.place.isSample,
        /** attendance: 확정된 셀러의 출석 상태, weatherAlert: 운영 시간의 비·눈·한파 예보(없으면 null), rainPlan: 우천 계획 */
        ...safety(s),
      })),
      next: tonight.next
        ? { slotId: tonight.next.id, title: tonight.next.title, startAt: tonight.next.startAt, endAt: tonight.next.endAt, placeName: tonight.next.place.name, sample: tonight.next.isSample || tonight.next.place.isSample, ...safety(tonight.next) }
        : null,
    },
    places: places.map((p) => ({
      id: p.id,
      kind: p.kind,
      category: p.category,
      status: p.status,
      name: p.name,
      district: p.district,
      address: p.address,
      isSample: p.isSample,
      slotCount: p._count.slots,
      slotCounts: Object.fromEntries(STATUSES.map((st) => [st, p.slots.filter((s) => s.status === st).length])) as Record<SlotStatusKey, number>,
    })),
  };
}

async function ownedPlace(user: Actor, placeId: string, flags: Flags) {
  const r = await findManagedPlace(user, placeId, flags);
  if (r.status === 'NOT_FOUND') throw new ServiceError('자리를 찾을 수 없어요.', 404);
  if (r.status === 'FORBIDDEN') throw new ServiceError('내가 등록한 자리만 관리할 수 있어요.', 403);
  return r.place;
}

/** 내 자리 상세: 등록 정보(수정 화면의 기본값), 사진, 서류 상태, 슬롯 목록 */
export async function managePlace(user: Actor, placeId: string, flags: Flags) {
  const place = await ownedPlace(user, placeId, flags);
  await syncSlotStatuses().catch(() => undefined);
  const [slots, verifications, shops] = await Promise.all([listPlaceSlots(placeId), verificationsOf(placeId, ['PLACE_PERMIT', 'PLACE_KITCHEN']), manageShops(placeId)]);
  return {
    place: {
      id: place.id,
      kind: place.kind,
      category: place.category,
      /** PUBLISHED 공개, HIDDEN 신고 처리로 숨김(시민·셀러 화면에 나오지 않는다) */
      status: place.status,
      name: place.name,
      description: place.description,
      address: place.address,
      district: place.district,
      lat: place.lat,
      lng: place.lng,
      rules: rulesShape(place),
      /** 현장 비상 연락처. 확정된 셀러에게만 보인다 */
      emergencyContact: place.emergencyContact,
      permitBasis: place.permitBasis,
      kitchenReady: place.kitchenReady,
      kitchenNote: place.kitchenNote,
      /** 좌표로 자동 연결된 공공데이터: 상권 코드와 실시간 장소 코드. 없으면 null */
      trdarCd: place.trdarCd,
      hotspotCd: place.hotspotCd,
      daytimeBusiness: place.daytimeBusiness,
      landlordConsent: place.landlordConsent,
      depositAmount: place.depositAmount,
      isSample: place.isSample,
      photos: place.photos.map(photoShape),
    },
    /** 서류 확인 상태(PLACE_PERMIT 운영 근거, PLACE_KITCHEN 음식 가능). 낸 적이 없는 종류는 키가 없다 */
    verifications,
    /** 참여 상점(쿠폰을 주는 골목 가게): 사용 확인 번호(pin), 쿠폰을 받는지(active), 발급·사용 쿠폰 수 */
    shops,
    slots: slots.map((s) => ({ ...slotShape(s, place), applicantCount: s._count.applications })),
  };
}

type SlotApp = ManageSlotView['slot']['applications'][number];

const MANAGER_EVENTS: Exclude<SlotEvent, 'CONFIRM' | 'SETTLE'>[] = ['CLOSE_RECRUITING', 'REOPEN', 'COMPLETE', 'CANCEL'];

/** 슬롯 심사 화면: 지원자 비교, 확정된 셀러, 동의 기록, 방문 확인, 성과, 리뷰, 정산 */
export async function manageSlot(user: Actor, slotId: string, flags: Flags, now = new Date()) {
  await syncSlotStatuses(now).catch(() => undefined);
  const v = await loadManageSlot(user, slotId, flags);
  if (v.status === 'NOT_FOUND') throw new ServiceError('슬롯을 찾을 수 없어요.', 404);
  if (v.status === 'FORBIDDEN') throw new ServiceError('내가 등록한 자리만 관리할 수 있어요.', 403);
  const { slot, accepted } = v;
  const { place, settlement } = slot;
  const [alerts, reliable, coupons] = await Promise.all([
    weatherAlertsFor([{ id: slot.id, startAt: slot.startAt, endAt: slot.endAt, status: slot.status, hotspotCd: place.hotspotCd }], now),
    // 출석 기록도 성과와 같이 이 슬롯과 같은 종류(예시/실제)의 운영만 센다
    reliabilityOf(slot.applications.map((a) => a.operatorId), v.isSample, now),
    slotCouponCounts(slot.id),
  ]);

  const applicant = (a: SlotApp) => ({
    ...applicationShape(a),
    operatorId: a.operatorId,
    operatorName: a.operator.operatorProfile?.displayName ?? a.operator.name,
    operatorBio: a.operator.operatorProfile?.bio ?? null,
    /** 거점들에게 받은 별점. 리뷰가 없으면 avg가 null */
    rating: v.ratingBy.get(a.operatorId) ?? { avg: null, count: 0 },
    /** 운영자가 서류를 확인했는가: 사업자등록, 영업신고 */
    verified: { business: v.bizOk.has(a.operatorId), food: v.foodOk.has(a.operatorId) },
    /** 지난 운영의 누적 성과. 모집중·심사중일 때만 있고, 이 슬롯과 같은 종류(예시/실제)의 운영만 센다 */
    history: v.history?.get(a.operatorId) ?? null,
    /** 출석 기록: 끝난 운영 수(runs)와 그 가운데 노쇼 수(noShows) */
    reliability: reliable.get(a.operatorId) ?? { runs: 0, noShows: 0 },
  });
  const review = (r: ManageSlotView['myReview']) => (r ? { id: r.id, rating: r.rating, comment: r.comment, authorName: r.author.name, isSample: r.isSample, createdAt: r.createdAt } : null);
  const awaitingSalesReport = slot.feeType === 'REVENUE_SHARE' && settlement?.salesAmount == null;

  return {
    slot: slotShape(slot, place),
    place: { id: place.id, name: place.name, district: place.district, address: place.address, isSample: place.isSample, rules: rulesShape(place), rulesText: rulesText(place) },
    /** 지금 할 수 있는 상태 변경(POST /manage/slots/{id}/events의 event) */
    availableEvents: MANAGER_EVENTS.filter((e) => checkSlotEvent(slot, e, { now }).ok),
    /** 같은 거점에서 시간이 겹치고 취소되지 않은 다른 슬롯의 수 */
    overlapCount: v.overlap,
    /** 지원서를 수락할 수 있는 상태인가(심사중일 때만). 거절은 모집중에도 할 수 있다 */
    canAccept: slot.status === 'REVIEWING',
    candidates: v.candidates.map(applicant),
    accepted: accepted ? applicant(accepted) : null,
    /** 확정된 셀러의 출석: 지금 상태와, 노쇼로 기록할 수 있는지(POST /manage/slots/{id}/no-show). 확정 전이면 null */
    attendance: accepted ? { state: attendanceState(accepted, slot, now), canMarkNoShow: canMarkNoShow(accepted, slot, now) } : null,
    /** 운영 시간에 걸친 비·눈·한파 예보(실제 수집 예보가 있을 때만) */
    weatherAlert: alerts.get(slot.id) ?? null,
    /** 거절됐거나 지원을 취소한 지원서 */
    others: v.others.map(applicant),
    /** 확정 시점의 운영 규칙 동의 기록과 그때의 규칙 원문 */
    agreements: slot.agreements.map((ag) => ({ userName: ag.user.name, role: ag.user.role, agreedAt: ag.agreedAt })),
    agreementText: slot.agreements[0]?.textSnapshot ?? null,
    /** 방문 확인: QR로 만들 주소와 지금까지의 건수. 확정 전이면 null */
    checkin: v.checkinLink && v.checkinCode && v.runSummary ? { code: v.checkinCode, url: v.checkinLink, count: v.runSummary.checkins } : null,
    /** 이 밤의 성과 요약(방문 확인과 현장 기록으로 계산). 확정 전이면 null */
    runSummary: v.runSummary,
    /** 이 슬롯의 방문 확인으로 발급한 골목 상점 쿠폰 수와 가게에서 사용한 수 */
    coupons,
    /** 호스트가 적은 현장 기록. 운영이 끝난 뒤에 PUT /manage/slots/{id}/outcome으로 적는다 */
    outcome: slot.outcome ? { headcount: slot.outcome.headcount, merchantReaction: slot.outcome.merchantReaction, complaintCount: slot.outcome.complaintCount, updatedAt: slot.outcome.updatedAt } : null,
    canRecordOutcome: v.ran,
    reviews: { mine: review(v.myReview), theirs: review(v.theirReview), canWrite: v.ran && !v.myReview && !!accepted },
    settlement: settlementShape(settlement),
    /** 수익 배분 자리인데 셀러가 아직 매출을 신고하지 않았다(신고 전에는 정산할 수 없다) */
    awaitingSalesReport: v.ran && awaitingSalesReport,
    canSettle: checkSlotEvent(slot, 'SETTLE', { now }).ok && !awaitingSalesReport,
  };
}

/** 효과 리포트. days는 14·28·56, demo는 시연용 합성 시계열로 보기(실제 값 아님). */
export async function manageReport(user: Actor, placeId: string, flags: Flags, q: { days: number; demo: boolean }, now = new Date()) {
  const place = await ownedPlace(user, placeId, flags);
  const r = await loadPlaceReport(place, q.days, q.demo, now);
  return {
    place: { id: place.id, name: place.name, isSample: place.isSample, hotspotCd: place.hotspotCd, trdarCd: place.trdarCd },
    days: q.days,
    since: r.since,
    until: now,
    /** true면 아래 nightly·comparison은 실제 수집값이 아니라 화면을 미리 보기 위한 합성 값이다 */
    demo: q.demo,
    /** 연결된 실시간 장소. 없으면 야간 지표 비교를 할 수 없다 */
    hotspot: r.hotspot ? { areaCd: r.hotspot.areaCd, name: r.hotspot.name } : null,
    /** 기간 안에 쌓인 스냅샷 수: 실제 수집(live)과 시연용 합성(demo) */
    snapshotCounts: { live: r.liveCount, demo: r.demoCount },
    /** 날짜별 야간(17~24시) 평균. operated는 그날 콘텐츠를 운영했는지 */
    nightly: r.nightly.map((d) => ({ ...d, operated: r.opDates.has(d.date) })),
    /** 운영일(op)과 비운영일(nonOp) 비교. caveats는 한국어 안내 문장이다 */
    comparison: r.cmp,
    /** 운영일과 비운영일이 각각 minDaysForClaim일 이상이라 비교를 말할 수 있는가 */
    enough: r.enough,
    minDaysForClaim: MIN_DAYS_FOR_CLAIM,
    /**
     * 서울 생활인구(OA-23016, 행정동별)로 본 운영일과 비운영일. 거점에 연결된 상권의 행정동 값이다.
     * 연결된 상권이 없거나 받아 둔 값이 없으면 null. demo와 상관없이 실제 수집값(source가 SAMPLE이면 샘플 스냅샷)만 쓴다.
     */
    livingPop: r.living
      ? {
          dong: { code: r.living.dong.dongCd, name: r.living.dong.dongName, gu: r.living.dong.guName },
          source: r.living.mode,
          /** 받아 둔 마지막 날짜(YYYY-MM-DD). 자료가 닷새쯤 늦게 올라온다 */
          lastDate: r.living.lastDate,
          /** 날짜별 야간(17~24시) 평균 생활인구. share2030은 20~39세 비중(%) */
          nightly: r.living.nightly.map((d) => ({ date: d.date, dow: d.dow, samples: d.samples, avgPop: d.avgPop, peakPop: d.peakPop, share2030: d.share2030, operated: r.opDates.has(d.date) })),
          comparison: r.living.cmp,
          enough: r.living.enough,
          share2030: r.living.share2030,
        }
      : null,
    /** 기간 안의 콘텐츠 운영 기록(최근순). summary는 운영이 끝난 것만 있다 */
    runs: r.slots.map((s) => {
      const a = s.applications[0];
      return {
        slotId: s.id,
        title: a?.title ?? s.title,
        contentType: a?.contentType ?? null,
        operatorName: a ? (a.operator.operatorProfile?.displayName ?? a.operator.name) : null,
        status: s.status,
        startAt: s.startAt,
        endAt: s.endAt,
        isSample: s.isSample,
        sample: s.isSample || place.isSample,
        summary: r.runBy.get(s.id) ?? null,
      };
    }),
    /** 콘텐츠 유형별 누적 성과 */
    byType: r.byType,
    /** 분기 참고 지표(상권 단위. 운영일과 비운영일을 구분할 수 없는 값). 연결된 상권이 없으면 null */
    quarterly:
      r.area && r.flpop
        ? {
            quarter: r.quarter ?? null,
            areaName: r.area.name,
            gu: r.area.guName,
            dong: r.area.dongName,
            areaSqm: r.area.areaSqm,
            nightPop: r.flpop.tz1721 + r.flpop.tz2124,
            totalPop: r.flpop.total,
            nightSales: r.nightSales,
            totalSales: r.sales?._sum.amount ?? null,
          }
        : null,
    dataStamp: r.stamp,
  };
}
