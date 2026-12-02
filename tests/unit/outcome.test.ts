import { describe, expect, it } from 'vitest';
import {
  CHECKIN_CLOSES_AFTER_MIN,
  CHECKIN_OPENS_BEFORE_MIN,
  checkinWindow,
  MIN_RESPONSES_FOR_RATE,
  rate,
  summarizeRun,
  summarizeRuns,
  type CheckinAnswer,
  type RunRecord,
} from '@/lib/domain/outcome';

const T = (iso: string) => new Date(iso);
const slot = (over: Partial<Parameters<typeof checkinWindow>[0]> = {}) => ({
  status: 'CONFIRMED' as const,
  startAt: T('2026-12-05T10:00:00Z'),
  endAt: T('2026-12-05T13:00:00Z'),
  sample: false,
  ...over,
});
const min = (d: Date, m: number) => new Date(d.getTime() + m * 60000);

describe('방문 확인을 받는 조건', () => {
  const s = slot();
  it('시작 30분 전부터 종료 2시간 뒤까지 받는다(경계 포함)', () => {
    expect(checkinWindow(s, min(s.startAt, -CHECKIN_OPENS_BEFORE_MIN)).ok).toBe(true);
    expect(checkinWindow(s, min(s.startAt, 60)).ok).toBe(true);
    expect(checkinWindow(s, min(s.endAt, CHECKIN_CLOSES_AFTER_MIN)).ok).toBe(true);
  });
  it('그보다 이르면 "아직 열리지 않았어요"', () => {
    const r = checkinWindow(s, min(s.startAt, -CHECKIN_OPENS_BEFORE_MIN - 1));
    expect(r).toMatchObject({ ok: false, code: 'TOO_EARLY', reason: '아직 열리지 않았어요.' });
  });
  it('그보다 늦으면 "방문 확인이 끝났어요"', () => {
    const r = checkinWindow(s, min(s.endAt, CHECKIN_CLOSES_AFTER_MIN + 1));
    expect(r).toMatchObject({ ok: false, code: 'CLOSED', reason: '방문 확인이 끝났어요.' });
  });
  it('상태가 운영완료·정산완료로 넘어가도 시간 안이면 받는다', () => {
    expect(checkinWindow(slot({ status: 'COMPLETED' }), min(s.endAt, 30)).ok).toBe(true);
    expect(checkinWindow(slot({ status: 'SETTLED' }), min(s.endAt, 30)).ok).toBe(true);
  });
  it('확정 전과 취소는 시간과 무관하게 거부한다', () => {
    expect(checkinWindow(slot({ status: 'RECRUITING' }), min(s.startAt, 10))).toMatchObject({ ok: false, code: 'NOT_CONFIRMED' });
    expect(checkinWindow(slot({ status: 'REVIEWING' }), min(s.startAt, 10))).toMatchObject({ ok: false, code: 'NOT_CONFIRMED' });
    expect(checkinWindow(slot({ status: 'CANCELLED' }), min(s.startAt, 10))).toMatchObject({ ok: false, code: 'CANCELLED' });
  });
  it('예시 슬롯은 시간 제한이 없지만 상태 조건은 그대로다', () => {
    expect(checkinWindow(slot({ sample: true }), T('2026-11-01T00:00:00Z')).ok).toBe(true);
    expect(checkinWindow(slot({ sample: true }), T('2027-01-01T00:00:00Z')).ok).toBe(true);
    expect(checkinWindow(slot({ sample: true, status: 'CANCELLED' }), min(s.startAt, 10)).ok).toBe(false);
    expect(checkinWindow(slot({ sample: true, status: 'RECRUITING' }), min(s.startAt, 10)).ok).toBe(false);
  });
});

describe('비율과 범위', () => {
  it('20건 미만이면 비율을 만들지 않는다', () => {
    expect(MIN_RESPONSES_FOR_RATE).toBe(20);
    expect(rate(10, 19)).toBeNull();
    expect(rate(0, 0)).toBeNull();
    expect(rate(10, 20)).not.toBeNull();
  });
  it('윌슨 95% 구간을 정수 %로 돌려준다', () => {
    // 설계 문서의 예: 30건 중 18건 → 60% (범위 42~75%)
    expect(rate(18, 30)).toEqual({ pct: 60, low: 42, high: 75 });
    expect(rate(10, 20)).toEqual({ pct: 50, low: 30, high: 70 });
  });
  it('0%와 100%에서도 범위가 0~100을 벗어나지 않는다', () => {
    const zero = rate(0, 25)!;
    const all = rate(25, 25)!;
    expect(zero.pct).toBe(0);
    expect(zero.low).toBe(0);
    expect(zero.high).toBeGreaterThan(0);
    expect(all.pct).toBe(100);
    expect(all.high).toBe(100);
    expect(all.low).toBeLessThan(100);
  });
});

const many = (n: number, a: CheckinAnswer): CheckinAnswer[] => Array.from({ length: n }, () => ({ ...a }));

describe('한 번의 운영', () => {
  it('현장 인원이 없으면 참여율을 만들지 않고 확인 필요도 아니다', () => {
    const r = summarizeRun({ checkins: many(3, { reason: null, nextAction: null }), outcome: null });
    expect(r).toMatchObject({ headcount: null, checkins: 3, participationPct: null, needsCheck: false, complaintCount: null, merchantReaction: null });
  });
  it('참여율은 방문 확인 ÷ 현장 인원', () => {
    const r = summarizeRun({ checkins: many(24, { reason: null, nextAction: null }), outcome: { headcount: 80, merchantReaction: 'HELPED', complaintCount: 0 } });
    expect(r.participationPct).toBe(30);
    expect(r.complaintCount).toBe(0);
    expect(r.merchantReaction).toBe('HELPED');
  });
  it('방문 확인이 현장 인원보다 많으면 확인 필요', () => {
    const r = summarizeRun({ checkins: many(51, { reason: null, nextAction: null }), outcome: { headcount: 50, merchantReaction: null, complaintCount: null } });
    expect(r.needsCheck).toBe(true);
    expect(summarizeRun({ checkins: many(50, { reason: null, nextAction: null }), outcome: { headcount: 50, merchantReaction: null, complaintCount: null } }).needsCheck).toBe(false);
  });
  it('"이 콘텐츠 때문에 왔어요"의 분모는 이유에 답한 사람이다', () => {
    const r = summarizeRun({
      checkins: [...many(12, { reason: 'FOR_CONTENT', nextAction: null }), ...many(8, { reason: 'ALREADY_HERE', nextAction: null }), ...many(5, { reason: null, nextAction: 'DINING' })],
      outcome: null,
    });
    expect(r.forContent).toMatchObject({ k: 12, n: 20 });
    expect(r.forContent.rate?.pct).toBe(60);
  });
  it('근처 소비는 "이 콘텐츠 때문에 온 사람"만으로 계산한다(원래 올 사람의 식사는 넣지 않는다)', () => {
    const r = summarizeRun({
      checkins: [
        // 먹자골목에 원래 먹으러 온 사람들: 소비 예정이지만 콘텐츠의 성과가 아니다
        ...many(25, { reason: 'ALREADY_HERE', nextAction: 'DINING' }),
        // 콘텐츠 때문에 온 사람들
        ...many(6, { reason: 'FOR_CONTENT', nextAction: 'DINING' }),
        ...many(2, { reason: 'FOR_CONTENT', nextAction: 'CAFE' }),
        ...many(1, { reason: 'FOR_CONTENT', nextAction: 'SHOPPING' }),
        ...many(4, { reason: 'FOR_CONTENT', nextAction: 'OTHER_CONTENT' }),
        ...many(7, { reason: 'FOR_CONTENT', nextAction: 'HOME' }),
        ...many(3, { reason: 'FOR_CONTENT', nextAction: null }),
      ],
      outcome: null,
    });
    // 분모: 콘텐츠 때문에 왔고 다음 행선지에 답한 20명. 분자: 식사 6 + 카페 2 + 쇼핑 1
    expect(r.forContentSpend).toMatchObject({ k: 9, n: 20 });
    expect(r.forContentSpend.rate?.pct).toBe(45);
    expect(r.forContent).toMatchObject({ k: 23, n: 48 });
  });
  it('응답이 20건 미만이면 건수만 있고 비율은 없다', () => {
    const r = summarizeRun({ checkins: many(19, { reason: 'FOR_CONTENT', nextAction: 'DINING' }), outcome: null });
    expect(r.forContent).toEqual({ k: 19, n: 19, rate: null });
    expect(r.forContentSpend).toEqual({ k: 19, n: 19, rate: null });
  });
});

describe('누적', () => {
  const run = (checkins: CheckinAnswer[], outcome: RunRecord['outcome']): RunRecord => ({ checkins, outcome });
  const good = many(10, { reason: 'FOR_CONTENT', nextAction: 'DINING' });

  it('운영 횟수, 기록된 운영, 운영당 현장 인원(중앙값)', () => {
    const s = summarizeRuns([
      run(good, { headcount: 40, merchantReaction: 'HELPED', complaintCount: 0 }),
      run(good, { headcount: 100, merchantReaction: 'NEUTRAL', complaintCount: 1 }),
      run(good, { headcount: 60, merchantReaction: 'HURT', complaintCount: null }),
      run(good, null),
    ]);
    expect(s.runs).toBe(4);
    expect(s.recordedRuns).toBe(3);
    expect(s.headcountMedian).toBe(60);
    expect(s.reactions).toEqual({ HELPED: 1, NEUTRAL: 1, HURT: 1 });
    expect(s.complaintRuns).toBe(2);
    expect(s.complaints).toBe(1);
  });
  it('현장 인원이 없는 운영의 시민 응답은 누적에 넣지 않는다', () => {
    const s = summarizeRuns([run(good, { headcount: 40, merchantReaction: null, complaintCount: null }), run(many(30, { reason: 'ALREADY_HERE', nextAction: 'HOME' }), null)]);
    expect(s.verifiedRuns).toBe(1);
    expect(s.checkins).toBe(10);
    expect(s.forContent).toMatchObject({ k: 10, n: 10 });
  });
  it('방문 확인이 현장 인원을 넘는 운영(가짜 응답으로 채워진 경우)은 누적에서 빠진다', () => {
    const flooded = many(500, { reason: 'ALREADY_HERE', nextAction: 'HOME' });
    const s = summarizeRuns([
      run(many(20, { reason: 'FOR_CONTENT', nextAction: 'DINING' }), { headcount: 60, merchantReaction: null, complaintCount: null }),
      run(flooded, { headcount: 50, merchantReaction: null, complaintCount: null }),
    ]);
    expect(s.runs).toBe(2);
    expect(s.recordedRuns).toBe(2);
    expect(s.verifiedRuns).toBe(1);
    expect(s.checkins).toBe(20);
    expect(s.forContent.rate?.pct).toBe(100);
  });
  it('운영이 없으면 모두 0이고 비율은 없다', () => {
    const s = summarizeRuns([]);
    expect(s).toMatchObject({ runs: 0, recordedRuns: 0, headcountMedian: null, verifiedRuns: 0, checkins: 0, complaints: 0 });
    expect(s.forContent.rate).toBeNull();
  });
  it('여러 운영의 응답을 합쳐 20건이 넘으면 비율이 나온다', () => {
    const s = summarizeRuns([
      run(many(12, { reason: 'FOR_CONTENT', nextAction: 'CAFE' }), { headcount: 50, merchantReaction: null, complaintCount: null }),
      run(many(12, { reason: 'ALREADY_HERE', nextAction: 'DINING' }), { headcount: 50, merchantReaction: null, complaintCount: null }),
    ]);
    expect(s.forContent).toMatchObject({ k: 12, n: 24 });
    expect(s.forContent.rate?.pct).toBe(50);
    expect(s.forContentSpend).toMatchObject({ k: 12, n: 12, rate: null });
  });
});
