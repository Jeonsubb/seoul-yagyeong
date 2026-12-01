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
import { formatKstRange } from '../time';
import { notify, type NotifyInput } from './notify';

export class ServiceError extends Error {}

const fail = (msg: string): never => {
  throw new ServiceError(msg);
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
  '운영자는 이용 중 발생한 시설·집기의 파손에 대해 원상복구 책임을 지며, 보증금은 운영 종료 후 공간 제공자의 확인을 거쳐 반환됩니다. (초안: 법률 검토 전)';

export interface SlotInput {
  title: string;
  startAt: Date;
  endAt: Date;
  allowedTypes: ContentType[];
  areaSqm: number;
  hasPower: boolean;
  hasWater: boolean;
  feeType: 'FREE' | 'FEE' | 'SUBSIDY';
  amount: number;
  applyDeadline: Date;
  note: string | null;
  depositAmount?: number | null;
}

export async function createSlot(actor: Actor, placeId: string, input: SlotInput, flags: Flags, now = new Date()) {
  const place = await prisma.place.findUnique({ where: { id: placeId } });
  if (!place) return fail('자리를 찾을 수 없어요.');
  const perm = canManagePlace(actor, place, flags);
  if (!perm.ok) return fail(perm.reason);
  if (place.status !== 'PUBLISHED') return fail('공개 상태의 자리에만 슬롯을 올릴 수 있어요.');
  const timeErr = validateSlotTimes(input, now);
  if (timeErr) return fail(timeErr);
  if (!flags.foodContent && input.allowedTypes.includes('FOOD')) return fail('음식 유형은 아직 준비 중이에요.');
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
      amount: input.feeType === 'FREE' ? 0 : input.amount,
      applyDeadline: input.applyDeadline,
      note: input.note,
      depositAmount: place.kind === 'PRIVATE_SPACE' ? (input.depositAmount ?? place.depositAmount ?? null) : null,
    },
  });
}

export interface ApplyInput {
  contentType: ContentType;
  title: string;
  intro: string;
  plan: string;
  portfolioUrl: string | null;
}

/** 지원서 제출. 운영 규칙 사전 동의를 함께 기록하고 관리자에게 알린다. */
export async function applyToSlot(actor: Actor, slotId: string, input: ApplyInput, flags: Flags, now = new Date()) {
  const slot = await prisma.slot.findUnique({ where: { id: slotId }, include: { place: true } });
  if (!slot || slot.place.status !== 'PUBLISHED') return fail('자리를 찾을 수 없어요.');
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
  if (!perm.ok) return fail(perm.reason);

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
  if (!app) return fail('지원서를 찾을 수 없어요.');
  const perm = canWithdrawApplication(actor, app, app.slot.status);
  if (!perm.ok) return fail(perm.reason);
  await prisma.application.update({ where: { id: applicationId }, data: { status: 'WITHDRAWN' } });
}

async function loadManagedSlot(actor: Actor, slotId: string, flags: Flags) {
  const slot = await prisma.slot.findUnique({
    where: { id: slotId },
    include: { place: true, applications: { include: { operator: { select: { id: true, name: true } } } } },
  });
  if (!slot) return fail('슬롯을 찾을 수 없어요.');
  const perm = canManagePlace(actor, slot.place, flags);
  if (!perm.ok) return fail(perm.reason);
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
  if (r.count !== 1) fail('다른 곳에서 상태가 먼저 바뀌었어요. 새로고침한 뒤 다시 시도해 주세요.');
}

/** 관리자의 단순 전이: 모집 마감, 다시 모집, 운영완료, 취소 */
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
  if (!check.ok) return fail(check.reason);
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
  if (!check.ok) return fail(check.reason);
  if (!target) return fail('수락할 지원서가 없어요.');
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
        body: `${slot.title} (${when}) 운영자가 ${target.operator.name}님으로 확정됐어요. 시민 화면에 노출돼요.`,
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
  if (!target || target.status !== 'SUBMITTED') return fail('접수 상태의 지원서만 거절할 수 있어요.');
  if (slot.status !== 'RECRUITING' && slot.status !== 'REVIEWING') return fail('이미 결정된 슬롯이에요.');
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

/** 정산 완료 처리(1단계는 수기). 운영완료 → 정산완료. */
export async function settleSlot(actor: Actor, slotId: string, flags: Flags, memo?: string | null, now = new Date()) {
  const slot = await loadManagedSlot(actor, slotId, flags);
  const check = checkSlotEvent(slot, 'SETTLE', { now });
  if (!check.ok) return fail(check.reason);
  const accepted = slot.applications.find((a) => a.status === 'ACCEPTED');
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
  if (!slot) return fail('슬롯을 찾을 수 없어요.');
  const accepted = slot.applications[0] ?? null;
  const perm = canWriteReview(actor, direction, {
    slotStatus: slot.status,
    placeOwnerId: slot.place.ownerId,
    acceptedOperatorId: accepted?.operatorId ?? null,
    alreadyReviewed: slot.reviews.some((r) => r.direction === direction),
  });
  if (!perm.ok) return fail(perm.reason);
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
