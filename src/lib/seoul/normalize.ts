// OpenAPI 원본 행 → 내부 정규화 타입. 순수 함수만 둔다(단위 테스트 대상).
// 컬럼명은 2026-12-01 실제 응답과 공식 명세로 확인했다(docs/data.md 참고).

import { epsg5181ToWgs84, median } from '../geo';
import type { ForecastHour } from '../domain/run-safety';
import { parseSeoulTime } from '../time';

type Row = Record<string, unknown>;

export function num(v: unknown): number {
  if (typeof v === 'number') return Number.isFinite(v) ? v : 0;
  if (typeof v === 'string') {
    const n = Number(v.replace(/,/g, '').trim());
    return Number.isFinite(n) ? n : 0;
  }
  return 0;
}

function numOrNull(v: unknown): number | null {
  if (v === null || v === undefined || v === '' || v === '-') return null;
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  if (typeof v === 'string') {
    const n = Number(v.replace(/,/g, '').trim());
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

const str = (v: unknown): string => (typeof v === 'string' ? v.trim() : v == null ? '' : String(v));
/** 빈 문자열과 "-"(값 없음 표기)는 null로 본다. */
const strOrNull = (v: unknown): string | null => {
  const s = str(v);
  return s === '' || s === '-' ? null : s;
};

// ── 분기 데이터 ──

export interface TradeAreaN {
  trdarCd: string;
  name: string;
  typeCd: string;
  typeName: string;
  x: number;
  y: number;
  lat: number;
  lng: number;
  guCd: string;
  guName: string;
  dongCd: string;
  dongName: string;
  areaSqm: number;
}

export function normalizeTradeArea(r: Row): TradeAreaN | null {
  const trdarCd = str(r.TRDAR_CD);
  const x = num(r.XCNTS_VALUE);
  const y = num(r.YDNTS_VALUE);
  if (!trdarCd || !x || !y) return null;
  const { lat, lng } = epsg5181ToWgs84(x, y);
  return {
    trdarCd,
    name: str(r.TRDAR_CD_NM),
    typeCd: str(r.TRDAR_SE_CD),
    typeName: str(r.TRDAR_SE_CD_NM),
    x,
    y,
    lat: Math.round(lat * 1e6) / 1e6,
    lng: Math.round(lng * 1e6) / 1e6,
    guCd: str(r.SIGNGU_CD),
    guName: str(r.SIGNGU_CD_NM),
    dongCd: str(r.ADSTRD_CD),
    dongName: str(r.ADSTRD_CD_NM),
    areaSqm: num(r.RELM_AR),
  };
}

export interface FlpopN {
  trdarCd: string;
  quarter: string;
  total: number;
  tz0006: number;
  tz0611: number;
  tz1114: number;
  tz1417: number;
  tz1721: number;
  tz2124: number;
}

export function normalizeFlpop(r: Row): FlpopN | null {
  const trdarCd = str(r.TRDAR_CD);
  const quarter = str(r.STDR_YYQU_CD);
  if (!trdarCd || !quarter) return null;
  return {
    trdarCd,
    quarter,
    total: num(r.TOT_FLPOP_CO),
    tz0006: num(r.TMZON_00_06_FLPOP_CO),
    tz0611: num(r.TMZON_06_11_FLPOP_CO),
    tz1114: num(r.TMZON_11_14_FLPOP_CO),
    tz1417: num(r.TMZON_14_17_FLPOP_CO),
    tz1721: num(r.TMZON_17_21_FLPOP_CO),
    tz2124: num(r.TMZON_21_24_FLPOP_CO),
  };
}

export interface SalesN {
  trdarCd: string;
  quarter: string;
  industryCd: string;
  industryName: string;
  amount: number;
  count: number;
  amt0006: number;
  amt0611: number;
  amt1114: number;
  amt1417: number;
  amt1721: number;
  amt2124: number;
  cnt1721: number;
  cnt2124: number;
}

export function normalizeSales(r: Row): SalesN | null {
  const trdarCd = str(r.TRDAR_CD);
  const quarter = str(r.STDR_YYQU_CD);
  const industryCd = str(r.SVC_INDUTY_CD);
  if (!trdarCd || !quarter || !industryCd) return null;
  return {
    trdarCd,
    quarter,
    industryCd,
    industryName: str(r.SVC_INDUTY_CD_NM),
    amount: num(r.THSMON_SELNG_AMT),
    count: num(r.THSMON_SELNG_CO),
    amt0006: num(r.TMZON_00_06_SELNG_AMT),
    amt0611: num(r.TMZON_06_11_SELNG_AMT),
    amt1114: num(r.TMZON_11_14_SELNG_AMT),
    amt1417: num(r.TMZON_14_17_SELNG_AMT),
    amt1721: num(r.TMZON_17_21_SELNG_AMT),
    amt2124: num(r.TMZON_21_24_SELNG_AMT),
    cnt1721: num(r.TMZON_17_21_SELNG_CO),
    cnt2124: num(r.TMZON_21_24_SELNG_CO),
  };
}

export interface StoresN {
  trdarCd: string;
  quarter: string;
  industryCd: string;
  industryName: string;
  storeCount: number;
  totalCount: number;
  franchise: number;
  openRate: number;
  closeRate: number;
}

export function normalizeStores(r: Row): StoresN | null {
  const trdarCd = str(r.TRDAR_CD);
  const quarter = str(r.STDR_YYQU_CD);
  const industryCd = str(r.SVC_INDUTY_CD);
  if (!trdarCd || !quarter || !industryCd) return null;
  return {
    trdarCd,
    quarter,
    industryCd,
    industryName: str(r.SVC_INDUTY_CD_NM),
    storeCount: num(r.STOR_CO),
    totalCount: num(r.SIMILR_INDUTY_STOR_CO),
    franchise: num(r.FRC_STOR_CO),
    openRate: num(r.OPBIZ_RT),
    closeRate: num(r.CLSBIZ_RT),
  };
}

// ── 실시간 도시데이터 ──

export interface CitySnapshotN {
  areaCd: string;
  name: string;
  observedAt: Date;
  congestLevel: string;
  popMin: number;
  popMax: number;
  cmrclLevel: string | null;
  payCnt: number | null;
  payAmtMin: number | null;
  payAmtMax: number | null;
  cmrclAt: Date | null;
  temp: number | null;
  sensibleTemp: number | null;
  precipitation: string | null;
  precptType: string | null;
  pcpMsg: string | null;
  skyStatus: string | null;
  pm10Index: string | null;
  weatherAt: Date | null;
  /** 24시간 예보(시간별). 응답에 없으면 null */
  forecast: ForecastHour[] | null;
  /** 응답 안의 교통 시설 좌표로 추정한 장소 중심 */
  lat: number | null;
  lng: number | null;
  coordSource: string | null;
}

function firstOf(v: unknown): Row | null {
  if (Array.isArray(v)) return (v[0] as Row) ?? null;
  if (v && typeof v === 'object') return v as Row;
  return null;
}

function collectCoords(list: unknown, xKey: string, yKey: string): { lat: number; lng: number }[] {
  if (!Array.isArray(list)) return [];
  const out: { lat: number; lng: number }[] = [];
  for (const it of list as Row[]) {
    const lng = numOrNull(it?.[xKey]);
    const lat = numOrNull(it?.[yKey]);
    if (lat && lng && lat > 37 && lat < 38 && lng > 126 && lng < 128) out.push({ lat, lng });
  }
  return out;
}

/**
 * citydata 응답에는 장소 중심 좌표가 없다.
 * 장소 안의 버스정류소·지하철역·따릉이 대여소·주차장 좌표의 중앙값을 장소 위치로 추정한다.
 */
export function estimateCenter(city: Row): { lat: number; lng: number; source: string } | null {
  const groups: [string, { lat: number; lng: number }[]][] = [
    ['bus', collectCoords(city.BUS_STN_STTS, 'BUS_STN_X', 'BUS_STN_Y')],
    ['subway', collectCoords(city.SUB_STTS, 'SUB_STN_X', 'SUB_STN_Y')],
    ['sbike', collectCoords(city.SBIKE_STTS, 'SBIKE_X', 'SBIKE_Y')],
    ['parking', collectCoords(city.PRK_STTS, 'LNG', 'LAT')],
  ];
  const used = groups.filter(([, pts]) => pts.length > 0);
  const all = used.flatMap(([, pts]) => pts);
  if (all.length === 0) return null;
  const lat = median(all.map((p) => p.lat))!;
  const lng = median(all.map((p) => p.lng))!;
  return {
    lat: Math.round(lat * 1e6) / 1e6,
    lng: Math.round(lng * 1e6) / 1e6,
    source: `derived:${used.map(([k, pts]) => `${k}${pts.length}`).join('+')}`,
  };
}

export function normalizeCityData(city: Row): CitySnapshotN | null {
  const areaCd = str(city.AREA_CD);
  const ppl = firstOf(city.LIVE_PPLTN_STTS);
  if (!areaCd || !ppl) return null;
  const observedAt = parseSeoulTime(ppl.PPLTN_TIME);
  if (!observedAt) return null;

  const cm = firstOf(city.LIVE_CMRCL_STTS);
  const w = firstOf(city.WEATHER_STTS);
  const fcst = w && Array.isArray(w.FCST24HOURS) ? (w.FCST24HOURS as Row[]) : [];
  const fc = fcst[0] ?? null;
  // 24시간 예보: 시각을 읽을 수 있는 칸만 남긴다
  const forecast: ForecastHour[] = fcst.flatMap((f) => {
    const at = parseSeoulTime(f.FCST_DT);
    return at ? [{ at: at.toISOString(), temp: numOrNull(f.TEMP), rainChance: numOrNull(f.RAIN_CHANCE), precptType: strOrNull(f.PRECPT_TYPE), sky: strOrNull(f.SKY_STTS) }] : [];
  });
  const center = estimateCenter(city);

  return {
    areaCd,
    name: str(city.AREA_NM),
    observedAt,
    congestLevel: str(ppl.AREA_CONGEST_LVL),
    popMin: Math.round(num(ppl.AREA_PPLTN_MIN)),
    popMax: Math.round(num(ppl.AREA_PPLTN_MAX)),
    cmrclLevel: cm ? strOrNull(cm.AREA_CMRCL_LVL) : null,
    payCnt: cm ? numOrNull(cm.AREA_SH_PAYMENT_CNT) : null,
    payAmtMin: cm ? numOrNull(cm.AREA_SH_PAYMENT_AMT_MIN) : null,
    payAmtMax: cm ? numOrNull(cm.AREA_SH_PAYMENT_AMT_MAX) : null,
    cmrclAt: cm ? parseSeoulTime(cm.CMRCL_TIME) : null,
    temp: w ? numOrNull(w.TEMP) : null,
    sensibleTemp: w ? numOrNull(w.SENSIBLE_TEMP) : null,
    precipitation: w ? strOrNull(w.PRECIPITATION) : null,
    precptType: w ? strOrNull(w.PRECPT_TYPE) : null,
    pcpMsg: w ? strOrNull(w.PCP_MSG) : null,
    skyStatus: fc ? strOrNull(fc.SKY_STTS) : null,
    pm10Index: w ? strOrNull(w.PM10_INDEX) : null,
    weatherAt: w ? parseSeoulTime(w.WEATHER_TIME) : null,
    forecast: forecast.length ? forecast : null,
    lat: center?.lat ?? null,
    lng: center?.lng ?? null,
    coordSource: center?.source ?? null,
  };
}
