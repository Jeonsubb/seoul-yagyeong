// JSON API(/api/v1)의 셀러용 조회. 웹 화면과 같은 조회 함수(./operator)의 결과를 값으로 정리한다.

import type { Application } from '@prisma/client';
import { canWithdrawApplication, type Actor, type Flags } from '../domain/permissions';
import { attendanceState, safetyItems } from '../domain/run-safety';
import { settlementShape, slotShape, rulesShape } from './api-shapes';
import { loadOperatorHome, loadSlotForApply, searchRecruitingSlots, type OperatorHome, type SlotSearchQuery } from './operator';
import { weatherAlertsFor } from './run-safety';
import { DAMAGE_TERMS_TEXT, DAMAGE_TERMS_VERSION, rulesText, syncSlotStatuses } from './slots';

/** 지원서 */
export function applicationShape(a: Application) {
  return {
    id: a.id,
    slotId: a.slotId,
    status: a.status,
    contentType: a.contentType,
    title: a.title,
    intro: a.intro,
    plan: a.plan,
    portfolioUrl: a.portfolioUrl,
    targetAges: a.targetAges,
    decidedAt: a.decidedAt,
    decisionNote: a.decisionNote,
    /** 출석 기록: 참석 확인, 현장 도착 확인, 호스트가 남긴 노쇼 표시 */
    reconfirmedAt: a.reconfirmedAt,
    arrivedAt: a.arrivedAt,
    noShowAt: a.noShowAt,
    isSample: a.isSample,
    createdAt: a.createdAt,
  };
}

/** 모집 중인 슬롯 검색. filters는 실제로 적용된 조건이다(모르는 값은 null). */
export async function slotSearch(q: SlotSearchQuery, flags: Flags, now = new Date()) {
  await syncSlotStatuses(now).catch(() => undefined);
  const { filters, slots } = await searchRecruitingSlots(q, flags, now);
  return {
    filters: { type: filters.type || null, gu: filters.gu || null, from: filters.from || null, to: filters.to || null, fee: filters.fee || null, cat: filters.cat || null },
    slots: slots.map((s) => ({
      ...slotShape(s, s.place),
      applicantCount: s._count.applications,
      place: { id: s.place.id, name: s.place.name, district: s.place.district, category: s.place.category, isSample: s.place.isSample },
    })),
  };
}

/** 슬롯 상세: 조건, 거점과 운영 근거, 동의할 규칙 원문, 내 지원서, 지원할 수 있는지와 안 되는 이유. 볼 수 없는 슬롯이면 null. */
export async function slotDetail(id: string, user: Actor | null, flags: Flags, now = new Date()) {
  await syncSlotStatuses(now).catch(() => undefined);
  const v = await loadSlotForApply(id, user, flags, now);
  if (!v) return null;
  const { slot, mine, profile, perm } = v;
  const { place } = slot;
  const accepted = mine?.status === 'ACCEPTED' ? mine : null;
  const alerts = await weatherAlertsFor([{ id: slot.id, startAt: slot.startAt, endAt: slot.endAt, status: slot.status, hotspotCd: place.hotspotCd }], now);
  return {
    slot: { ...slotShape(slot, place), applicantCount: slot._count.applications, allowedTypesEnabled: v.allowed },
    /** 운영 시간에 걸친 비·눈·한파 예보(실제 수집 예보가 있을 때만). 확정됐고 24시간 안에 시작하는 슬롯에만 있다 */
    weatherAlert: alerts.get(slot.id) ?? null,
    /**
     * 내가 확정된 셀러일 때의 출석: state는 지금 할 일(RECONFIRM_DUE 참석 확인, ARRIVE_DUE 도착 확인 …),
     * safetyItems는 도착 확인을 하면서 점검할 항목, emergencyContact는 현장 비상 연락처다. 그 밖에는 null
     */
    attendance: accepted ? { state: attendanceState(accepted, slot, now), safetyItems: safetyItems(accepted.contentType), emergencyContact: place.emergencyContact } : null,
    place: {
      id: place.id,
      kind: place.kind,
      category: place.category,
      name: place.name,
      district: place.district,
      address: place.address,
      lat: place.lat,
      lng: place.lng,
      isSample: place.isSample,
      /** 이 자리에서 셀러를 받을 수 있는 근거와, 그 서류가 운영자에게 확인됐는지 */
      permitBasis: place.permitBasis,
      permitVerified: v.permitOk,
      rules: rulesShape(place),
    },
    /** 지원하면서 동의하는 글. 지원 시점의 rulesText가 동의 기록으로 남는다 */
    terms: { rulesText: rulesText(place), extraTerms: place.kind === 'PRIVATE_SPACE' ? `[${DAMAGE_TERMS_VERSION}] ${DAMAGE_TERMS_TEXT}` : null },
    viewer: { loggedIn: !!user, hasProfile: !!profile, portfolioUrl: profile?.portfolioUrl ?? null },
    myApplication: mine ? applicationShape(mine) : null,
    canApply: perm.ok,
    cannotApplyReason: perm.ok ? null : perm.reason,
  };
}

type HomeApp = OperatorHome['apps'][number];

/** 셀러의 "내 활동". 지원서 묶음은 웹 화면과 같은 기준으로 나눈다. */
export async function operatorHome(user: Actor & { isSample: boolean }, now = new Date()) {
  await syncSlotStatuses().catch(() => undefined);
  const h = await loadOperatorHome(user);
  const alerts = await weatherAlertsFor(h.upcoming.map((a) => ({ id: a.slot.id, startAt: a.slot.startAt, endAt: a.slot.endAt, status: a.slot.status, hotspotCd: a.slot.place.hotspotCd })), now);
  const item = (a: HomeApp) => ({
    ...applicationShape(a),
    canWithdraw: canWithdrawApplication(user, a, a.slot.status).ok,
    /** 확정된 일정의 출석 상태와 도착 확인 때 점검할 항목, 현장 비상 연락처. 확정되지 않은 지원서는 null */
    attendance: a.status === 'ACCEPTED' ? { state: attendanceState(a, a.slot, now), safetyItems: safetyItems(a.contentType), emergencyContact: a.slot.place.emergencyContact } : null,
    /** 운영 시간에 걸친 비·눈·한파 예보. 확정됐고 24시간 안에 시작하는 일정에만 있다 */
    weatherAlert: alerts.get(a.slot.id) ?? null,
    slot: slotShape(a.slot, a.slot.place),
    place: { id: a.slot.place.id, name: a.slot.place.name, district: a.slot.place.district, isSample: a.slot.place.isSample },
    settlement: settlementShape(a.slot.settlement),
    /** 내가 이 자리에 리뷰를 남겼는가 */
    reviewed: a.slot.reviews.length > 0,
  });
  return {
    profile: h.profile
      ? { displayName: h.profile.displayName, bio: h.profile.bio, contentTypes: h.profile.contentTypes, region: h.profile.region, portfolioUrl: h.profile.portfolioUrl, isSample: h.profile.isSample }
      : null,
    /** 거점에게 받은 별점 평균과 개수 */
    rating: h.rating,
    /** 지난 운영의 누적 성과. 호스트가 심사 화면에서 보는 것과 같은 수치다. sample이 true면 예시 운영의 집계다 */
    outcome: { sample: user.isSample, summary: h.mySummary },
    /** 확정됐고 아직 끝나지 않은 일정(가까운 순) */
    upcoming: h.upcoming.map(item),
    /** 수익 배분 자리 중 운영이 끝나고 정산 전인 것: 매출을 신고한다(다시 신고할 수 있다) */
    toReportSales: h.toReport.map(item),
    /** 운영이 끝났고 아직 리뷰를 남기지 않은 자리 */
    toReview: h.toReview.map(item),
    /** 지원서 전체(최근 60건): pending은 결과를 기다리는 것, past는 그 밖의 것 */
    applications: { pending: h.pendingApps.map(item), past: h.pastApps.map(item) },
    receivedReviews: h.received.map((r) => ({ id: r.id, slotId: r.slotId, rating: r.rating, comment: r.comment, createdAt: r.createdAt, isSample: r.isSample, placeName: r.slot.place.name, slotTitle: r.slot.title })),
  };
}
