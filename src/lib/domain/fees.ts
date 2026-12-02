// 비용과 수익 배분의 순수 규칙.
// 수익 배분은 고정 이용료 대신, 매출이 생겼을 때만 그 일부를 거점과 플랫폼이 받는 방식이다.
// 준비 비용 없이 하룻밤을 열어 볼 수 있게 하려는 것이고, 플랫폼의 수익 모델이기도 하다.

export type FeeTypeKey = 'FREE' | 'FEE' | 'SUBSIDY' | 'REVENUE_SHARE';

/** 플랫폼 수수료(매출의 %). 수익 배분 슬롯에만 붙는다. */
export const PLATFORM_FEE_PCT = 3;
/** 거점이 정할 수 있는 몫의 상한(%). 운영자에게 과도한 비율을 요구하지 못하게 한다. */
export const MAX_PLACE_SHARE_PCT = 30;
export const DEFAULT_PLACE_SHARE_PCT = 7;

export interface RevenueSplit {
  sales: number;
  /** 거점 몫(원) */
  placeShare: number;
  /** 플랫폼 수수료(원) */
  platformFee: number;
  /** 운영자에게 남는 금액(원) */
  operatorNet: number;
}

/**
 * 매출을 나눈다. 기준은 이익이 아니라 매출이다(비용은 확인할 방법이 없어서다).
 * 원 미만은 버리고, 버린 금액은 운영자 몫에 남는다. 매출이 0이면 아무도 받지 않는다.
 */
export function splitRevenue(sales: number, placePct: number, platformPct: number = PLATFORM_FEE_PCT): RevenueSplit {
  const s = Math.max(0, Math.floor(sales));
  const placeShare = Math.floor((s * placePct) / 100);
  const platformFee = Math.floor((s * platformPct) / 100);
  return { sales: s, placeShare, platformFee, operatorNet: s - placeShare - platformFee };
}

const won = (n: number) => `${n.toLocaleString('ko-KR')}원`;

/** 카드와 칩에 쓰는 짧은 표기 */
export function feeLabel(feeType: FeeTypeKey, amount: number, sharePct?: number | null): string {
  if (feeType === 'FREE') return '무료';
  if (feeType === 'REVENUE_SHARE') return `수익 배분 ${(sharePct ?? 0) + PLATFORM_FEE_PCT}%`;
  return feeType === 'FEE' ? `이용료 ${won(amount)}` : `지원금 ${won(amount)}`;
}

/** 수익 배분의 풀어 쓴 설명 */
export function shareDetail(sharePct: number, platformPct: number = PLATFORM_FEE_PCT): string {
  return `매출의 ${sharePct + platformPct}% (거점 ${sharePct}% + 플랫폼 ${platformPct}%)`;
}

export type AgeBandKey = 'A10' | 'A20' | 'A30' | 'A40' | 'A50';
export const AGE_BANDS: { key: AgeBandKey; label: string }[] = [
  { key: 'A10', label: '10대' },
  { key: 'A20', label: '20대' },
  { key: 'A30', label: '30대' },
  { key: 'A40', label: '40대' },
  { key: 'A50', label: '50대 이상' },
];
export const AGE_BAND_LABEL = Object.fromEntries(AGE_BANDS.map((a) => [a.key, a.label])) as Record<AgeBandKey, string>;

/** 추천 연령대에 맞는가. 추천 연령대가 비어 있으면 전 연령이라 누구에게나 맞는다. */
export function fitsAge(targetAges: readonly AgeBandKey[], band: AgeBandKey | null): boolean {
  return band == null || targetAges.length === 0 || targetAges.includes(band);
}
