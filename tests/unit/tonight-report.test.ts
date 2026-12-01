import { describe, expect, it } from 'vitest';
import { compareOperation, nightlyStats, pctDiff, type SnapshotPoint } from '@/lib/domain/report';
import { classifyTonight, groupTonight, startsInLabel, tonightBoundary } from '@/lib/domain/tonight';
import { fromKst } from '@/lib/time';

const kst = (d: string, t: string) => fromKst(d, t)!;

describe('오늘 밤 분류', () => {
  const now = kst('2026-12-01', '19:00');
  it('진행 중 / 곧 시작 / 이번 주 / 제외', () => {
    expect(classifyTonight(now, { startAt: kst('2026-12-01', '18:00'), endAt: kst('2026-12-01', '21:00') })).toBe('NOW');
    expect(classifyTonight(now, { startAt: kst('2026-12-01', '20:00'), endAt: kst('2026-12-01', '22:00') })).toBe('SOON');
    expect(classifyTonight(now, { startAt: kst('2026-12-03', '19:00'), endAt: kst('2026-12-03', '22:00') })).toBe('WEEK');
    expect(classifyTonight(now, { startAt: kst('2026-12-01', '15:00'), endAt: kst('2026-12-01', '18:30') })).toBeNull();
    expect(classifyTonight(now, { startAt: kst('2026-12-09', '19:00'), endAt: kst('2026-12-09', '22:00') })).toBeNull();
  });
  it('자정을 넘겨 새벽에 시작하는 일정도 오늘 밤에 속한다', () => {
    expect(classifyTonight(now, { startAt: kst('2026-12-02', '00:30'), endAt: kst('2026-12-02', '02:00') })).toBe('SOON');
    expect(classifyTonight(now, { startAt: kst('2026-12-02', '06:00'), endAt: kst('2026-12-02', '08:00') })).toBe('WEEK');
  });
  it('경계는 달력상 오늘의 다음 날 06시', () => {
    expect(tonightBoundary(now).getTime()).toBe(kst('2026-12-02', '06:00').getTime());
    expect(tonightBoundary(kst('2026-12-02', '00:30')).getTime()).toBe(kst('2026-12-03', '06:00').getTime());
  });
  it('끝나는 순간에는 제외하고 시작하는 순간에는 진행 중', () => {
    expect(classifyTonight(now, { startAt: kst('2026-12-01', '17:00'), endAt: now })).toBeNull();
    expect(classifyTonight(now, { startAt: now, endAt: kst('2026-12-01', '21:00') })).toBe('NOW');
  });
  it('구간별로 묶고 시작 시각순으로 정렬한다', () => {
    const g = groupTonight(now, [
      { id: 'b', startAt: kst('2026-12-01', '21:00'), endAt: kst('2026-12-01', '23:00') },
      { id: 'a', startAt: kst('2026-12-01', '20:00'), endAt: kst('2026-12-01', '22:00') },
      { id: 'n', startAt: kst('2026-12-01', '18:00'), endAt: kst('2026-12-01', '20:00') },
      { id: 'x', startAt: kst('2026-11-30', '18:00'), endAt: kst('2026-11-30', '20:00') },
    ]);
    expect(g.NOW.map((s) => s.id)).toEqual(['n']);
    expect(g.SOON.map((s) => s.id)).toEqual(['a', 'b']);
    expect(g.WEEK).toEqual([]);
  });
  it('남은 시간 표현', () => {
    expect(startsInLabel(now, kst('2026-12-01', '19:40'))).toBe('40분 뒤 시작');
    expect(startsInLabel(now, kst('2026-12-01', '21:00'))).toBe('2시간 뒤 시작');
    expect(startsInLabel(now, kst('2026-12-01', '18:00'))).toBe('진행 중');
    expect(startsInLabel(now, kst('2026-12-04', '19:00'))).toBe('3일 뒤');
  });
});

describe('효과 리포트 집계', () => {
  const pt = (d: string, t: string, pop: number, cnt: number | null = 10): SnapshotPoint => ({
    observedAt: kst(d, t),
    popMin: pop - 500,
    popMax: pop + 500,
    payCnt: cnt,
    payAmtMin: cnt == null ? null : cnt * 10000,
    payAmtMax: cnt == null ? null : cnt * 12000,
  });

  it('야간(17시 이후) 스냅샷만 날짜별로 평균한다', () => {
    const stats = nightlyStats([
      pt('2026-12-01', '14:00', 99999), // 낮 → 제외
      pt('2026-12-01', '18:00', 1000),
      pt('2026-12-01', '21:00', 3000),
      pt('2026-12-02', '20:00', 5000, null),
    ]);
    expect(stats).toHaveLength(2);
    expect(stats[0]).toMatchObject({ date: '2026-12-01', samples: 2, avgPop: 2000, peakPop: 3500, avgPayCnt: 10 });
    expect(stats[0].avgPayAmt).toBe(110000);
    expect(stats[1].avgPayCnt).toBeNull();
    expect(stats[0].dow).toBe(2); // 화요일
  });

  it('운영일과 비운영일 평균을 비교한다', () => {
    const nightly = nightlyStats([
      pt('2026-12-01', '19:00', 1000),
      pt('2026-12-02', '19:00', 1000),
      pt('2026-12-03', '19:00', 1000),
      pt('2026-12-04', '19:00', 1500, 15),
      pt('2026-12-05', '19:00', 1500, 15),
      pt('2026-12-06', '19:00', 1500, 15),
    ]);
    const c = compareOperation(nightly, new Set(['2026-12-04', '2026-12-05', '2026-12-06']));
    expect(c.op.days).toBe(3);
    expect(c.nonOp.days).toBe(3);
    expect(c.diffPct.pop).toBe(50);
    expect(c.diffPct.payCnt).toBe(50);
    expect(c.caveats.some((x) => x.includes('표본이 적어요'))).toBe(false);
  });

  it('표본이 적으면 주의 문구를 붙인다', () => {
    const nightly = nightlyStats([pt('2026-12-01', '19:00', 1000), pt('2026-12-02', '19:00', 2000)]);
    const c = compareOperation(nightly, new Set(['2026-12-02']));
    expect(c.diffPct.pop).toBe(100);
    expect(c.caveats.some((x) => x.includes('표본이 적어요'))).toBe(true);
  });

  it('같은 요일끼리의 비교를 따로 계산한다', () => {
    const nightly = nightlyStats([
      pt('2026-12-04', '19:00', 2000), // 금, 비운영
      pt('2026-12-11', '19:00', 3000), // 금, 운영
      pt('2026-12-07', '19:00', 500), // 월, 비운영
    ]);
    const c = compareOperation(nightly, new Set(['2026-12-11']));
    expect(c.sameDowPairs).toBe(1);
    expect(c.sameDowPopDiffPct).toBe(50);
    expect(c.diffPct.pop).toBe(140); // 전체 비운영 평균(1250) 대비
  });

  it('한쪽 그룹이 없으면 변화율은 null', () => {
    const nightly = nightlyStats([pt('2026-12-01', '19:00', 1000)]);
    const c = compareOperation(nightly, new Set());
    expect(c.diffPct.pop).toBeNull();
    expect(c.op.days).toBe(0);
    expect(pctDiff(10, 0)).toBeNull();
  });
});
