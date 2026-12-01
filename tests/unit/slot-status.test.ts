import { describe, expect, it } from 'vitest';
import {
  allowedSlotEvents,
  checkSlotEvent,
  dueAutoEvent,
  nextSlotStatus,
  SLOT_FLOW,
  validateSlotTimes,
  type SlotStatusKey,
  type SlotTimes,
} from '@/lib/domain/slot-status';

const T = (iso: string) => new Date(iso);
const now = T('2026-12-01T09:00:00Z'); // KST 18:00

const slot = (over: Partial<SlotTimes> = {}): SlotTimes => ({
  status: 'RECRUITING',
  startAt: T('2026-12-05T10:00:00Z'),
  endAt: T('2026-12-05T13:00:00Z'),
  applyDeadline: T('2026-12-03T14:59:00Z'),
  ...over,
});

describe('슬롯 상태 전이', () => {
  it('정상 흐름: 모집중 → 심사중 → 확정 → 운영완료 → 정산완료', () => {
    const events = ['CLOSE_RECRUITING', 'CONFIRM', 'COMPLETE', 'SETTLE'] as const;
    let s: SlotStatusKey = 'RECRUITING';
    const visited: SlotStatusKey[] = [s];
    for (const e of events) {
      const n = nextSlotStatus(s, e);
      expect(n).not.toBeNull();
      s = n!;
      visited.push(s);
    }
    expect(visited).toEqual(SLOT_FLOW);
  });

  it('단계를 건너뛸 수 없다', () => {
    expect(nextSlotStatus('RECRUITING', 'CONFIRM')).toBeNull();
    expect(nextSlotStatus('RECRUITING', 'COMPLETE')).toBeNull();
    expect(nextSlotStatus('REVIEWING', 'SETTLE')).toBeNull();
    expect(nextSlotStatus('CONFIRMED', 'SETTLE')).toBeNull();
  });

  it('되돌릴 수 있는 전이는 심사중 → 모집중뿐이다', () => {
    expect(nextSlotStatus('REVIEWING', 'REOPEN')).toBe('RECRUITING');
    expect(nextSlotStatus('CONFIRMED', 'REOPEN')).toBeNull();
    expect(nextSlotStatus('COMPLETED', 'REOPEN')).toBeNull();
  });

  it('정산완료와 취소는 종료 상태다', () => {
    expect(allowedSlotEvents('SETTLED')).toEqual([]);
    expect(allowedSlotEvents('CANCELLED')).toEqual([]);
  });

  it('운영완료 이후에는 취소할 수 없다', () => {
    expect(nextSlotStatus('COMPLETED', 'CANCEL')).toBeNull();
    expect(nextSlotStatus('CONFIRMED', 'CANCEL')).toBe('CANCELLED');
  });
});

describe('시간 경과 자동 전이', () => {
  it('모집 마감이 지나면 심사중으로', () => {
    expect(dueAutoEvent(slot({ applyDeadline: T('2026-12-01T08:59:00Z') }), now)).toBe('CLOSE_RECRUITING');
    expect(dueAutoEvent(slot(), now)).toBeNull();
  });
  it('확정 일정의 종료 시각이 지나면 운영완료로', () => {
    const s = slot({ status: 'CONFIRMED', startAt: T('2026-12-01T05:00:00Z'), endAt: T('2026-12-01T08:00:00Z') });
    expect(dueAutoEvent(s, now)).toBe('COMPLETE');
  });
  it('심사중은 시간만으로 넘어가지 않는다', () => {
    expect(dueAutoEvent(slot({ status: 'REVIEWING', applyDeadline: T('2026-11-01T00:00:00Z') }), now)).toBeNull();
  });
});

describe('checkSlotEvent', () => {
  it('수락할 지원서가 없으면 확정할 수 없다', () => {
    const r = checkSlotEvent(slot({ status: 'REVIEWING' }), 'CONFIRM', { now, hasAcceptedCandidate: false });
    expect(r.ok).toBe(false);
  });
  it('지원서가 있으면 확정된다', () => {
    const r = checkSlotEvent(slot({ status: 'REVIEWING' }), 'CONFIRM', { now, hasAcceptedCandidate: true });
    expect(r).toEqual({ ok: true, next: 'CONFIRMED' });
  });
  it('이미 끝난 일정은 확정할 수 없다', () => {
    const past = slot({ status: 'REVIEWING', startAt: T('2026-11-30T10:00:00Z'), endAt: T('2026-11-30T13:00:00Z') });
    expect(checkSlotEvent(past, 'CONFIRM', { now, hasAcceptedCandidate: true }).ok).toBe(false);
  });
  it('종료 전에는 운영완료 처리할 수 없다', () => {
    expect(checkSlotEvent(slot({ status: 'CONFIRMED' }), 'COMPLETE', { now }).ok).toBe(false);
  });
  it('시작한 확정 일정은 취소할 수 없다', () => {
    const running = slot({ status: 'CONFIRMED', startAt: T('2026-12-01T08:00:00Z'), endAt: T('2026-12-01T12:00:00Z') });
    expect(checkSlotEvent(running, 'CANCEL', { now }).ok).toBe(false);
    expect(checkSlotEvent(slot({ status: 'CONFIRMED' }), 'CANCEL', { now }).ok).toBe(true);
  });
  it('마감일이 지난 채로는 다시 모집할 수 없다', () => {
    const r = checkSlotEvent(slot({ status: 'REVIEWING', applyDeadline: T('2026-11-30T00:00:00Z') }), 'REOPEN', { now });
    expect(r.ok).toBe(false);
  });
  it('허용되지 않는 전이는 이유와 함께 거부한다', () => {
    const r = checkSlotEvent(slot(), 'SETTLE', { now });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toContain('모집중');
  });
});

describe('validateSlotTimes', () => {
  const base = { startAt: T('2026-12-05T10:00:00Z'), endAt: T('2026-12-05T13:00:00Z'), applyDeadline: T('2026-12-03T00:00:00Z') };
  it('정상 입력은 통과', () => expect(validateSlotTimes(base, now)).toBeNull());
  it('종료가 시작보다 앞이면 거부', () =>
    expect(validateSlotTimes({ ...base, endAt: T('2026-12-05T09:00:00Z') }, now)).not.toBeNull());
  it('30분 미만은 거부', () =>
    expect(validateSlotTimes({ ...base, endAt: T('2026-12-05T10:20:00Z') }, now)).not.toBeNull());
  it('12시간 초과는 거부', () =>
    expect(validateSlotTimes({ ...base, endAt: T('2026-12-06T00:00:00Z') }, now)).not.toBeNull());
  it('과거 시작은 거부', () =>
    expect(
      validateSlotTimes({ startAt: T('2026-11-30T10:00:00Z'), endAt: T('2026-11-30T12:00:00Z'), applyDeadline: T('2026-11-29T00:00:00Z') }, now),
    ).not.toBeNull());
  it('마감이 시작 이후면 거부', () =>
    expect(validateSlotTimes({ ...base, applyDeadline: T('2026-12-05T11:00:00Z') }, now)).not.toBeNull());
});
