// 효과 리포트: 콘텐츠 운영일과 비운영일의 야간 지표 비교.
// 실시간 API는 과거 값을 주지 않으므로 수집기가 쌓은 스냅샷 시계열만 쓴다.

import { kstDateStr, kstParts, NIGHT_START_HOUR } from '../time';

export interface SnapshotPoint {
  observedAt: Date;
  popMin: number;
  popMax: number;
  payCnt: number | null;
  payAmtMin: number | null;
  payAmtMax: number | null;
}

export interface NightlyStat {
  date: string; // KST YYYY-MM-DD
  dow: number;
  samples: number;
  avgPop: number; // (최소+최대)/2의 야간 평균
  peakPop: number;
  avgPayCnt: number | null; // 신한카드 결제 건수 평균
  avgPayAmt: number | null; // 신한카드 결제 금액(최소·최대 중간값) 평균
}

const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);

/** 스냅샷을 날짜별 야간(17~24시) 평균으로 묶는다. */
export function nightlyStats(points: SnapshotPoint[]): NightlyStat[] {
  const byDate = new Map<string, SnapshotPoint[]>();
  for (const p of points) {
    const parts = kstParts(p.observedAt);
    if (parts.hour < NIGHT_START_HOUR) continue;
    const key = kstDateStr(p.observedAt);
    (byDate.get(key) ?? byDate.set(key, []).get(key)!).push(p);
  }
  const out: NightlyStat[] = [];
  for (const [date, ps] of byDate) {
    const pops = ps.map((p) => (p.popMin + p.popMax) / 2);
    const cnts = ps.filter((p) => p.payCnt != null).map((p) => p.payCnt!);
    const amts = ps
      .filter((p) => p.payAmtMin != null && p.payAmtMax != null)
      .map((p) => (p.payAmtMin! + p.payAmtMax!) / 2);
    out.push({
      date,
      dow: kstParts(ps[0].observedAt).dow,
      samples: ps.length,
      avgPop: mean(pops)!,
      peakPop: Math.max(...ps.map((p) => p.popMax)),
      avgPayCnt: mean(cnts),
      avgPayAmt: mean(amts),
    });
  }
  return out.sort((a, b) => a.date.localeCompare(b.date));
}

export interface GroupStat {
  days: number;
  avgPop: number | null;
  avgPayCnt: number | null;
  avgPayAmt: number | null;
}

export interface Comparison {
  op: GroupStat;
  nonOp: GroupStat;
  /** 운영일이 비운영일보다 몇 % 높은지. 한쪽이 없으면 null. */
  diffPct: { pop: number | null; payCnt: number | null; payAmt: number | null };
  /** 같은 요일끼리만 비교한 인구 변화율(요일 효과 제거). 짝이 없으면 null. */
  sameDowPopDiffPct: number | null;
  sameDowPairs: number;
  caveats: string[];
}

export const MIN_DAYS_FOR_CLAIM = 3;

function groupStat(days: NightlyStat[]): GroupStat {
  return {
    days: days.length,
    avgPop: mean(days.map((d) => d.avgPop)),
    avgPayCnt: mean(days.filter((d) => d.avgPayCnt != null).map((d) => d.avgPayCnt!)),
    avgPayAmt: mean(days.filter((d) => d.avgPayAmt != null).map((d) => d.avgPayAmt!)),
  };
}

export function pctDiff(a: number | null, b: number | null): number | null {
  if (a == null || b == null || b === 0) return null;
  return Math.round(((a - b) / b) * 1000) / 10;
}

export function compareOperation(nightly: NightlyStat[], operationDates: Set<string>): Comparison {
  const opDays = nightly.filter((d) => operationDates.has(d.date));
  const nonDays = nightly.filter((d) => !operationDates.has(d.date));
  const op = groupStat(opDays);
  const nonOp = groupStat(nonDays);

  // 같은 요일 비교: 운영일마다 같은 요일 비운영일 평균과의 변화율을 구해 평균한다.
  const ratios: number[] = [];
  for (const d of opDays) {
    const base = mean(nonDays.filter((n) => n.dow === d.dow).map((n) => n.avgPop));
    if (base && base > 0) ratios.push((d.avgPop - base) / base);
  }
  const sameDow = mean(ratios);

  const caveats: string[] = [];
  if (op.days === 0) caveats.push('수집 기간 안에 콘텐츠 운영일이 없어요.');
  if (nonOp.days === 0) caveats.push('비교할 비운영일 데이터가 없어요.');
  if (op.days > 0 && nonOp.days > 0 && (op.days < MIN_DAYS_FOR_CLAIM || nonOp.days < MIN_DAYS_FOR_CLAIM)) {
    caveats.push(`표본이 적어요(운영일 ${op.days}일, 비운영일 ${nonOp.days}일). 참고용으로만 봐 주세요.`);
  }
  if (ratios.length === 0 && op.days > 0 && nonOp.days > 0) {
    caveats.push('같은 요일의 비운영일이 없어 요일 효과를 분리하지 못했어요.');
  }
  caveats.push('날씨·행사 등 다른 요인의 영향을 분리하지 않은 단순 비교예요.');

  return {
    op,
    nonOp,
    diffPct: {
      pop: pctDiff(op.avgPop, nonOp.avgPop),
      payCnt: pctDiff(op.avgPayCnt, nonOp.avgPayCnt),
      payAmt: pctDiff(op.avgPayAmt, nonOp.avgPayAmt),
    },
    sameDowPopDiffPct: sameDow == null ? null : Math.round(sameDow * 1000) / 10,
    sameDowPairs: ratios.length,
    caveats,
  };
}
