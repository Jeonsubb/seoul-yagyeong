import { describe, expect, it } from 'vitest';
import {
  cmrclIndex,
  combineScore,
  computeNightScores,
  congestIndex,
  industryCategory,
  liveAdjustment,
  percentileRanker,
  scoreBand,
  type LiveSignal,
} from '@/lib/domain/score';

describe('percentileRanker', () => {
  it('동점은 중간 순위로 처리한다', () => {
    const rank = percentileRanker([0, 0, 10, 20]);
    expect(rank(0)).toBe(25); // (0 + 2/2) / 4
    expect(rank(10)).toBe(62.5);
    expect(rank(20)).toBe(87.5);
  });

  it('값이 클수록 순위가 내려가지 않는다(단조성)', () => {
    const values = [3, 1, 4, 1, 5, 9, 2, 6];
    const rank = percentileRanker(values);
    const sorted = [...values].sort((a, b) => a - b);
    for (let i = 1; i < sorted.length; i++) expect(rank(sorted[i])).toBeGreaterThanOrEqual(rank(sorted[i - 1]));
  });

  it('분포가 비어 있으면 50을 돌려준다', () => {
    expect(percentileRanker([])(3)).toBe(50);
  });
});

describe('combineScore', () => {
  it('부족 = 0.6·공급부족 + 0.4·격차, 기본점수 = √(수요×부족)', () => {
    const { shortage, base } = combineScore(64, 100, 100);
    expect(shortage).toBe(100);
    expect(base).toBe(80);
    expect(combineScore(50, 50, 100).shortage).toBeCloseTo(70);
  });

  it('수요가 0이면 부족이 아무리 커도 0점이다', () => {
    expect(combineScore(0, 100, 100).base).toBe(0);
  });

  it('부족이 0이면 수요가 아무리 커도 0점이다', () => {
    expect(combineScore(100, 0, 0).base).toBe(0);
  });
});

describe('liveAdjustment', () => {
  const sig = (over: Partial<LiveSignal>): LiveSignal => ({
    hotspotCd: 'POI001',
    hotspotName: '테스트',
    distanceM: 300,
    samples: 10,
    congestIdx: 1,
    cmrclIdx: 0,
    ...over,
  });

  it('붐비는데 결제가 한산하면 최대 +10', () => {
    expect(liveAdjustment(sig({}))).toEqual({ adj: 10, applied: true });
  });
  it('한산한데 결제가 활발하면 음수', () => {
    expect(liveAdjustment(sig({ congestIdx: 0, cmrclIdx: 1 })).adj).toBe(-10);
  });
  it('표본이 6개 미만이면 보정하지 않는다', () => {
    expect(liveAdjustment(sig({ samples: 5 }))).toEqual({ adj: 0, applied: false });
  });
  it('1km보다 멀면 보정하지 않는다', () => {
    expect(liveAdjustment(sig({ distanceM: 1500 })).applied).toBe(false);
  });
  it('신호가 없으면 0', () => {
    expect(liveAdjustment(null)).toEqual({ adj: 0, applied: false });
  });
});

describe('등급 지수와 업종 분류', () => {
  it('혼잡도·상권 등급을 0~1 지수로 바꾸고 모르는 값은 null', () => {
    expect(congestIndex('여유')).toBe(0);
    expect(congestIndex('붐빔')).toBe(1);
    expect(cmrclIndex('분주한')).toBeCloseTo(2 / 3);
    expect(cmrclIndex('알수없음')).toBeNull();
    expect(cmrclIndex(null)).toBeNull();
  });
  it('업종 코드 앞자리로 대분류를 정한다', () => {
    expect(industryCategory('CS100009')).toBe('FOOD');
    expect(industryCategory('CS200037')).toBe('SERVICE');
    expect(industryCategory('CS300002')).toBe('RETAIL');
    expect(industryCategory('XX')).toBeNull();
  });
  it('점수 구간', () => {
    expect(scoreBand(39.9)).toBe('low');
    expect(scoreBand(40)).toBe('mid');
    expect(scoreBand(60)).toBe('high');
    expect(scoreBand(80)).toBe('top');
  });
});

describe('computeNightScores', () => {
  // A: 밤 유동인구가 많은데 밤 장사는 거의 없음 → 높은 점수 기대
  // B: 밤 유동인구가 많고 밤 장사도 활발 → 중간
  // C: 밤 유동인구가 적음 → 낮은 점수
  const areas = [
    { trdarCd: 'A', areaSqm: 10000 },
    { trdarCd: 'B', areaSqm: 10000 },
    { trdarCd: 'C', areaSqm: 10000 },
    { trdarCd: 'NOFLPOP', areaSqm: 10000 },
  ];
  const flpop = [
    { trdarCd: 'A', total: 100000, tz1721: 30000, tz2124: 20000 },
    { trdarCd: 'B', total: 100000, tz1721: 25000, tz2124: 15000 },
    { trdarCd: 'C', total: 10000, tz1721: 1000, tz2124: 500 },
  ];
  const sale = (trdarCd: string, industryCd: string, amount: number, night: number) => ({
    trdarCd,
    industryCd,
    industryName: industryCd,
    amount,
    amt1721: night * 0.7,
    amt2124: night * 0.3,
  });
  const sales = [
    sale('A', 'CS100001', 1000, 100),
    sale('B', 'CS100001', 1000, 800),
    sale('B', 'CS300002', 500, 100),
    sale('C', 'CS100001', 1000, 400),
  ];
  const stores = [
    { trdarCd: 'A', industryCd: 'CS100001', totalCount: 10 },
    { trdarCd: 'B', industryCd: 'CS100001', totalCount: 100 },
    { trdarCd: 'B', industryCd: 'CS300002', totalCount: 20 },
    { trdarCd: 'B', industryCd: 'CS200099', totalCount: 999 }, // 매출 데이터 없는 업종 → 제외
    { trdarCd: 'C', industryCd: 'CS100001', totalCount: 10 },
  ];
  const results = computeNightScores({ areas, flpop, sales, stores });
  const get = (cd: string, cat = 'ALL') => results.find((r) => r.trdarCd === cd && r.category === cat)!;

  it('상권 × 업종 대분류 4종으로 계산하고 유동인구 없는 상권은 뺀다', () => {
    expect(results).toHaveLength(3 * 4);
    expect(results.some((r) => r.trdarCd === 'NOFLPOP')).toBe(false);
  });

  it('점수는 0~100 범위다', () => {
    for (const r of results) {
      expect(r.score).toBeGreaterThanOrEqual(0);
      expect(r.score).toBeLessThanOrEqual(100);
    }
  });

  it('밤 수요는 많은데 열린 곳이 부족한 상권이 가장 높다', () => {
    expect(get('A').score).toBeGreaterThan(get('B').score);
    expect(get('A').score).toBeGreaterThan(get('C').score);
  });

  it('구성 요소 수치를 함께 돌려준다', () => {
    const a = get('A').components;
    expect(a.demand.nightPop).toBe(50000);
    expect(a.demand.nightPopShare).toBe(0.5);
    expect(a.demand.densityPerHa).toBe(50000);
    expect(a.supply.stores).toBe(10);
    expect(a.supply.nightStores).toBe(1); // 10개 × 야간 매출 비중 10%
    expect(a.supply.per10k).toBe(0.2); // 1 ÷ (50000/10000)
    expect(a.gap.nightSalesShare).toBe(0.1);
    expect(a.gap.diff).toBe(0.4);
    expect(get('A').baseScore).toBeCloseTo(Math.sqrt(a.demand.pct * a.shortage), 0);
  });

  it('매출 데이터가 없는 업종의 점포는 야간 환산 점포 수에서 제외한다', () => {
    expect(get('B').components.supply.stores).toBe(120);
    expect(get('B', 'SERVICE').components.supply.stores).toBe(0);
    expect(get('B', 'SERVICE').components.flags.noSales).toBe(true);
  });

  it('매출 데이터가 없는 상권은 공급부족·격차에 중립값 50을 쓴다', () => {
    const b = get('B', 'SERVICE').components;
    expect(b.supply.pct).toBe(50);
    expect(b.gap.pct).toBe(50);
    expect(b.gap.nightSalesShare).toBeNull();
    expect(b.shortage).toBe(50);
    // 데이터가 없다고 해서 "가장 부족한 상권"으로 올라가지 않는다
    expect(get('A', 'SERVICE').score).toBeLessThanOrEqual(Math.sqrt(100 * 50) + 0.1);
  });

  it('업종 필터는 해당 대분류의 매출·점포만 쓴다', () => {
    expect(get('B', 'RETAIL').components.supply.stores).toBe(20);
    expect(get('B', 'RETAIL').components.gap.nightSalesShare).toBe(0.2);
    expect(get('B', 'FOOD').components.gap.nightSalesShare).toBe(0.8);
  });

  it('실시간 보정은 표본이 충분할 때만 더해진다', () => {
    const live = new Map<string, LiveSignal>([
      ['C', { hotspotCd: 'POI001', hotspotName: 'h', distanceM: 100, samples: 12, congestIdx: 2 / 3, cmrclIdx: 0 }],
      ['B', { hotspotCd: 'POI002', hotspotName: 'h', distanceM: 100, samples: 2, congestIdx: 1, cmrclIdx: 0 }],
    ]);
    const withLive = computeNightScores({ areas, flpop, sales, stores, live });
    const c = withLive.find((r) => r.trdarCd === 'C' && r.category === 'ALL')!;
    const b = withLive.find((r) => r.trdarCd === 'B' && r.category === 'ALL')!;
    expect(c.liveAdj).toBe(7);
    expect(c.score).toBeCloseTo(Math.min(100, c.baseScore + 7), 1);
    expect(b.liveAdj).toBe(0);
    expect(b.components.live?.applied).toBe(false);
  });
});
