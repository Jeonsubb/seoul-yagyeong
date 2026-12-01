// 슬롯 상태 전이 규칙. 모집중 → 심사중 → 확정 → 운영완료 → 정산완료.
// 순수 함수만 두고, DB 반영은 서버 액션과 수집기가 이 규칙을 거쳐서 한다.

export type SlotStatusKey = 'RECRUITING' | 'REVIEWING' | 'CONFIRMED' | 'COMPLETED' | 'SETTLED' | 'CANCELLED';

export type SlotEvent =
  | 'CLOSE_RECRUITING' // 모집 마감 (관리자 또는 마감일 경과)
  | 'REOPEN' // 다시 모집
  | 'CONFIRM' // 지원자 1명 수락
  | 'COMPLETE' // 운영 종료
  | 'SETTLE' // 정산 완료
  | 'CANCEL'; // 취소

export const SLOT_FLOW: SlotStatusKey[] = ['RECRUITING', 'REVIEWING', 'CONFIRMED', 'COMPLETED', 'SETTLED'];

export const SLOT_STATUS_LABEL: Record<SlotStatusKey, string> = {
  RECRUITING: '모집중',
  REVIEWING: '심사중',
  CONFIRMED: '확정',
  COMPLETED: '운영완료',
  SETTLED: '정산완료',
  CANCELLED: '취소',
};

const TRANSITIONS: Record<SlotStatusKey, Partial<Record<SlotEvent, SlotStatusKey>>> = {
  RECRUITING: { CLOSE_RECRUITING: 'REVIEWING', CANCEL: 'CANCELLED' },
  REVIEWING: { CONFIRM: 'CONFIRMED', REOPEN: 'RECRUITING', CANCEL: 'CANCELLED' },
  CONFIRMED: { COMPLETE: 'COMPLETED', CANCEL: 'CANCELLED' },
  COMPLETED: { SETTLE: 'SETTLED' },
  SETTLED: {},
  CANCELLED: {},
};

/** 전이 결과 상태. 허용되지 않는 전이면 null. */
export function nextSlotStatus(current: SlotStatusKey, event: SlotEvent): SlotStatusKey | null {
  return TRANSITIONS[current]?.[event] ?? null;
}

export function allowedSlotEvents(current: SlotStatusKey): SlotEvent[] {
  return Object.keys(TRANSITIONS[current] ?? {}) as SlotEvent[];
}

export interface SlotTimes {
  status: SlotStatusKey;
  startAt: Date;
  endAt: Date;
  applyDeadline: Date;
}

/**
 * 시간 경과로 자동 발생하는 전이.
 *  - 모집중인데 마감일이 지남 → 심사중
 *  - 확정인데 종료 시각이 지남 → 운영완료
 * 해당 없으면 null.
 */
export function dueAutoEvent(slot: SlotTimes, now: Date): SlotEvent | null {
  if (slot.status === 'RECRUITING' && slot.applyDeadline.getTime() <= now.getTime()) return 'CLOSE_RECRUITING';
  if (slot.status === 'CONFIRMED' && slot.endAt.getTime() <= now.getTime()) return 'COMPLETE';
  return null;
}

/** 이벤트별 추가 조건(시간·지원자 수)을 확인한다. */
export function checkSlotEvent(
  slot: SlotTimes,
  event: SlotEvent,
  ctx: { now: Date; hasAcceptedCandidate?: boolean },
): { ok: true; next: SlotStatusKey } | { ok: false; reason: string } {
  const next = nextSlotStatus(slot.status, event);
  if (!next) {
    return { ok: false, reason: `${SLOT_STATUS_LABEL[slot.status]} 상태에서는 할 수 없는 작업이에요.` };
  }
  const now = ctx.now.getTime();
  switch (event) {
    case 'CONFIRM':
      if (!ctx.hasAcceptedCandidate) return { ok: false, reason: '수락할 지원서가 없어요.' };
      if (slot.endAt.getTime() <= now) return { ok: false, reason: '이미 지난 일정은 확정할 수 없어요.' };
      break;
    case 'REOPEN':
      if (slot.applyDeadline.getTime() <= now) return { ok: false, reason: '모집 마감일을 미래로 바꾼 뒤 다시 모집해 주세요.' };
      break;
    case 'COMPLETE':
      if (slot.endAt.getTime() > now) return { ok: false, reason: '운영 종료 시각이 지난 뒤에 완료할 수 있어요.' };
      break;
    case 'CANCEL':
      if (slot.status === 'CONFIRMED' && slot.startAt.getTime() <= now) {
        return { ok: false, reason: '이미 시작한 일정은 취소할 수 없어요.' };
      }
      break;
  }
  return { ok: true, next };
}

/** 슬롯 등록·수정 시 시간값 검증 */
export function validateSlotTimes(
  input: { startAt: Date; endAt: Date; applyDeadline: Date },
  now: Date,
): string | null {
  const durMin = (input.endAt.getTime() - input.startAt.getTime()) / 60000;
  if (durMin <= 0) return '종료 시각은 시작 시각보다 뒤여야 해요.';
  if (durMin < 30) return '운영 시간은 30분 이상이어야 해요.';
  if (durMin > 12 * 60) return '운영 시간은 12시간을 넘을 수 없어요.';
  if (input.startAt.getTime() <= now.getTime()) return '시작 시각은 지금보다 뒤여야 해요.';
  if (input.applyDeadline.getTime() >= input.startAt.getTime()) return '모집 마감은 시작 시각보다 앞이어야 해요.';
  if (input.applyDeadline.getTime() <= now.getTime()) return '모집 마감은 지금보다 뒤여야 해요.';
  return null;
}
