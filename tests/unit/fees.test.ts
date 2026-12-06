import { describe, expect, it } from 'vitest';
import { feeLabel, fitsAge, MAX_PLACE_SHARE_PCT, PLATFORM_FEE_PCT, shareDetail, splitRevenue } from '@/lib/domain/fees';
import { parseForm, salesSchema, slotSchema } from '@/lib/validation';

function form(entries: [string, string][]): FormData {
  const fd = new FormData();
  for (const [k, v] of entries) fd.append(k, v);
  return fd;
}

describe('수익 배분', () => {
  it('매출을 거점·플랫폼·셀러 몫으로 나눈다', () => {
    expect(splitRevenue(100000, 7, 3)).toEqual({ sales: 100000, placeShare: 7000, platformFee: 3000, operatorNet: 90000 });
  });

  it('매출이 없으면 아무도 받지 않는다', () => {
    expect(splitRevenue(0, 7, 3)).toEqual({ sales: 0, placeShare: 0, platformFee: 0, operatorNet: 0 });
  });

  it('원 미만은 버리고, 버린 금액은 셀러 몫에 남는다', () => {
    const s = splitRevenue(12345, 7, 3);
    expect(s.placeShare).toBe(864); // 864.15
    expect(s.platformFee).toBe(370); // 370.35
    expect(s.placeShare + s.platformFee + s.operatorNet).toBe(12345);
  });

  it('거점 몫이 0%여도 플랫폼 수수료는 붙는다', () => {
    expect(splitRevenue(50000, 0)).toEqual({ sales: 50000, placeShare: 0, platformFee: (50000 * PLATFORM_FEE_PCT) / 100, operatorNet: 50000 - (50000 * PLATFORM_FEE_PCT) / 100 });
  });

  it('표기는 거점 몫과 플랫폼 수수료를 더한 비율로 적는다', () => {
    expect(feeLabel('REVENUE_SHARE', 0, 7)).toBe(`수익 배분 ${7 + PLATFORM_FEE_PCT}%`);
    expect(shareDetail(7, 3)).toBe('매출의 10% (거점 7% + 플랫폼 3%)');
    expect(feeLabel('FREE', 0)).toBe('무료');
    expect(feeLabel('FEE', 15000)).toBe('이용료 15,000원');
    expect(feeLabel('SUBSIDY', 70000)).toBe('지원금 70,000원');
  });
});

describe('수익 배분 입력 검증', () => {
  const base: [string, string][] = [
    ['__has_allowedTypes', '1'],
    ['title', '금요일 중앙 자리'],
    ['date', '2026-12-10'],
    ['startTime', '19:00'],
    ['endTime', '22:00'],
    ['allowedTypes', 'GOODS'],
    ['areaSqm', '15'],
    ['deadlineDate', '2026-12-07'],
    ['deadlineTime', '23:59'],
    ['amount', '0'],
    ['rainPlan', 'PROCEED'],
  ];

  it('수익 배분 슬롯은 금액 없이 비율만으로 통과한다', () => {
    const r = parseForm(slotSchema, form([...base, ['feeType', 'REVENUE_SHARE'], ['sharePct', '7']]));
    expect(r.ok && [r.data.feeType, r.data.sharePct]).toEqual(['REVENUE_SHARE', 7]);
  });

  it('비율이 없거나 상한을 넘으면 거부한다', () => {
    expect(parseForm(slotSchema, form([...base, ['feeType', 'REVENUE_SHARE']])).ok).toBe(false);
    expect(parseForm(slotSchema, form([...base, ['feeType', 'REVENUE_SHARE'], ['sharePct', String(MAX_PLACE_SHARE_PCT + 1)]])).ok).toBe(false);
    expect(parseForm(slotSchema, form([...base, ['feeType', 'REVENUE_SHARE'], ['sharePct', '-1']])).ok).toBe(false);
  });

  it('무료 슬롯은 비율 칸이 없어도 통과한다', () => {
    const r = parseForm(slotSchema, form([...base, ['feeType', 'FREE']]));
    expect(r.ok && r.data.sharePct).toBe(null);
  });

  it('매출은 0 이상의 정수만 받는다', () => {
    expect(parseForm(salesSchema, form([['salesAmount', '0']])).ok).toBe(true);
    expect(parseForm(salesSchema, form([['salesAmount', '-1']])).ok).toBe(false);
    expect(parseForm(salesSchema, form([['salesAmount', '100.5']])).ok).toBe(false);
    expect(parseForm(salesSchema, form([['salesAmount', '']])).ok).toBe(false);
  });
});

describe('추천 연령대', () => {
  it('추천 연령대가 비어 있으면 전 연령이다', () => {
    expect(fitsAge([], 'A50')).toBe(true);
  });
  it('연령대를 고르지 않은 시민에게는 모두 맞는다', () => {
    expect(fitsAge(['A20'], null)).toBe(true);
  });
  it('고른 연령대가 추천 연령대에 있을 때만 맞는다', () => {
    expect(fitsAge(['A20', 'A30'], 'A30')).toBe(true);
    expect(fitsAge(['A20', 'A30'], 'A50')).toBe(false);
  });
});
