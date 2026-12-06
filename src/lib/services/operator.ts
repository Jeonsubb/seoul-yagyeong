// 셀러 화면의 조회: 자리 찾기, 슬롯 상세(지원 가능 여부), 내 활동.
// 웹 화면(src/app/slots, src/app/operator)과 JSON API(/api/v1)가 같은 함수를 쓴다.

import type { Prisma } from '@prisma/client';
import { prisma } from '../db';
import { isDistrict } from '../districts';
import { isContentTypeEnabled, isContentTypeKey } from '../domain/content-types';
import { canApplyToSlot, type Actor, type Flags } from '../domain/permissions';
import { PLACE_CATEGORIES, type PlaceCategoryKey } from '../domain/place-categories';
import { addDaysKst, fromKst } from '../time';
import { operatorSummaries } from './outcomes';
import { ratingSummary } from './queries';
import { isVerified } from './verifications';

export interface SlotSearchQuery {
  type?: string | null;
  gu?: string | null;
  from?: string | null;
  to?: string | null;
  fee?: string | null;
  cat?: string | null;
}

/**
 * 모집 중인 슬롯 검색(유형·지역·날짜·비용·자리 종류). 모르는 값의 조건은 무시한다.
 * 날짜(from, to)는 한국 시각 기준의 YYYY-MM-DD이고 to는 그날 끝까지 포함한다. 돌려주는 filters는 실제로 적용된 조건이다.
 */
export async function searchRecruitingSlots(sp: SlotSearchQuery, flags: Flags, now = new Date()) {
  const type = isContentTypeKey(sp.type) && isContentTypeEnabled(sp.type, flags) ? sp.type : '';
  const gu = isDistrict(sp.gu) ? sp.gu : '';
  const fee = sp.fee === 'FREE' || sp.fee === 'SUBSIDY' || sp.fee === 'FEE' || sp.fee === 'REVENUE_SHARE' ? sp.fee : '';
  const cat = PLACE_CATEGORIES.some((c) => c.key === sp.cat) ? (sp.cat as PlaceCategoryKey) : '';
  const from = sp.from && fromKst(sp.from) ? sp.from : '';
  const to = sp.to && fromKst(sp.to) ? sp.to : '';

  const where: Prisma.SlotWhereInput = {
    status: 'RECRUITING',
    applyDeadline: { gt: now },
    place: { status: 'PUBLISHED', ...(flags.privateSpaces ? {} : { kind: 'HUB' }), ...(gu ? { district: gu } : {}), ...(cat ? { category: cat } : {}) },
    ...(type ? { allowedTypes: { has: type } } : {}),
    ...(fee ? { feeType: fee } : {}),
    startAt: { gte: from ? fromKst(from)! : now, ...(to ? { lt: fromKst(addDaysKst(to, 1))! } : {}) },
  };
  const slots = await prisma.slot.findMany({
    where,
    include: { place: { select: { id: true, name: true, district: true, isSample: true, category: true } }, _count: { select: { applications: true } } },
    orderBy: { startAt: 'asc' },
    take: 60,
  });
  return { filters: { type, gu, fee, cat, from, to } as const, slots };
}

/**
 * 슬롯 상세와, 보는 사람이 지원할 수 있는지.
 * 거점이 공개 상태가 아니거나 꺼져 있는 2단계 공간이면 null.
 */
export async function loadSlotForApply(id: string, user: Actor | null, flags: Flags, now = new Date()) {
  const slot = await prisma.slot.findUnique({ where: { id }, include: { place: true, _count: { select: { applications: true } } } });
  if (!slot || slot.place.status !== 'PUBLISHED' || (slot.place.kind === 'PRIVATE_SPACE' && !flags.privateSpaces)) return null;

  const [mine, profile] = user
    ? await Promise.all([
        prisma.application.findUnique({ where: { slotId_operatorId: { slotId: id, operatorId: user.id } } }),
        prisma.operatorProfile.findUnique({ where: { userId: user.id } }),
      ])
    : [null, null];
  /** 이 슬롯이 허용하는 유형 중 지금 고를 수 있는 것 */
  const allowed = slot.allowedTypes.filter((t) => isContentTypeEnabled(t, flags));
  const perm = canApplyToSlot(
    user,
    { status: slot.status, applyDeadline: slot.applyDeadline, allowedTypes: slot.allowedTypes, placeOwnerId: slot.place.ownerId },
    { contentType: allowed[0] ?? 'PERFORMANCE', alreadyApplied: !!mine, hasProfile: !!profile },
    now,
    flags,
  );
  const isSample = slot.isSample || slot.place.isSample;
  // 거점의 운영 근거 서류가 운영자에게 확인됐는지
  const permitOk = await isVerified('PLACE_PERMIT', slot.placeId);
  return { slot, mine, profile, allowed, perm, isSample, permitOk };
}

/** 셀러의 "내 활동": 프로필, 지원서와 그 묶음(확정 일정, 심사 중, 지난 지원, 매출 신고·리뷰가 남은 자리), 받은 리뷰, 누적 성과. */
export async function loadOperatorHome(user: { id: string; isSample: boolean }) {
  const [profile, apps, rating, received, summaries] = await Promise.all([
    prisma.operatorProfile.findUnique({ where: { userId: user.id } }),
    prisma.application.findMany({
      where: { operatorId: user.id },
      include: { slot: { include: { place: { select: { id: true, name: true, district: true, isSample: true, hotspotCd: true, emergencyContact: true } }, reviews: { where: { direction: 'OPERATOR_TO_PLACE' } }, settlement: true } } },
      orderBy: { createdAt: 'desc' },
      take: 60,
    }),
    ratingSummary(user.id, 'PLACE_TO_OPERATOR'),
    prisma.review.findMany({ where: { targetId: user.id, direction: 'PLACE_TO_OPERATOR' }, orderBy: { createdAt: 'desc' }, take: 5, include: { slot: { include: { place: { select: { name: true } } } } } }),
    // 호스트가 심사 화면에서 보는 것과 같은 수치
    operatorSummaries([user.id], user.isSample),
  ]);
  const mySummary = summaries.get(user.id)!;

  const now = Date.now();
  const upcoming = apps.filter((a) => a.status === 'ACCEPTED' && a.slot.status === 'CONFIRMED' && a.slot.endAt.getTime() > now).sort((a, b) => a.slot.startAt.getTime() - b.slot.startAt.getTime());
  const pendingApps = apps.filter((a) => a.status === 'SUBMITTED' && (a.slot.status === 'RECRUITING' || a.slot.status === 'REVIEWING'));
  const pastApps = apps.filter((a) => !pendingApps.includes(a));
  // 수익 배분 자리: 운영이 끝났고 아직 정산 전이면 매출을 신고한다
  const toReport = apps.filter((a) => a.status === 'ACCEPTED' && a.slot.status === 'COMPLETED' && a.slot.feeType === 'REVENUE_SHARE');
  const toReview = apps.filter((a) => a.status === 'ACCEPTED' && (a.slot.status === 'COMPLETED' || a.slot.status === 'SETTLED') && a.slot.reviews.length === 0);
  return { profile, apps, rating, received, mySummary, upcoming, pendingApps, pastApps, toReport, toReview };
}

export type OperatorHome = Awaited<ReturnType<typeof loadOperatorHome>>;
