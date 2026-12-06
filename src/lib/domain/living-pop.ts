// 서울 생활인구(OA-23016, 행정동별·시간대별): 응답 행의 정규화와 야간 집계.
// 값의 단위는 행정동이다(250m 격자 자료를 행정동으로 집계한 것). 거점의 행정동은 연결된 상권의 행정동 코드를 쓴다.
// 효과 리포트는 기존 비교 규칙(./report의 compareOperation)을 그대로 쓴다: 운영일과 비운영일, 같은 요일끼리의 변화율.

import { fromKst, kstParts, NIGHT_START_HOUR } from '../time';
import type { NightlyStat } from './report';

export interface LivingPopRow {
  /** 행정동 코드 8자리 */
  dongCd: string;
  /** 한국 시각 날짜 YYYY-MM-DD */
  date: string;
  /** 0~23 */
  hour: number;
  /** 생활인구 합계 */
  pop: number;
  /** 20~39세 합계 */
  pop2030: number;
}

/** 받아 두는 시간대: 야간(17~24시). 효과 리포트의 야간 기준과 같다 */
export const LIVING_NIGHT_HOURS: number[] = Array.from({ length: 24 - NIGHT_START_HOUR }, (_, i) => NIGHT_START_HOUR + i);

const YOUNG_KEYS = ['M20', 'M25', 'M30', 'M35', 'F20', 'F25', 'F30', 'F35'] as const;
const round1 = (n: number) => Math.round(n * 10) / 10;

/** OpenAPI 응답 한 행 → 저장할 값. 날짜·시간·행정동 코드·합계를 읽을 수 없으면 null */
export function normalizeLivingPop(row: Record<string, unknown>): LivingPopRow | null {
  const m = /^(\d{4})(\d{2})(\d{2})$/.exec(String(row.YMD ?? '').trim());
  const tt = String(row.TT ?? '').trim();
  const hour = /^\d{1,2}$/.test(tt) ? Number(tt) : NaN;
  const dongCd = String(row.H_DNG_CD ?? '').trim();
  const pop = Number(row.SPOP);
  if (!m || !Number.isInteger(hour) || hour < 0 || hour > 23 || !/^\d{8}$/.test(dongCd) || !Number.isFinite(pop) || pop < 0) return null;
  // 연령대 칸은 비식별 처리로 숫자가 아닐 수 있다. 읽히는 값만 더한다
  const young = YOUNG_KEYS.map((k) => Number(row[k])).filter((v) => Number.isFinite(v) && v >= 0);
  return { dongCd, date: `${m[1]}-${m[2]}-${m[3]}`, hour, pop: round1(pop), pop2030: round1(young.reduce((a, b) => a + b, 0)) };
}

/** 날짜별 야간 생활인구. share2030은 야간 인구 가운데 20~39세의 비중(%) */
export interface LivingNightly extends NightlyStat {
  share2030: number | null;
}

/**
 * 한 행정동의 시간대별 값을 날짜별 야간(17~24시) 평균으로 묶는다.
 * samples는 그날 받은 야간 시간대 수다. 결제 지표는 생활인구에 없으므로 null이다.
 */
export function livingNightly(rows: Pick<LivingPopRow, 'date' | 'hour' | 'pop' | 'pop2030'>[]): LivingNightly[] {
  const byDate = new Map<string, Pick<LivingPopRow, 'hour' | 'pop' | 'pop2030'>[]>();
  for (const r of rows) {
    if (r.hour < NIGHT_START_HOUR) continue;
    (byDate.get(r.date) ?? byDate.set(r.date, []).get(r.date)!).push(r);
  }
  const out: LivingNightly[] = [];
  for (const [date, rs] of byDate) {
    const noon = fromKst(date, '12:00');
    if (!noon) continue;
    const total = rs.reduce((a, r) => a + r.pop, 0);
    const young = rs.reduce((a, r) => a + r.pop2030, 0);
    out.push({
      date,
      dow: kstParts(noon).dow,
      samples: rs.length,
      avgPop: Math.round(total / rs.length),
      peakPop: Math.round(Math.max(...rs.map((r) => r.pop))),
      avgPayCnt: null,
      avgPayAmt: null,
      share2030: total > 0 ? round1((young / total) * 100) : null,
    });
  }
  return out.sort((a, b) => a.date.localeCompare(b.date));
}
