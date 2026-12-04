// 야간 성과 루프: 방문 확인과 현장 기록의 저장·조회. 설계: docs/designs/night-outcome-loop.md
// 계산 규칙은 src/lib/domain/outcome.ts의 순수 함수에 있고, 여기서는 DB를 읽고 쓴다.

import { createHmac, randomBytes } from 'node:crypto';
import type { ContentType, Prisma } from '@prisma/client';
import { prisma } from '../db';
import {
  checkinWindow,
  MAX_CHECKINS_PER_SLOT,
  summarizeRun,
  summarizeRuns,
  type CumulativeSummary,
  type MerchantReactionKey,
  type NextActionKey,
  type RunRecord,
  type RunSummary,
  type VisitReasonKey,
} from '../domain/outcome';
import { canManagePlace, type Actor, type Flags } from '../domain/permissions';
import type { Locale } from '../i18n/config';
import { t } from '../i18n/translate';
import { env } from '../env';
import { ServiceError } from './slots';

/** 방문 확인 코드를 돌려준다. 없으면 만든다. 동시에 호출돼도 먼저 쓴 값을 덮어쓰지 않는다. */
export async function ensureCheckinCode(slotId: string): Promise<string> {
  const cur = await prisma.slot.findUnique({ where: { id: slotId }, select: { checkinCode: true } });
  if (!cur) throw new ServiceError('슬롯을 찾을 수 없어요.', 404);
  if (cur.checkinCode) return cur.checkinCode;
  await prisma.slot.updateMany({ where: { id: slotId, checkinCode: null }, data: { checkinCode: randomBytes(8).toString('base64url') } });
  const again = await prisma.slot.findUnique({ where: { id: slotId }, select: { checkinCode: true } });
  return again!.checkinCode!;
}

/** 저장하는 기기 값. 슬롯 id가 섞여서 슬롯마다 다르다. */
export function deviceHashFor(slotId: string, token: string): string {
  return createHmac('sha256', env.sessionSecret).update(`checkin:${slotId}:${token}`).digest('hex');
}

/** 운영이 예시인가: 슬롯 또는 그 거점이 예시 */
const isSampleRun = (slot: { isSample: boolean; place: { isSample: boolean } }) => slot.isSample || slot.place.isSample;

/** 코드로 방문 확인 대상을 찾는다. 거점이 공개 상태가 아니거나 수락된 지원서가 없으면 null. */
export async function findCheckinTarget(code: string) {
  if (!/^[A-Za-z0-9_-]{8,32}$/.test(code)) return null;
  const slot = await prisma.slot.findUnique({
    where: { checkinCode: code },
    include: {
      place: { select: { name: true, district: true, status: true, isSample: true, lat: true, lng: true } },
      applications: { where: { status: 'ACCEPTED' }, take: 1, select: { title: true, contentType: true } },
    },
  });
  if (!slot || slot.place.status !== 'PUBLISHED' || !slot.applications[0]) return null;
  return { slot, sample: isSampleRun(slot), title: slot.applications[0].title, contentType: slot.applications[0].contentType };
}

export interface CheckinAnswers {
  reason: VisitReasonKey | null;
  nextAction: NextActionKey | null;
}

/**
 * 방문 확인을 저장한다. 같은 기기 값이 이미 있으면 아무것도 바꾸지 않는다(응답을 고칠 수 없다).
 * 조건이 어긋나면 사용자에게 보여 줄 말로 ServiceError를 던진다. 시민이 보는 말이라 화면 언어(locale)로 만든다.
 */
export async function recordCheckin(code: string, token: string, answers: CheckinAnswers, now = new Date(), locale: Locale = 'ko'): Promise<{ slotId: string; already: boolean }> {
  const target = await findCheckinTarget(code);
  if (!target) throw new ServiceError(t(locale, 'checkin.error.notFound'), 404);
  const { slot } = target;
  const win = checkinWindow({ status: slot.status, startAt: slot.startAt, endAt: slot.endAt, sample: target.sample }, now);
  if (!win.ok) throw new ServiceError(t(locale, `checkin.window.${win.code}`), 409);

  const deviceHash = deviceHashFor(slot.id, token);
  const existing = await prisma.checkin.findUnique({ where: { slotId_deviceHash: { slotId: slot.id, deviceHash } }, select: { id: true } });
  if (existing) return { slotId: slot.id, already: true };

  if ((await prisma.checkin.count({ where: { slotId: slot.id } })) >= MAX_CHECKINS_PER_SLOT) throw new ServiceError(t(locale, 'checkin.error.full'), 409);
  try {
    await prisma.checkin.create({ data: { slotId: slot.id, deviceHash, reason: answers.reason, nextAction: answers.nextAction } });
  } catch (e) {
    // 동시에 두 번 눌렀을 때의 유일 제약 충돌
    if ((e as { code?: string }).code === 'P2002') return { slotId: slot.id, already: true };
    throw e;
  }
  return { slotId: slot.id, already: false };
}

export interface OutcomeInput {
  headcount: number | null;
  merchantReaction: MerchantReactionKey | null;
  complaintCount: number | null;
}

/** 현장 기록 저장. 거점을 관리할 수 있는 사람만, 운영이 끝난 슬롯에만. */
export async function saveOutcome(actor: Actor, slotId: string, input: OutcomeInput, flags: Flags) {
  const slot = await prisma.slot.findUnique({ where: { id: slotId }, include: { place: true } });
  if (!slot) throw new ServiceError('슬롯을 찾을 수 없어요.', 404);
  const perm = canManagePlace(actor, slot.place, flags);
  if (!perm.ok) throw new ServiceError(perm.reason, 403);
  if (slot.status !== 'COMPLETED' && slot.status !== 'SETTLED') throw new ServiceError('운영이 끝난 뒤에 기록할 수 있어요.', 409);
  await prisma.slotOutcome.upsert({ where: { slotId }, create: { slotId, ...input }, update: input });
}

// ── 조회 ──

const runInclude = {
  place: { select: { isSample: true, name: true, district: true } },
  applications: { where: { status: 'ACCEPTED' as const }, take: 1, select: { operatorId: true, contentType: true, title: true } },
  checkins: { select: { reason: true, nextAction: true } },
  outcome: { select: { headcount: true, merchantReaction: true, complaintCount: true } },
} satisfies Prisma.SlotInclude;

export interface Run {
  slotId: string;
  operatorId: string;
  contentType: ContentType;
  title: string;
  startAt: Date;
  sample: boolean;
  placeName: string;
  district: string;
  record: RunRecord;
}

/**
 * 운영 목록. 운영 = 상태가 운영완료·정산완료이고 수락된 지원서가 있는 슬롯.
 * 셀러와 콘텐츠 유형은 그 지원서에서 가져온다.
 */
export async function loadRuns(where: Prisma.SlotWhereInput): Promise<Run[]> {
  const slots = await prisma.slot.findMany({
    where: { ...where, status: { in: ['COMPLETED', 'SETTLED'] }, applications: { some: { status: 'ACCEPTED' } } },
    include: runInclude,
    orderBy: { startAt: 'desc' },
    take: 500,
  });
  return slots.map((s) => ({
    slotId: s.id,
    operatorId: s.applications[0].operatorId,
    contentType: s.applications[0].contentType,
    title: s.applications[0].title,
    startAt: s.startAt,
    sample: isSampleRun(s),
    placeName: s.place.name,
    district: s.place.district,
    record: { checkins: s.checkins, outcome: s.outcome },
  }));
}

/** 한 슬롯의 성과 요약. 상태와 무관하게 계산한다(확정 상태에서도 방문 확인 건수를 보여 주기 위해서다). */
export async function slotRunSummary(slotId: string): Promise<RunSummary> {
  const [checkins, outcome] = await Promise.all([
    prisma.checkin.findMany({ where: { slotId }, select: { reason: true, nextAction: true } }),
    prisma.slotOutcome.findUnique({ where: { slotId }, select: { headcount: true, merchantReaction: true, complaintCount: true } }),
  ]);
  return summarizeRun({ checkins, outcome });
}

/** 셀러별 누적. 예시 여부가 `sample`과 같은 운영만 포함한다. 운영이 없는 셀러도 0회로 들어 있다. */
export async function operatorSummaries(operatorIds: string[], sample: boolean): Promise<Map<string, CumulativeSummary>> {
  const ids = [...new Set(operatorIds)];
  const out = new Map<string, CumulativeSummary>(ids.map((id) => [id, summarizeRuns([])]));
  if (ids.length === 0) return out;
  const runs = await loadRuns({ applications: { some: { status: 'ACCEPTED', operatorId: { in: ids } } } });
  for (const id of ids) out.set(id, summarizeRuns(runs.filter((r) => r.operatorId === id && r.sample === sample).map((r) => r.record)));
  return out;
}

/** 거점의 운영 목록과 운영별 요약 */
export async function placeRuns(placeId: string, since: Date): Promise<(Run & { summary: RunSummary })[]> {
  const runs = await loadRuns({ placeId, startAt: { gte: since } });
  return runs.map((r) => ({ ...r, summary: summarizeRun(r.record) }));
}

/** 콘텐츠 유형별로 묶어 누적한다 */
export function summarizeByType(runs: Run[]): { contentType: ContentType; summary: CumulativeSummary }[] {
  const by = new Map<ContentType, RunRecord[]>();
  for (const r of runs) (by.get(r.contentType) ?? by.set(r.contentType, []).get(r.contentType)!).push(r.record);
  return [...by].map(([contentType, records]) => ({ contentType, summary: summarizeRuns(records) })).sort((a, b) => b.summary.runs - a.summary.runs);
}

/** 같은 거점에서 시간이 겹치고 취소되지 않은 다른 슬롯의 수 */
export async function overlappingSlotCount(placeId: string, startAt: Date, endAt: Date, excludeSlotId: string): Promise<number> {
  return prisma.slot.count({
    where: { placeId, id: { not: excludeSlotId }, status: { not: 'CANCELLED' }, startAt: { lt: endAt }, endAt: { gt: startAt } },
  });
}
