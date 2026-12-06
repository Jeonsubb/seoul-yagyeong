// 슬롯 등록·지원·확정·완료·정산의 DB 처리.
// 권한과 상태 전이는 src/lib/domain의 순수 규칙으로 판정하고, 여기서는 그 결과를 트랜잭션으로 반영한다.

import type { ContentType, Prisma } from '@prisma/client';
import { prisma } from '../db';
import {
  canApplyToSlot,
  canManagePlace,
  canWithdrawApplication,
  canWriteReview,
  type Actor,
  type Flags,
  type ReviewDirectionKey,
} from '../domain/permissions';
import { checkSlotEvent, dueAutoEvent, validateSlotTimes, type SlotEvent } from '../domain/slot-status';
import { addDaysKst, formatKstRange, fromKst } from '../time';
import { notify, type NotifyInput } from './notify';
import { MAX_PLACE_SHARE_PCT, PLATFORM_FEE_PCT, splitRevenue } from '../domain/fees';
import { subjectKey } from '../domain/verification';

/**
 * 서비스가 사용자에게 보여 줄 말로 던지는 오류.
 * status는 JSON API가 응답 코드로 쓴다(400 입력·규칙 위반, 403 권한 없음, 404 없음, 409 지금 상태에서는 할 수 없음).
 * 웹 화면의 서버 액션은 message만 쓴다.
 */
export class ServiceError extends Error {
  constructor(
    message: string,
    readonly status: 400 | 401 | 403 | 404 | 409 = 400,
    readonly fieldErrors?: Record<string, string>,
  ) {
    super(message);
  }
}

const fail = (msg: string, status: ServiceError['status'] = 400): never => {
  throw new ServiceError(msg, status);
};

/** 동의 기록에 남기는 운영 규칙 원문 */
export function rulesText(place: { ruleNoise: string; ruleClosing: string; ruleCleanliness: string; ruleEtc: string | null }): string {
  return [
    `소음: ${place.ruleNoise}`,
    `마감 시간: ${place.ruleClosing}`,
    `청결·원상복구: ${place.ruleCleanliness}`,
    place.ruleEtc ? `기타: ${place.ruleEtc}` : null,
  ]
    .filter(Boolean)
    .join('\n');
}

export const DAMAGE_TERMS_VERSION = '2026-12-초안';
/** 2단계에서 쓰는 보증금·파손 책임 약관 요지(초안). 법률 검토 전이므로 1단계 화면에는 노출하지 않는다. */
export const DAMAGE_TERMS_TEXT =
  '셀러는 이용 중 발생한 시설·집기의 파손에 대해 원상복구 책임을 지며, 보증금은 운영 종료 후 공간 제공자의 확인을 거쳐 반환됩니다. (초안: 법률 검토 전)';

export interface SlotInput {
  title: string;
  startAt: Date;
  endAt: Date;
  allowedTypes: ContentType[];
  areaSqm: number;
  hasPower: boolean;
  hasWater: boolean;
  feeType: 'FREE' | 'FEE' | 'SUBSIDY' | 'REVENUE_SHARE';
  amount: number;
  /** 수익 배분일 때 거점이 받는 비율(%) */
  sharePct?: number | null;
  applyDeadline: Date;
  note: string | null;
  /** 비·눈이 올 때의 계획 */
  rainPlan?: 'PROCEED' | 'POSTPONE' | 'CANCEL' | null;
  depositAmount?: number | null;
}

/** 슬롯 등록 폼의 값(검증을 마친 slotSchema 결과). 날짜와 시각은 한국 시각 기준의 문자열이다. */
export interface SlotFields {
  title: string;
  date: string;
  startTime: string;
  endTime: string;
  allowedTypes: ContentType[];
  areaSqm: number;
  hasPower: boolean;
  hasWater: boolean;
  feeType: SlotInput['feeType'];
  amount: number;
  sharePct: number | null;
  deadlineDate: string;
  deadlineTime: string;
  note: string | null;
  rainPlan?: SlotInput['rainPlan'];
  depositAmount?: number;
}

/**
 * 폼 값 → 슬롯 입력. 한국 시각의 날짜·시각을 시점으로 바꾼다.
 * depositBlank: 보증금 칸을 비워 뒀는가. 비워 두면 공간에 설정한 보증금을 쓴다(빈 값이 0으로 바뀌지 않게 따로 받는다).
 */
export function toSlotInput(d: SlotFields, depositBlank: boolean): { ok: true; input: SlotInput } | { ok: false; message: string; fieldErrors: Record<string, string> } {
  const startAt = fromKst(d.date, d.startTime);
  // 종료 시각이 시작보다 이르거나 같으면 자정을 넘긴 것으로 본다.
  const endDate = d.endTime <= d.startTime ? addDaysKst(d.date, 1) : d.date;
  const endAt = fromKst(endDate, d.endTime);
  const applyDeadline = fromKst(d.deadlineDate, d.deadlineTime);
  if (!startAt || !endAt) return { ok: false, message: '날짜를 다시 확인해 주세요.', fieldErrors: { date: '올바른 날짜가 아니에요.' } };
  if (!applyDeadline) return { ok: false, message: '모집 마감일을 다시 확인해 주세요.', fieldErrors: { deadlineDate: '올바른 날짜가 아니에요.' } };
  return {
    ok: true,
    input: {
      title: d.title,
      startAt,
      endAt,
      allowedTypes: d.allowedTypes,
      areaSqm: d.areaSqm,
      hasPower: d.hasPower,
      hasWater: d.hasWater,
      feeType: d.feeType,
      amount: d.amount,
      sharePct: d.sharePct,
      applyDeadline,
      note: d.note,
      rainPlan: d.rainPlan ?? null,
      depositAmount: depositBlank ? null : (d.depositAmount ?? null),
    },
  };
}

export async function createSlot(actor: Actor, placeId: string, input: SlotInput, flags: Flags, now = new Date()) {
  const place = await prisma.place.findUnique({ where: { id: placeId } });
  if (!place) return fail('자리를 찾을 수 없어요.', 404);
  const perm = canManagePlace(actor, place, flags);
  if (!perm.ok) return fail(perm.reason, 403);
  if (place.status !== 'PUBLISHED') return fail('공개 상태의 자리에만 슬롯을 올릴 수 있어요.', 409);
  const timeErr = validateSlotTimes(input, now);
  if (timeErr) return fail(timeErr);
  if (input.allowedTypes.includes('FOOD')) {
    if (!flags.foodContent) return fail('음식 유형은 아직 준비 중이에요.');
    // 조리·판매는 설비와 영업신고가 필요하다. "음식 가능" 서류가 운영자에게 확인된 거점에서만 연다.
    const kitchen = await prisma.verification.findUnique({ where: { subjectKey: subjectKey('PLACE_KITCHEN', place.id) }, select: { status: true } });
    if (kitchen?.status !== 'APPROVED') return fail('음식 유형은 "음식 가능" 서류가 확인된 거점에서만 열 수 있어요.', 403);
  }
  if (input.feeType === 'REVENUE_SHARE' && (input.sharePct == null || input.sharePct < 0 || input.sharePct > MAX_PLACE_SHARE_PCT)) return fail(`거점 몫은 0~${MAX_PLACE_SHARE_PCT}% 사이로 정해 주세요.`);
  return prisma.slot.create({
    data: {
      placeId,
      title: input.title,
      startAt: input.startAt,
      endAt: input.endAt,
      allowedTypes: input.allowedTypes,
      areaSqm: input.areaSqm,
      hasPower: input.hasPower,
      hasWater: input.hasWater,
      feeType: input.feeType,
      amount: input.feeType === 'FEE' || input.feeType === 'SUBSIDY' ? input.amount : 0,
      sharePct: input.feeType === 'REVENUE_SHARE' ? (input.sharePct ?? 0) : null,
      applyDeadline: input.applyDeadline,
      note: input.note,
      rainPlan: input.rainPlan ?? null,
      depositAmount: place.kind === 'PRIVATE_SPACE' ? (input.depositAmount ?? place.depositAmount ?? null) : null,
    },
    // 예시 거점에 올린 슬롯은 예시로 표시해야 하므로 거점의 예시 여부를 함께 돌려준다.
    include: { place: { select: { isSample: true } } },
  });
}

export interface ApplyInput {
  contentType: ContentType;
  title: string;
  intro: string;
  plan: string;
  portfolioUrl: string | null;
  /** 추천 연령대. 비어 있으면 전 연령 */
  targetAges?: ('A10' | 'A20' | 'A30' | 'A40' | 'A50')[];
}

/** 지원서 제출. 운영 규칙 사전 동의를 함께 기록하고 호스트에게 알린다. */
export async function applyToSlot(actor: Actor, slotId: string, input: ApplyInput, flags: Flags, now = new Date()) {
  const slot = await prisma.slot.findUnique({ where: { id: slotId }, include: { place: true } });
  if (!slot || slot.place.status !== 'PUBLISHED') return fail('자리를 찾을 수 없어요.', 404);
  const [existing, profile] = await Promise.all([
    prisma.application.findUnique({ where: { slotId_operatorId: { slotId, operatorId: actor.id } } }),
    prisma.operatorProfile.findUnique({ where: { userId: actor.id } }),
  ]);
  const perm = canApplyToSlot(
    actor,
    { status: slot.status, applyDeadline: slot.applyDeadline, allowedTypes: slot.allowedTypes, placeOwnerId: slot.place.ownerId },
    { contentType: input.contentType, alreadyApplied: !!existing, hasProfile: !!profile },
    now,
    flags,
  );
  if (!perm.ok) return fail(perm.reason, 403);
  if (input.contentType === 'FOOD') {
    // 음식은 영업신고 서류가 확인된 셀러만 지원할 수 있다
    const food = await prisma.verification.findUnique({ where: { subjectKey: subjectKey('OPERATOR_FOOD', actor.id) }, select: { status: true } });
    if (food?.status !== 'APPROVED') return fail('음식 유형은 영업신고 서류가 확인된 뒤에 지원할 수 있어요. 프로필에서 서류를 올려 주세요.', 403);
  }

  return prisma.$transaction(async (tx) => {
    const app = await tx.application.create({ data: { slotId, operatorId: actor.id, ...input } });
    await tx.agreement.create({
      data: {
        kind: 'PLACE_RULES',
        stage: 'APPLY',
        userId: actor.id,
        placeId: slot.placeId,
        slotId,
        applicationId: app.id,
        textSnapshot: rulesText(slot.place),
      },
    });
    if (slot.place.kind === 'PRIVATE_SPACE') {
      await tx.agreement.create({
        data: {
          kind: 'DEPOSIT_DAMAGE_TERMS',
          stage: 'APPLY',
          userId: actor.id,
          placeId: slot.placeId,
          slotId,
          applicationId: app.id,
          textSnapshot: `[${DAMAGE_TERMS_VERSION}] ${DAMAGE_TERMS_TEXT}`,
        },
      });
    }
    await notify(tx, {
      userId: slot.place.ownerId,
      type: 'APPLICATION_RECEIVED',
      title: '새 지원서가 도착했어요',
      body: `${slot.place.name} · ${slot.title}에 "${input.title}" 지원서가 접수됐어요.`,
      href: `/manage/slots/${slotId}`,
    });
    return app;
  });
}

export async function withdrawApplication(actor: Actor, applicationId: string) {
  const app = await prisma.application.findUnique({ where: { id: applicationId }, include: { slot: true } });
  if (!app) return fail('지원서를 찾을 수 없어요.', 404);
  const perm = canWithdrawApplication(actor, app, app.slot.status);
  if (!perm.ok) return fail(perm.reason, 403);
  await prisma.application.update({ where: { id: applicationId }, data: { status: 'WITHDRAWN' } });
}

async function loadManagedSlot(actor: Actor, slotId: string, flags: Flags) {
  const slot = await prisma.slot.findUnique({
    where: { id: slotId },
    include: { place: true, applications: { include: { operator: { select: { id: true, name: true } } } } },
  });
  if (!slot) return fail('슬롯을 찾을 수 없어요.', 404);
  const perm = canManagePlace(actor, slot.place, flags);
  if (!perm.ok) return fail(perm.reason, 403);
  return slot;
}

/** 상태를 바꾸되, 그 사이 다른 요청이 먼저 바꿨으면 실패시킨다(동시 요청 방지). */
async function moveStatus(
  tx: Prisma.TransactionClient,
  slotId: string,
  from: Prisma.SlotWhereInput['status'],
  data: Prisma.SlotUpdateManyMutationInput,
) {
  const r = await tx.slot.updateMany({ where: { id: slotId, status: from }, data });
  if (r.count !== 1) fail('다른 곳에서 상태가 먼저 바뀌었어요. 새로고침한 뒤 다시 시도해 주세요.', 409);
}

/** 호스트의 단순 전이: 모집 마감, 다시 모집, 운영완료, 취소 */
export async function transitionSlot(
  actor: Actor,
  slotId: string,
  event: Exclude<SlotEvent, 'CONFIRM' | 'SETTLE'>,
  flags: Flags,
  opts: { reason?: string | null; now?: Date } = {},
) {
  const now = opts.now ?? new Date();
  const slot = await loadManagedSlot(actor, slotId, flags);
  const check = checkSlotEvent(slot, event, { now });
  if (!check.ok) return fail(check.reason, 409);
  const active = slot.applications.filter((a) => a.status === 'SUBMITTED' || a.status === 'ACCEPTED');

  await prisma.$transaction(async (tx) => {
    await moveStatus(tx, slotId, slot.status, {
      status: check.next,
      cancelReason: event === 'CANCEL' ? (opts.reason ?? null) : undefined,
    });
    const notes: NotifyInput[] = [];
    if (event === 'CLOSE_RECRUITING') {
      for (const a of active) {
        notes.push({
          userId: a.operatorId,
          type: 'REVIEW_STARTED',
          title: '심사가 시작됐어요',
          body: `${slot.place.name} · ${slot.title} 모집이 마감되고 심사에 들어갔어요.`,
          href: '/operator',
        });
      }
    }
    if (event === 'CANCEL') {
      await tx.application.updateMany({
        where: { slotId, status: { in: ['SUBMITTED', 'ACCEPTED'] } },
        data: { status: 'REJECTED', decidedAt: now, decisionNote: '일정이 취소됐어요.' },
      });
      for (const a of active) {
        notes.push({
          userId: a.operatorId,
          type: 'SLOT_CANCELLED',
          title: '일정이 취소됐어요',
          body: `${slot.place.name} · ${slot.title} (${formatKstRange(slot.startAt, slot.endAt)}) 일정이 취소됐어요.${opts.reason ? ` 사유: ${opts.reason}` : ''}`,
          href: '/operator',
        });
      }
    }
    if (event === 'COMPLETE') {
      const accepted = slot.applications.find((a) => a.status === 'ACCEPTED');
      if (accepted) {
        notes.push({
          userId: accepted.operatorId,
          type: 'SLOT_COMPLETED',
          title: '운영이 끝났어요. 리뷰를 남겨 주세요',
          body: `${slot.place.name}에서의 "${accepted.title}" 운영이 완료됐어요.`,
          href: '/operator',
        });
      }
    }
    await notify(tx, notes);
  });
  return check.next;
}

/**
 * 지원서 수락 = 슬롯 확정.
 *  - 수락한 지원서는 ACCEPTED, 나머지 접수 건은 REJECTED
 *  - 양쪽의 운영 규칙 동의를 확정 시점 기록으로 남긴다
 *  - 정산 기록을 만들고 양쪽에 알림을 보낸다
 */
export async function confirmApplication(
  actor: Actor,
  slotId: string,
  applicationId: string,
  flags: Flags,
  opts: { note?: string | null; now?: Date } = {},
) {
  const now = opts.now ?? new Date();
  const slot = await loadManagedSlot(actor, slotId, flags);
  const target = slot.applications.find((a) => a.id === applicationId && a.status === 'SUBMITTED');
  const check = checkSlotEvent(slot, 'CONFIRM', { now, hasAcceptedCandidate: !!target });
  if (!check.ok) return fail(check.reason, 409);
  if (!target) return fail('수락할 지원서가 없어요.', 409);
  const others = slot.applications.filter((a) => a.id !== applicationId && a.status === 'SUBMITTED');
  const rules = rulesText(slot.place);
  const when = formatKstRange(slot.startAt, slot.endAt);

  await prisma.$transaction(async (tx) => {
    await moveStatus(tx, slotId, 'REVIEWING', { status: 'CONFIRMED' });
    await tx.application.update({
      where: { id: applicationId },
      data: { status: 'ACCEPTED', decidedAt: now, decisionNote: opts.note ?? null },
    });
    await tx.application.updateMany({
      where: { slotId, status: 'SUBMITTED', id: { not: applicationId } },
      data: { status: 'REJECTED', decidedAt: now, decisionNote: '다른 지원자가 확정됐어요.' },
    });
    await tx.agreement.createMany({
      data: [
        { kind: 'PLACE_RULES', stage: 'CONFIRM', userId: target.operatorId, placeId: slot.placeId, slotId, applicationId, textSnapshot: rules },
        { kind: 'PLACE_RULES', stage: 'CONFIRM', userId: actor.id, placeId: slot.placeId, slotId, applicationId, textSnapshot: rules },
      ],
    });
    await tx.settlement.upsert({
      where: { slotId },
      create: {
        slotId,
        feeType: slot.feeType,
        amount: slot.amount,
        status: slot.feeType === 'FREE' ? 'NOT_REQUIRED' : 'PENDING',
      },
      update: {},
    });
    await notify(tx, [
      {
        userId: target.operatorId,
        type: 'APPLICATION_ACCEPTED',
        title: '확정됐어요! 오늘 밤 자리가 생겼어요',
        body: `${slot.place.name} · ${slot.title} (${when})에 "${target.title}"이(가) 확정됐어요. 운영 규칙 동의가 기록됐어요.`,
        href: '/operator',
      },
      {
        userId: slot.place.ownerId,
        type: 'SLOT_CONFIRMED',
        title: '슬롯이 확정됐어요',
        body: `${slot.title} (${when}) 셀러가 ${target.operator.name}님으로 확정됐어요. 시민 화면에 노출돼요.`,
        href: `/manage/slots/${slotId}`,
      },
      ...others.map((a) => ({
        userId: a.operatorId,
        type: 'APPLICATION_REJECTED',
        title: '이번에는 함께하지 못했어요',
        body: `${slot.place.name} · ${slot.title}에는 다른 지원자가 확정됐어요. 다른 자리도 둘러봐 주세요.`,
        href: '/slots',
      })),
    ]);
  });
}

export async function rejectApplication(actor: Actor, slotId: string, applicationId: string, flags: Flags, note?: string | null) {
  const slot = await loadManagedSlot(actor, slotId, flags);
  const target = slot.applications.find((a) => a.id === applicationId);
  if (!target || target.status !== 'SUBMITTED') return fail('접수 상태의 지원서만 거절할 수 있어요.', 409);
  if (slot.status !== 'RECRUITING' && slot.status !== 'REVIEWING') return fail('이미 결정된 슬롯이에요.', 409);
  await prisma.$transaction(async (tx) => {
    await tx.application.update({
      where: { id: applicationId },
      data: { status: 'REJECTED', decidedAt: new Date(), decisionNote: note ?? null },
    });
    await notify(tx, {
      userId: target.operatorId,
      type: 'APPLICATION_REJECTED',
      title: '이번에는 함께하지 못했어요',
      body: `${slot.place.name} · ${slot.title} 지원이 수락되지 않았어요.${note ? ` 메모: ${note}` : ''}`,
      href: '/slots',
    });
  });
}

/**
 * 지원서 id만으로 수락·거절한다(JSON API용. 웹 화면은 슬롯 id를 함께 넘겨 confirmApplication·rejectApplication을 바로 부른다).
 * 수락에는 운영 규칙을 확인했다는 체크가 필요하다.
 */
export async function decideApplication(
  actor: Actor,
  applicationId: string,
  decision: 'accept' | 'reject',
  input: { agreeRules: boolean; note: string | null },
  flags: Flags,
): Promise<{ slotId: string }> {
  const app = await prisma.application.findUnique({ where: { id: applicationId }, select: { slotId: true } });
  if (!app) return fail('지원서를 찾을 수 없어요.', 404);
  if (decision === 'accept') {
    if (!input.agreeRules) throw new ServiceError('운영 규칙을 확인했다는 체크가 필요해요.', 400, { agreeRules: '확정하려면 체크해 주세요.' });
    await confirmApplication(actor, app.slotId, applicationId, flags, { note: input.note });
  } else {
    await rejectApplication(actor, app.slotId, applicationId, flags, input.note);
  }
  return { slotId: app.slotId };
}

/** 정산 완료 처리(1단계는 수기). 운영완료 → 정산완료. */
export async function settleSlot(actor: Actor, slotId: string, flags: Flags, memo?: string | null, now = new Date()) {
  const slot = await loadManagedSlot(actor, slotId, flags);
  const check = checkSlotEvent(slot, 'SETTLE', { now });
  if (!check.ok) return fail(check.reason, 409);
  const accepted = slot.applications.find((a) => a.status === 'ACCEPTED');
  if (slot.feeType === 'REVENUE_SHARE') {
    // 수익 배분은 셀러가 매출을 신고해야 배분액이 정해진다.
    const reported = await prisma.settlement.findUnique({ where: { slotId }, select: { salesAmount: true } });
    if (reported?.salesAmount == null) return fail('셀러가 매출을 신고한 뒤에 정산할 수 있어요.', 409);
  }
  await prisma.$transaction(async (tx) => {
    await moveStatus(tx, slotId, 'COMPLETED', { status: 'SETTLED' });
    await tx.settlement.upsert({
      where: { slotId },
      create: {
        slotId,
        feeType: slot.feeType,
        amount: slot.amount,
        status: slot.feeType === 'FREE' ? 'NOT_REQUIRED' : 'PAID',
        memo: memo ?? null,
        settledAt: now,
      },
      update: { status: slot.feeType === 'FREE' ? 'NOT_REQUIRED' : 'PAID', memo: memo ?? null, settledAt: now },
    });
    if (accepted) {
      await notify(tx, {
        userId: accepted.operatorId,
        type: 'SLOT_SETTLED',
        title: '정산이 완료됐어요',
        body: `${slot.place.name} · ${slot.title} 정산이 완료 처리됐어요.`,
        href: '/operator',
      });
    }
  });
}

/** 양방향 리뷰 작성 */
export async function writeReview(
  actor: Actor,
  slotId: string,
  direction: ReviewDirectionKey,
  input: { rating: number; comment: string },
) {
  const slot = await prisma.slot.findUnique({
    where: { id: slotId },
    include: { place: true, applications: { where: { status: 'ACCEPTED' } }, reviews: true },
  });
  if (!slot) return fail('슬롯을 찾을 수 없어요.', 404);
  const accepted = slot.applications[0] ?? null;
  const perm = canWriteReview(actor, direction, {
    slotStatus: slot.status,
    placeOwnerId: slot.place.ownerId,
    acceptedOperatorId: accepted?.operatorId ?? null,
    alreadyReviewed: slot.reviews.some((r) => r.direction === direction),
  });
  if (!perm.ok) return fail(perm.reason, 403);
  const targetId = direction === 'OPERATOR_TO_PLACE' ? slot.place.ownerId : accepted!.operatorId;
  await prisma.$transaction(async (tx) => {
    await tx.review.create({ data: { slotId, direction, authorId: actor.id, targetId, rating: input.rating, comment: input.comment } });
    await notify(tx, {
      userId: targetId,
      type: 'REVIEW_RECEIVED',
      title: '새 리뷰가 도착했어요',
      body: `${slot.place.name} · ${slot.title}에 대한 리뷰가 등록됐어요.`,
      href: direction === 'OPERATOR_TO_PLACE' ? `/manage/slots/${slotId}` : '/operator',
    });
  });
}

/**
 * 시간 경과에 따른 자동 전이를 반영한다(수집기가 매분 호출, 주요 화면에서도 호출).
 *  - 모집 마감이 지난 모집중 슬롯 → 심사중
 *  - 종료 시각이 지난 확정 슬롯 → 운영완료
 */
export async function syncSlotStatuses(now = new Date()): Promise<{ closed: number; completed: number }> {
  const due = await prisma.slot.findMany({
    where: {
      OR: [
        { status: 'RECRUITING', applyDeadline: { lte: now } },
        { status: 'CONFIRMED', endAt: { lte: now } },
      ],
    },
    include: { place: { select: { name: true, ownerId: true } }, applications: { where: { status: { in: ['SUBMITTED', 'ACCEPTED'] } } } },
    take: 500,
  });
  let closed = 0;
  let completed = 0;
  for (const slot of due) {
    const event = dueAutoEvent(slot, now);
    if (event === 'CLOSE_RECRUITING') {
      const r = await prisma.slot.updateMany({ where: { id: slot.id, status: 'RECRUITING' }, data: { status: 'REVIEWING' } });
      if (r.count === 1) {
        closed += 1;
        await notify(prisma, {
          userId: slot.place.ownerId,
          type: 'RECRUITING_CLOSED',
          title: '모집이 마감됐어요',
          body: `${slot.place.name} · ${slot.title} 모집이 마감됐어요. 지원자 ${slot.applications.length}명을 심사해 주세요.`,
          href: `/manage/slots/${slot.id}`,
        });
      }
    } else if (event === 'COMPLETE') {
      const r = await prisma.slot.updateMany({ where: { id: slot.id, status: 'CONFIRMED' }, data: { status: 'COMPLETED' } });
      if (r.count === 1) {
        completed += 1;
        const accepted = slot.applications.find((a) => a.status === 'ACCEPTED');
        await notify(prisma, [
          {
            userId: slot.place.ownerId,
            type: 'SLOT_COMPLETED',
            title: '운영이 끝났어요',
            body: `${slot.place.name} · ${slot.title} 운영이 완료됐어요. 리뷰와 정산을 진행해 주세요.`,
            href: `/manage/slots/${slot.id}`,
          },
          ...(accepted
            ? [
                {
                  userId: accepted.operatorId,
                  type: 'SLOT_COMPLETED',
                  title: '운영이 끝났어요. 리뷰를 남겨 주세요',
                  body: `${slot.place.name}에서의 "${accepted.title}" 운영이 완료됐어요.`,
                  href: '/operator',
                },
              ]
            : []),
        ]);
      }
    }
  }
  return { closed, completed };
}

/**
 * 매출 신고(수익 배분 슬롯). 확정된 셀러 본인이, 운영이 끝나고 정산되기 전에 한다.
 * 신고 시점의 비율로 배분액을 계산해 정산 기록에 남기고 호스트에게 알린다. 정산 전까지는 다시 신고할 수 있다.
 */
export async function reportSales(actor: Actor, slotId: string, salesAmount: number, now = new Date()) {
  const slot = await prisma.slot.findUnique({
    where: { id: slotId },
    include: { place: { select: { name: true, ownerId: true } }, applications: { where: { status: 'ACCEPTED' }, take: 1, select: { operatorId: true, title: true } } },
  });
  if (!slot || slot.applications[0]?.operatorId !== actor.id) return fail('매출을 신고할 수 있는 자리가 아니에요.', 403);
  if (slot.feeType !== 'REVENUE_SHARE') return fail('수익 배분 자리가 아니에요.', 409);
  if (slot.status === 'SETTLED') return fail('이미 정산이 끝났어요.', 409);
  if (slot.status !== 'COMPLETED') return fail('운영이 끝난 뒤에 신고할 수 있어요.', 409);
  const split = splitRevenue(salesAmount, slot.sharePct ?? 0, PLATFORM_FEE_PCT);
  const data = {
    feeType: slot.feeType,
    amount: split.placeShare + split.platformFee,
    salesAmount: split.sales,
    salesReportedAt: now,
    placeSharePct: slot.sharePct ?? 0,
    platformFeePct: PLATFORM_FEE_PCT,
    placeShareAmount: split.placeShare,
    platformFeeAmount: split.platformFee,
  };
  await prisma.$transaction(async (tx) => {
    await tx.settlement.upsert({ where: { slotId }, create: { slotId, status: 'PENDING', ...data }, update: data });
    await notify(tx, {
      userId: slot.place.ownerId,
      type: 'SALES_REPORTED',
      title: '매출 신고가 들어왔어요',
      body: `${slot.place.name} · ${slot.applications[0].title} 매출 ${split.sales.toLocaleString('ko-KR')}원. 확인하고 정산을 마쳐 주세요.`,
      href: `/manage/slots/${slotId}`,
    });
  });
  return split;
}
