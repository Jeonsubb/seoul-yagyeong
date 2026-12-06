import { describe, expect, it } from 'vitest';
import { LIVING_NIGHT_HOURS, livingNightly, normalizeLivingPop } from '@/lib/domain/living-pop';
import { compareOperation } from '@/lib/domain/report';

describe('생활인구 행 정규화', () => {
  const row = { YMD: '20261201', TT: '20', H_DNG_CD: '11320514     ', SPOP: '30208.44', M20: '100.5', M25: '200', M30: '300', M35: '400', F20: '110', F25: '210', F30: '310', F35: '410', M40: '999' };
  it('날짜·시간·행정동 코드·합계를 읽고 20~39세를 더한다', () => {
    expect(normalizeLivingPop(row)).toEqual({ dongCd: '11320514', date: '2026-12-01', hour: 20, pop: 30208.4, pop2030: 2040.5 });
  });
  it('읽을 수 없는 행은 버린다', () => {
    expect(normalizeLivingPop({ ...row, YMD: '2026-12-01' })).toBeNull();
    expect(normalizeLivingPop({ ...row, TT: '24' })).toBeNull();
    expect(normalizeLivingPop({ ...row, H_DNG_CD: '1132' })).toBeNull();
    expect(normalizeLivingPop({ ...row, SPOP: '*' })).toBeNull();
  });
  it('연령대 칸이 가려져 있으면 읽히는 값만 더한다', () => {
    expect(normalizeLivingPop({ ...row, M20: '*', F20: '*' })?.pop2030).toBe(1830);
  });
  it('받아 두는 시간대는 17~23시다', () => {
    expect(LIVING_NIGHT_HOURS).toEqual([17, 18, 19, 20, 21, 22, 23]);
  });
});

describe('야간 생활인구 집계와 비교', () => {
  const day = (date: string, pop: number, young = pop * 0.3) => LIVING_NIGHT_HOURS.map((hour) => ({ date, hour, pop, pop2030: young }));
  it('날짜별 야간 평균과 20~30대 비중', () => {
    const n = livingNightly([...day('2026-11-27', 30000), { date: '2026-11-27', hour: 10, pop: 99999, pop2030: 0 }]);
    expect(n).toHaveLength(1);
    // 2026-11-27은 금요일(5). 낮 시간대는 세지 않는다
    expect(n[0]).toMatchObject({ date: '2026-11-27', dow: 5, samples: 7, avgPop: 30000, peakPop: 30000, share2030: 30, avgPayCnt: null });
  });
  it('운영일과 같은 요일의 비운영일을 비교한다', () => {
    // 금요일 11.20(비운영) 30,000 → 금요일 11.27(운영) 33,000: +10%
    const nightly = livingNightly([...day('2026-11-20', 30000), ...day('2026-11-27', 33000), ...day('2026-11-25', 20000)]);
    const cmp = compareOperation(nightly, new Set(['2026-11-27']));
    expect(cmp.op).toMatchObject({ days: 1, avgPop: 33000 });
    expect(cmp.nonOp.days).toBe(2);
    expect(cmp.sameDowPopDiffPct).toBe(10);
    expect(cmp.sameDowPairs).toBe(1);
  });
});
