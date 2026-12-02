// 야간 성과 루프의 순수 규칙. 설계: docs/designs/night-outcome-loop.md
// "슬롯이 확정됐는가"가 아니라 "그 밤에 무슨 일이 일어났는가"를 수치로 정리한다.
// 등급이나 순위를 매기지 않는다. 원수치와 표본 수, 범위만 만든다.

import type { SlotStatusKey } from './slot-status';

// ── 기준값 (설계 문서의 "기준값" 표와 같아야 한다) ──
/** 시작 몇 분 전부터 방문 확인을 받는가 */
export const CHECKIN_OPENS_BEFORE_MIN = 30;
/** 종료 몇 분 뒤까지 받는가 */
export const CHECKIN_CLOSES_AFTER_MIN = 120;
/** 비율을 보여 주는 최소 응답 수 */
export const MIN_RESPONSES_FOR_RATE = 20;
/** 슬롯 하나가 받는 방문 확인의 상한 */
export const MAX_CHECKINS_PER_SLOT = 1000;

export type VisitReasonKey = 'FOR_CONTENT' | 'ALREADY_HERE';
export type NextActionKey = 'DINING' | 'CAFE' | 'SHOPPING' | 'OTHER_CONTENT' | 'HOME';
export type MerchantReactionKey = 'HELPED' | 'NEUTRAL' | 'HURT';

export const VISIT_REASON_LABEL: Record<VisitReasonKey, string> = {
  FOR_CONTENT: '이 콘텐츠 때문에',
  ALREADY_HERE: '원래 근처에 올 예정',
};
export const NEXT_ACTION_LABEL: Record<NextActionKey, string> = {
  DINING: '근처에서 식사·술',
  CAFE: '근처 카페',
  SHOPPING: '근처 쇼핑',
  OTHER_CONTENT: '다른 콘텐츠 구경',
  HOME: '바로 귀가',
};
export const MERCHANT_REACTION_LABEL: Record<MerchantReactionKey, string> = {
  HELPED: '도움 됨',
  NEUTRAL: '영향 없음',
  HURT: '방해 됨',
};

/** "근처에서 더 쓸 예정"으로 치는 답. 다른 콘텐츠 구경과 귀가는 가게 매출로 이어지지 않으므로 뺀다. */
const SPEND_ACTIONS: ReadonlySet<NextActionKey> = new Set(['DINING', 'CAFE', 'SHOPPING']);

// ── 방문 확인을 받는 조건 ──

export type CheckinWindow =
  | { ok: true }
  | { ok: false; code: 'CANCELLED' | 'NOT_CONFIRMED' | 'TOO_EARLY' | 'CLOSED'; reason: string };

/**
 * 지금 이 슬롯이 방문 확인을 받는지 판정한다.
 * 시간은 startAt·endAt으로만 본다(상태가 확정에서 운영완료로 넘어가는 시점과 무관).
 * 예시 슬롯은 시간 제한이 없다(시연에서 흐름을 체험할 수 있게 하려는 것).
 */
export function checkinWindow(slot: { status: SlotStatusKey; startAt: Date; endAt: Date; sample: boolean }, now: Date): CheckinWindow {
  if (slot.status === 'CANCELLED') return { ok: false, code: 'CANCELLED', reason: '취소된 일정이에요.' };
  if (slot.status !== 'CONFIRMED' && slot.status !== 'COMPLETED' && slot.status !== 'SETTLED') {
    return { ok: false, code: 'NOT_CONFIRMED', reason: '아직 확정되지 않은 일정이에요.' };
  }
  if (slot.sample) return { ok: true };
  const t = now.getTime();
  if (t < slot.startAt.getTime() - CHECKIN_OPENS_BEFORE_MIN * 60000) return { ok: false, code: 'TOO_EARLY', reason: '아직 열리지 않았어요.' };
  if (t > slot.endAt.getTime() + CHECKIN_CLOSES_AFTER_MIN * 60000) return { ok: false, code: 'CLOSED', reason: '방문 확인이 끝났어요.' };
  return { ok: true };
}

// ── 비율과 범위 ──

export interface Rate {
  /** 반올림한 정수 % */
  pct: number;
  /** 95% 윌슨 구간의 아래·위 (정수 %) */
  low: number;
  high: number;
}

/** 응답이 MIN_RESPONSES_FOR_RATE건 미만이면 비율을 만들지 않는다(null). */
export function rate(k: number, n: number): Rate | null {
  if (n < MIN_RESPONSES_FOR_RATE || n <= 0) return null;
  const z = 1.959964;
  const p = k / n;
  const denom = 1 + (z * z) / n;
  const center = (p + (z * z) / (2 * n)) / denom;
  const half = (z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n))) / denom;
  return {
    pct: Math.round(p * 100),
    low: Math.max(0, Math.round((center - half) * 100)),
    high: Math.min(100, Math.round((center + half) * 100)),
  };
}

/** 건수와, 표본이 충분할 때의 비율 */
export interface Share {
  k: number;
  n: number;
  rate: Rate | null;
}
const share = (k: number, n: number): Share => ({ k, n, rate: rate(k, n) });

// ── 한 번의 운영 ──

export interface CheckinAnswer {
  reason: VisitReasonKey | null;
  nextAction: NextActionKey | null;
}

export interface OutcomeRecord {
  headcount: number | null;
  merchantReaction: MerchantReactionKey | null;
  complaintCount: number | null;
}

/** 한 운영의 원자료 */
export interface RunRecord {
  checkins: CheckinAnswer[];
  outcome: OutcomeRecord | null;
}

export interface RunSummary {
  /** 관리자가 적은 현장 인원. 없으면 null */
  headcount: number | null;
  /** 방문 확인 건수 */
  checkins: number;
  /** 방문 확인 ÷ 현장 인원 (정수 %). 현장 인원이 없거나 0이면 null */
  participationPct: number | null;
  /** "이 콘텐츠 때문에 왔어요": FOR_CONTENT ÷ reason 응답 수 */
  forContent: Share;
  /** "그중 근처에서 더 쓸 예정": FOR_CONTENT이면서 소비 예정 ÷ FOR_CONTENT이면서 nextAction에 답한 수 */
  forContentSpend: Share;
  merchantReaction: MerchantReactionKey | null;
  complaintCount: number | null;
  /** 방문 확인이 현장 인원보다 많다. 관리자의 기록과 맞지 않으므로 누적에서 뺀다 */
  needsCheck: boolean;
}

function countAnswers(checkins: CheckinAnswer[]) {
  let reasonAnswered = 0;
  let forContent = 0;
  let forContentNextAnswered = 0;
  let forContentSpend = 0;
  for (const c of checkins) {
    if (c.reason) reasonAnswered += 1;
    if (c.reason === 'FOR_CONTENT') {
      forContent += 1;
      if (c.nextAction) {
        forContentNextAnswered += 1;
        if (SPEND_ACTIONS.has(c.nextAction)) forContentSpend += 1;
      }
    }
  }
  return { reasonAnswered, forContent, forContentNextAnswered, forContentSpend };
}

export function summarizeRun(run: RunRecord): RunSummary {
  const a = countAnswers(run.checkins);
  const headcount = run.outcome?.headcount ?? null;
  const checkins = run.checkins.length;
  return {
    headcount,
    checkins,
    participationPct: headcount != null && headcount > 0 ? Math.round((checkins / headcount) * 100) : null,
    forContent: share(a.forContent, a.reasonAnswered),
    forContentSpend: share(a.forContentSpend, a.forContentNextAnswered),
    merchantReaction: run.outcome?.merchantReaction ?? null,
    complaintCount: run.outcome?.complaintCount ?? null,
    needsCheck: headcount != null && checkins > headcount,
  };
}

// ── 누적 (운영자, 콘텐츠 유형) ──

export interface CumulativeSummary {
  /** 운영 횟수 */
  runs: number;
  /** 그중 현장 인원이 적힌 운영의 수 */
  recordedRuns: number;
  /** 운영당 현장 인원(중앙값). 기록된 운영이 없으면 null */
  headcountMedian: number | null;
  /** 누적에 포함된 운영(현장 인원이 있고 확인 필요가 아님)의 수 */
  verifiedRuns: number;
  /** 포함된 운영의 방문 확인 건수 합 */
  checkins: number;
  forContent: Share;
  forContentSpend: Share;
  reactions: Record<MerchantReactionKey, number>;
  /** 민원이 적힌 운영의 수와 그 합계 */
  complaintRuns: number;
  complaints: number;
}

function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const s = [...values].sort((x, y) => x - y);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : Math.round((s[mid - 1] + s[mid]) / 2);
}

/**
 * 여러 운영을 합친다.
 * 시민 응답은 "현장 인원이 적혀 있고 방문 확인이 현장 인원을 넘지 않는 운영"의 것만 모은다.
 * 관리자의 기록과 대조할 수 없는 응답을 심사에 쓰지 않기 위해서다.
 */
export function summarizeRuns(runs: RunRecord[]): CumulativeSummary {
  const headcounts: number[] = [];
  const reactions: Record<MerchantReactionKey, number> = { HELPED: 0, NEUTRAL: 0, HURT: 0 };
  const verified: CheckinAnswer[] = [];
  let verifiedRuns = 0;
  let complaintRuns = 0;
  let complaints = 0;
  for (const run of runs) {
    const o = run.outcome;
    if (o?.headcount != null) {
      headcounts.push(o.headcount);
      if (run.checkins.length <= o.headcount) {
        verifiedRuns += 1;
        verified.push(...run.checkins);
      }
    }
    if (o?.merchantReaction) reactions[o.merchantReaction] += 1;
    if (o?.complaintCount != null) {
      complaintRuns += 1;
      complaints += o.complaintCount;
    }
  }
  const a = countAnswers(verified);
  return {
    runs: runs.length,
    recordedRuns: headcounts.length,
    headcountMedian: median(headcounts),
    verifiedRuns,
    checkins: verified.length,
    forContent: share(a.forContent, a.reasonAnswered),
    forContentSpend: share(a.forContentSpend, a.forContentNextAnswered),
    reactions,
    complaintRuns,
    complaints,
  };
}
