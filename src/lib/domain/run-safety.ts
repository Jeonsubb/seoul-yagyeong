// 운영 안전장치의 순수 규칙: 우천 계획, 예보로 보는 날씨 경고, 출석(참석 확인·도착 확인·노쇼), 현장 안전 점검 항목.
// DB나 시계를 직접 보지 않는다. 서비스(src/lib/services)와 앱 화면이 같은 규칙을 쓴다.

import type { ContentTypeKey } from './content-types';

// ── 우천 계획 ──

export const RAIN_PLANS = ['PROCEED', 'POSTPONE', 'CANCEL'] as const;
export type RainPlanKey = (typeof RAIN_PLANS)[number];

/** 일하는 화면(한국어)에 적는 이름 */
export const RAIN_PLAN_LABEL: Record<RainPlanKey, string> = { PROCEED: '그대로 열어요', POSTPONE: '다른 날로 미뤄요', CANCEL: '취소해요' };

// ── 날씨 경고 ──

/** 서울시 실시간 도시데이터의 24시간 예보 한 칸 */
export interface ForecastHour {
  /** 예보 시각(ISO-8601 UTC) */
  at: string;
  temp: number | null;
  /** 강수확률(%) */
  rainChance: number | null;
  /** 강수형태 원문: 없음, 비, 눈, 비/눈, 빗방울, 눈날림, 소나기 … */
  precptType: string | null;
  sky: string | null;
}

export type WeatherAlertKind = 'RAIN' | 'SNOW' | 'COLD';

export interface WeatherAlert {
  kind: WeatherAlertKind;
  /** 운영 시간 안에서 가장 나쁜 칸의 시각 */
  at: string;
  /** 운영 시간 안의 가장 높은 강수확률(%). 예보에 없으면 null */
  rainChance: number | null;
  /** 운영 시간 안의 가장 낮은 기온(℃). 예보에 없으면 null */
  temp: number | null;
}

/** 이 강수확률부터 비·눈 경고를 낸다 */
export const RAIN_CHANCE_ALERT = 60;
/** 이 기온 이하면 한파 경고를 낸다 */
export const COLD_ALERT_TEMP = -5;
/** 시작 이만큼 전부터 날씨 경고를 본다 */
export const WEATHER_ALERT_WINDOW_MS = 24 * 3_600_000;

const wet = (t: string | null) => !!t && t !== '없음' && t !== '-';
const snowy = (t: string | null) => !!t && t.includes('눈') && !t.includes('비');

/**
 * 운영 시간(시작 1시간 전 설치부터 종료까지)에 걸친 예보로 날씨 경고를 만든다.
 * 비·눈(강수형태가 있거나 강수확률이 기준 이상)이 한파보다 먼저다. 예보가 운영 시간에 닿지 않으면 null이다.
 */
export function weatherAlert(hours: ForecastHour[], startAt: Date, endAt: Date): WeatherAlert | null {
  const from = startAt.getTime() - 3_600_000;
  const to = endAt.getTime();
  const span = hours.filter((h) => {
    const t = Date.parse(h.at);
    return Number.isFinite(t) && t >= from && t < to;
  });
  if (span.length === 0) return null;
  const chances = span.map((h) => h.rainChance).filter((v): v is number => v != null);
  const temps = span.map((h) => h.temp).filter((v): v is number => v != null);
  const rainChance = chances.length ? Math.max(...chances) : null;
  const temp = temps.length ? Math.min(...temps) : null;

  const bad = span.filter((h) => wet(h.precptType) || (h.rainChance ?? 0) >= RAIN_CHANCE_ALERT);
  if (bad.length) {
    // 강수형태가 적힌 칸을 먼저, 그다음 강수확률이 높은 칸을 대표로 삼는다
    const worst = [...bad].sort((a, b) => Number(wet(b.precptType)) - Number(wet(a.precptType)) || (b.rainChance ?? 0) - (a.rainChance ?? 0))[0];
    const typed = bad.filter((h) => wet(h.precptType));
    const kind: WeatherAlertKind = typed.length > 0 && typed.every((h) => snowy(h.precptType)) ? 'SNOW' : 'RAIN';
    return { kind, at: worst.at, rainChance, temp };
  }
  if (temp != null && temp <= COLD_ALERT_TEMP) {
    const coldest = span.find((h) => h.temp === temp)!;
    return { kind: 'COLD', at: coldest.at, rainChance, temp };
  }
  return null;
}

// ── 출석 ──

/** 시작 이만큼 전부터 참석 확인을 받는다 */
export const RECONFIRM_OPENS_MS = 24 * 3_600_000;
/** 시작 이만큼 전부터 도착 확인을 받는다(설치 시간) */
export const ARRIVE_OPENS_MS = 2 * 3_600_000;
/** 시작 이만큼 전까지 참석 확인이 없으면 호스트에게 알린다 */
export const RECONFIRM_MISSING_MS = 3 * 3_600_000;
/** 시작하고 이만큼 지나도 도착 확인이 없으면 호스트가 노쇼로 표시할 수 있다 */
export const NO_SHOW_AFTER_MS = 30 * 60_000;

export interface AttendanceMarks {
  reconfirmedAt: Date | string | null;
  arrivedAt: Date | string | null;
  noShowAt: Date | string | null;
}

export interface RunTimes {
  startAt: Date | string;
  endAt: Date | string;
  status: string;
}

/**
 * 확정된 셀러의 출석 상태.
 * NONE: 아직 할 일이 없다 · RECONFIRM_DUE: 참석 확인을 받을 때 · RECONFIRMED: 참석 확인을 마쳤다
 * ARRIVE_DUE: 도착 확인을 받을 때 · ARRIVED: 도착했다 · MISSED: 도착 확인 없이 끝났다 · NO_SHOW: 호스트가 노쇼로 표시했다
 */
export type AttendanceState = 'NONE' | 'RECONFIRM_DUE' | 'RECONFIRMED' | 'ARRIVE_DUE' | 'ARRIVED' | 'MISSED' | 'NO_SHOW';

const ms = (d: Date | string) => (typeof d === 'string' ? Date.parse(d) : d.getTime());

export function attendanceState(a: AttendanceMarks, run: RunTimes, now: Date): AttendanceState {
  if (a.noShowAt) return 'NO_SHOW';
  if (a.arrivedAt) return 'ARRIVED';
  if (run.status === 'CANCELLED') return 'NONE';
  const t = now.getTime();
  const start = ms(run.startAt);
  if (t >= ms(run.endAt) || run.status === 'COMPLETED' || run.status === 'SETTLED') return 'MISSED';
  if (run.status !== 'CONFIRMED') return 'NONE';
  if (t >= start - ARRIVE_OPENS_MS) return 'ARRIVE_DUE';
  if (a.reconfirmedAt) return 'RECONFIRMED';
  if (t >= start - RECONFIRM_OPENS_MS) return 'RECONFIRM_DUE';
  return 'NONE';
}

/** 셀러가 지금 참석 확인을 할 수 있는가 */
export const canReconfirm = (a: AttendanceMarks, run: RunTimes, now: Date) => attendanceState(a, run, now) === 'RECONFIRM_DUE' || (attendanceState(a, run, now) === 'ARRIVE_DUE' && !a.reconfirmedAt);

/** 셀러가 지금 도착 확인을 할 수 있는가 */
export const canArrive = (a: AttendanceMarks, run: RunTimes, now: Date) => attendanceState(a, run, now) === 'ARRIVE_DUE';

/** 호스트가 지금 노쇼로 표시할 수 있는가: 시작하고 30분이 지났는데 도착 확인이 없을 때 */
export function canMarkNoShow(a: AttendanceMarks, run: RunTimes, now: Date): boolean {
  if (a.arrivedAt || a.noShowAt || run.status === 'CANCELLED' || run.status === 'RECRUITING' || run.status === 'REVIEWING') return false;
  return now.getTime() >= ms(run.startAt) + NO_SHOW_AFTER_MS;
}

/**
 * 지난 운영 이력으로 보는 출석 기록: 끝난 운영 수와 그 가운데 노쇼 수.
 * 노쇼로 기록된 운영은 아직 끝나는 시각 전이라도 바로 센다(호스트가 기록한 순간부터 다른 호스트의 심사에 보여야 한다).
 */
export function reliability(history: { endAt: Date | string; status: string; noShowAt: Date | string | null }[], now: Date): { runs: number; noShows: number } {
  const counted = history.filter((h) => h.status !== 'CANCELLED' && (!!h.noShowAt || h.status === 'COMPLETED' || h.status === 'SETTLED' || ms(h.endAt) <= now.getTime()));
  return { runs: counted.length, noShows: counted.filter((h) => h.noShowAt).length };
}

// ── 현장 안전 점검 ──

/** 모든 유형이 도착해서 확인하는 항목 */
export const SAFETY_COMMON = ['통행로와 비상구를 막지 않았어요', '전선과 집기를 걸려 넘어지지 않게 정리했어요', '비상 연락처와 가까운 소화기 위치를 확인했어요', '소음·마감 시간·원상복구 규칙을 다시 확인했어요'] as const;

/** 유형마다 더 확인하는 항목 */
export const SAFETY_BY_TYPE: Partial<Record<ContentTypeKey, readonly string[]>> = {
  PERFORMANCE: ['음향 크기를 거점의 소음 규칙에 맞췄어요'],
  CLASS: ['화기·칼 같은 도구의 안전 수칙을 참가자에게 알릴 준비가 됐어요'],
  FOOD: ['조리 기구와 가스·전기 연결을 점검했어요'],
  TOUR: ['인원을 확인할 안전 책임자를 정했어요'],
};

export function safetyItems(type: ContentTypeKey): string[] {
  return [...SAFETY_COMMON, ...(SAFETY_BY_TYPE[type] ?? [])];
}

/** 동의 기록에 남기는 점검 원문 */
export function safetyText(type: ContentTypeKey): string {
  return safetyItems(type)
    .map((s) => `✓ ${s}`)
    .join('\n');
}
