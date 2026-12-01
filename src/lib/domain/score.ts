// 야간 입지 점수: "밤 수요 대비 열린 곳이 부족한 정도"를 0~100점으로 계산한다.
// 순수 함수만 둔다. 산식 설명은 docs/data.md와 화면의 "왜 이 점수인지"에 같은 내용으로 적는다.
//
//   수요 D   = 야간(17~24시) 유동인구 밀도(명/ha)의 서울 전체 상권 내 백분위
//   공급부족 S = 100 − [야간 환산 점포 수 ÷ 야간 유동인구 1만 명]의 백분위
//               (야간 환산 점포 수 = Σ 업종별 점포 수 × 그 업종의 야간 매출 비중)
//   소비격차 G = [야간 유동인구 비중 − 야간 매출 비중]의 백분위
//   부족 N   = 0.6·S + 0.4·G
//   기본점수  = √(D × N)          ← 수요와 부족이 둘 다 높아야 점수가 높다
//   최종점수  = clamp(기본점수 + 실시간 보정, 0, 100)
//   실시간 보정 = 최근접 실시간 장소(1km 이내)의 야간 스냅샷 누적값으로 −10~+10
//
// 해당 업종의 추정매출 데이터가 없는 상권은 "열린 곳이 없다"가 아니라 "알 수 없다"이므로
// S와 G에 중립값 50을 넣고 flags.noSales로 표시한다(백분위 분포에서도 제외).

export type ScoreCategory = 'ALL' | 'FOOD' | 'SERVICE' | 'RETAIL';

export const SCORE_CATEGORIES: { key: ScoreCategory; label: string; desc: string }[] = [
  { key: 'ALL', label: '전체 업종', desc: '추정매출이 제공되는 전체 서비스 업종' },
  { key: 'FOOD', label: '외식', desc: '음식점·주점·카페 (CS1)' },
  { key: 'SERVICE', label: '서비스', desc: '학원·의원·미용·여가 등 (CS2)' },
  { key: 'RETAIL', label: '소매', desc: '편의점·의류·잡화 등 (CS3)' },
];

export const WEIGHT_SUPPLY = 0.6;
export const WEIGHT_GAP = 0.4;
export const LIVE_ADJ_MAX = 10;
export const LIVE_MIN_SAMPLES = 6;
export const LIVE_MAX_DISTANCE_M = 1000;
/** 매출 데이터가 없어 판단할 수 없는 구성 요소에 넣는 중립 백분위 */
export const NEUTRAL_PCT = 50;
/** 점포 수가 이보다 적으면 "표본 적음"으로 표시한다. */
export const LOW_SAMPLE_STORES = 5;

/** 서비스 업종 코드(SVC_INDUTY_CD)의 대분류. CS1 외식, CS2 서비스, CS3 소매. */
export function industryCategory(industryCd: string): Exclude<ScoreCategory, 'ALL'> | null {
  if (industryCd.startsWith('CS1')) return 'FOOD';
  if (industryCd.startsWith('CS2')) return 'SERVICE';
  if (industryCd.startsWith('CS3')) return 'RETAIL';
  return null;
}

export interface AreaInput {
  trdarCd: string;
  areaSqm: number;
}

export interface FlpopInput {
  trdarCd: string;
  total: number;
  tz1721: number;
  tz2124: number;
}

export interface SalesInput {
  trdarCd: string;
  industryCd: string;
  industryName: string;
  amount: number;
  amt1721: number;
  amt2124: number;
}

export interface StoresInput {
  trdarCd: string;
  industryCd: string;
  totalCount: number;
}

/** 상권별 실시간 누적 신호 (수집기가 쌓은 야간 스냅샷의 평균) */
export interface LiveSignal {
  hotspotCd: string;
  hotspotName: string;
  distanceM: number;
  samples: number;
  /** 혼잡도 평균 지수 0~1 (여유 0 … 붐빔 1) */
  congestIdx: number;
  /** 상권 활성 평균 지수 0~1 (한산한 0 … 바쁜 1) */
  cmrclIdx: number;
}

export interface ScoreComponents {
  demand: { nightPop: number; totalPop: number; nightPopShare: number; densityPerHa: number; pct: number };
  supply: { stores: number; nightStores: number; per10k: number; pct: number };
  gap: { nightSalesShare: number | null; diff: number; pct: number };
  shortage: number;
  base: number;
  live: (LiveSignal & { adj: number; applied: boolean }) | null;
  topNightIndustries: { name: string; nightAmount: number; nightShare: number }[];
  flags: { noSales: boolean; lowSample: boolean };
}

export interface ScoreResult {
  trdarCd: string;
  category: ScoreCategory;
  score: number;
  baseScore: number;
  liveAdj: number;
  components: ScoreComponents;
}

const CONGEST_INDEX: Record<string, number> = { 여유: 0, 보통: 1 / 3, '약간 붐빔': 2 / 3, 붐빔: 1 };
const CMRCL_INDEX: Record<string, number> = { 한산한: 0, 보통: 1 / 3, 분주한: 2 / 3, 바쁜: 1 };

export function congestIndex(level: string | null | undefined): number | null {
  return level != null && level in CONGEST_INDEX ? CONGEST_INDEX[level] : null;
}

export function cmrclIndex(level: string | null | undefined): number | null {
  return level != null && level in CMRCL_INDEX ? CMRCL_INDEX[level] : null;
}

/**
 * 백분위 순위(0~100)를 구하는 함수를 만든다. 동점은 중간 순위로 처리한다.
 * 값이 하나뿐이면 50을 돌려준다.
 */
export function percentileRanker(values: number[]): (v: number) => number {
  const sorted = values.filter((v) => Number.isFinite(v)).sort((a, b) => a - b);
  const n = sorted.length;
  const lowerBound = (v: number) => {
    let lo = 0;
    let hi = n;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (sorted[mid] < v) lo = mid + 1;
      else hi = mid;
    }
    return lo;
  };
  const upperBound = (v: number) => {
    let lo = 0;
    let hi = n;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (sorted[mid] <= v) lo = mid + 1;
      else hi = mid;
    }
    return lo;
  };
  return (v: number) => {
    if (n === 0) return 50;
    const below = lowerBound(v);
    const equal = upperBound(v) - below;
    return ((below + equal / 2) / n) * 100;
  };
}

export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const round1 = (v: number) => Math.round(v * 10) / 10;

/** 실시간 보정값: 사람은 붐비는데 결제는 한산할수록 +, 반대면 −. 표본이 부족하면 0. */
export function liveAdjustment(sig: LiveSignal | null | undefined): { adj: number; applied: boolean } {
  if (!sig || sig.samples < LIVE_MIN_SAMPLES || sig.distanceM > LIVE_MAX_DISTANCE_M) return { adj: 0, applied: false };
  const adj = clamp(Math.round((sig.congestIdx - sig.cmrclIdx) * LIVE_ADJ_MAX), -LIVE_ADJ_MAX, LIVE_ADJ_MAX);
  return { adj, applied: true };
}

/** 기본 점수 = √(수요 × 부족) */
export function combineScore(demandPct: number, supplyShortagePct: number, gapPct: number): { shortage: number; base: number } {
  const shortage = WEIGHT_SUPPLY * supplyShortagePct + WEIGHT_GAP * gapPct;
  const base = Math.sqrt(clamp(demandPct, 0, 100) * clamp(shortage, 0, 100));
  return { shortage, base };
}

export type ScoreBand = 'low' | 'mid' | 'high' | 'top';

/** 점수 구간. 파민이 불빛 밝기와 지도 색상이 이 구간을 따른다. */
export function scoreBand(score: number): ScoreBand {
  if (score >= 80) return 'top';
  if (score >= 60) return 'high';
  if (score >= 40) return 'mid';
  return 'low';
}

export const SCORE_BAND_LABEL: Record<ScoreBand, string> = {
  low: '잔잔한 밤',
  mid: '가능성 있음',
  high: '유망',
  top: '매우 유망',
};

interface AreaAgg {
  trdarCd: string;
  areaSqm: number;
  totalPop: number;
  nightPop: number;
  byCat: Record<
    ScoreCategory,
    {
      amount: number;
      nightAmount: number;
      stores: number;
      nightStores: number;
      industries: { name: string; nightAmount: number; amount: number }[];
    }
  >;
}

const emptyCat = () => ({ amount: 0, nightAmount: 0, stores: 0, nightStores: 0, industries: [] as AreaAgg['byCat']['ALL']['industries'] });

/**
 * 전체 상권의 점수를 한 번에 계산한다(백분위가 전체 분포에 의존하기 때문).
 * 유동인구 데이터가 없는 상권은 결과에서 빠진다.
 */
export function computeNightScores(input: {
  areas: AreaInput[];
  flpop: FlpopInput[];
  sales: SalesInput[];
  stores: StoresInput[];
  live?: Map<string, LiveSignal>;
}): ScoreResult[] {
  const flBy = new Map(input.flpop.map((f) => [f.trdarCd, f]));
  const aggs = new Map<string, AreaAgg>();

  for (const a of input.areas) {
    const f = flBy.get(a.trdarCd);
    if (!f || f.total <= 0 || a.areaSqm <= 0) continue;
    aggs.set(a.trdarCd, {
      trdarCd: a.trdarCd,
      areaSqm: a.areaSqm,
      totalPop: f.total,
      nightPop: f.tz1721 + f.tz2124,
      byCat: { ALL: emptyCat(), FOOD: emptyCat(), SERVICE: emptyCat(), RETAIL: emptyCat() },
    });
  }

  // 업종별 야간 매출 비중 (상권×업종)
  const nightShare = new Map<string, number>();
  for (const s of input.sales) {
    const agg = aggs.get(s.trdarCd);
    const cat = industryCategory(s.industryCd);
    if (!agg || !cat) continue;
    const night = s.amt1721 + s.amt2124;
    nightShare.set(`${s.trdarCd}|${s.industryCd}`, s.amount > 0 ? night / s.amount : 0);
    for (const k of ['ALL', cat] as ScoreCategory[]) {
      agg.byCat[k].amount += s.amount;
      agg.byCat[k].nightAmount += night;
      agg.byCat[k].industries.push({ name: s.industryName, nightAmount: night, amount: s.amount });
    }
  }

  // 점포 수 × 야간 매출 비중 = 야간 환산 점포 수. 매출 데이터가 없는 업종의 점포는 야간 영업 여부를 알 수 없어 제외한다.
  for (const st of input.stores) {
    const agg = aggs.get(st.trdarCd);
    const cat = industryCategory(st.industryCd);
    if (!agg || !cat) continue;
    const share = nightShare.get(`${st.trdarCd}|${st.industryCd}`);
    if (share === undefined) continue;
    for (const k of ['ALL', cat] as ScoreCategory[]) {
      agg.byCat[k].stores += st.totalCount;
      agg.byCat[k].nightStores += st.totalCount * share;
    }
  }

  const list = [...aggs.values()];
  const density = (a: AreaAgg) => (a.nightPop / a.areaSqm) * 10000;
  const demandRank = percentileRanker(list.map(density));
  const results: ScoreResult[] = [];

  for (const { key: category } of SCORE_CATEGORIES) {
    const per10k = (a: AreaAgg) => (a.nightPop > 0 ? a.byCat[category].nightStores / (a.nightPop / 10000) : 0);
    const popShare = (a: AreaAgg) => a.nightPop / a.totalPop;
    const salesShare = (a: AreaAgg) => {
      const c = a.byCat[category];
      return c.amount > 0 ? c.nightAmount / c.amount : null;
    };
    const gapRaw = (a: AreaAgg) => popShare(a) - (salesShare(a) ?? 0);

    // 백분위 분포는 해당 업종 매출 데이터가 있는 상권으로만 만든다.
    const withSales = list.filter((a) => a.byCat[category].amount > 0);
    const supplyRank = percentileRanker(withSales.map(per10k));
    const gapRank = percentileRanker(withSales.map(gapRaw));

    for (const a of list) {
      const c = a.byCat[category];
      const noSales = c.amount <= 0;
      const demandPct = demandRank(density(a));
      const supplyShortagePct = noSales ? NEUTRAL_PCT : 100 - supplyRank(per10k(a));
      const gapPct = noSales ? NEUTRAL_PCT : gapRank(gapRaw(a));
      const { shortage, base } = combineScore(demandPct, supplyShortagePct, gapPct);
      const sig = input.live?.get(a.trdarCd) ?? null;
      const { adj, applied } = liveAdjustment(sig);
      const score = clamp(base + adj, 0, 100);
      const ss = salesShare(a);

      results.push({
        trdarCd: a.trdarCd,
        category,
        score: round1(score),
        baseScore: round1(base),
        liveAdj: adj,
        components: {
          demand: {
            nightPop: Math.round(a.nightPop),
            totalPop: Math.round(a.totalPop),
            nightPopShare: round1(popShare(a) * 1000) / 1000,
            densityPerHa: Math.round(density(a)),
            pct: round1(demandPct),
          },
          supply: {
            stores: Math.round(c.stores),
            nightStores: round1(c.nightStores),
            per10k: Math.round(per10k(a) * 100) / 100,
            pct: round1(supplyShortagePct),
          },
          gap: {
            nightSalesShare: ss === null ? null : Math.round(ss * 1000) / 1000,
            diff: Math.round(gapRaw(a) * 1000) / 1000,
            pct: round1(gapPct),
          },
          shortage: round1(shortage),
          base: round1(base),
          live: sig ? { ...sig, distanceM: Math.round(sig.distanceM), adj, applied } : null,
          topNightIndustries: [...c.industries]
            .sort((x, y) => y.nightAmount - x.nightAmount)
            .slice(0, 3)
            .filter((i) => i.nightAmount > 0)
            .map((i) => ({
              name: i.name,
              nightAmount: Math.round(i.nightAmount),
              nightShare: i.amount > 0 ? Math.round((i.nightAmount / i.amount) * 1000) / 1000 : 0,
            })),
          flags: { noSales, lowSample: !noSales && c.stores < LOW_SAMPLE_STORES },
        },
      });
    }
  }
  return results;
}
