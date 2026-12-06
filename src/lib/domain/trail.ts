// 밤 도장판의 순수 규칙. 시민이 방문 확인을 남기면 도장이 찍히고, 같은 밤에 이어 간 곳이 길로 이어진다.
// 도장은 기기(localStorage)에만 둔다. 서버에는 지금처럼 슬롯별 방문 확인만 남고,
// 누가 어디를 이어 갔는지는 남지 않는다(설계: docs/designs/night-outcome-loop.md의 "기기 구분과 개인정보").
// 개인 순위는 만들지 않는다. 순위는 동네(자치구) 단위로만 매긴다.

import { addDaysKst, nightDayStr } from '../time';

export interface Stamp {
  slotId: string;
  title: string;
  placeName: string;
  district: string;
  lat: number;
  lng: number;
  /** 도장을 찍은 시각(ISO) */
  at: string;
  /** 예시 일정에서 찍은 도장 */
  sample: boolean;
}

/** 기기에 보관하는 도장의 상한. 넘으면 오래된 것부터 버린다. */
export const MAX_STAMPS = 200;
/** "다음 갈 곳"으로 권하는 최대 직선거리 */
export const NEXT_MAX_DISTANCE_M = 2000;
/** 불빛이 가장 밝아지는 도장 수 */
export const TRAIL_GOAL = 3;

const isStamp = (v: unknown): v is Stamp => {
  if (!v || typeof v !== 'object') return false;
  const s = v as Record<string, unknown>;
  return (
    typeof s.slotId === 'string' &&
    typeof s.title === 'string' &&
    typeof s.placeName === 'string' &&
    typeof s.district === 'string' &&
    typeof s.lat === 'number' &&
    typeof s.lng === 'number' &&
    typeof s.at === 'string' &&
    !Number.isNaN(Date.parse(s.at)) &&
    typeof s.sample === 'boolean'
  );
};

const byTime = (a: Stamp, b: Stamp) => Date.parse(a.at) - Date.parse(b.at);

/** 저장소에서 읽은 값을 검증한다. 형식이 맞지 않는 항목은 버린다. */
export function parseStamps(raw: unknown): Stamp[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter(isStamp).sort(byTime).slice(-MAX_STAMPS);
}

/** 도장을 더한다. 같은 슬롯의 도장이 이미 있으면 바꾸지 않는다(먼저 찍은 시각을 유지). */
export function addStamp(list: Stamp[], stamp: Stamp): Stamp[] {
  if (list.some((s) => s.slotId === stamp.slotId)) return list;
  return [...list, stamp].sort(byTime).slice(-MAX_STAMPS);
}

/** 오늘 밤(새벽 6시 전은 전날 밤)에 찍은 도장을 찍은 순서대로 */
export function tonightTrail(list: Stamp[], now: Date): Stamp[] {
  const night = nightDayStr(now);
  return list.filter((s) => nightDayStr(new Date(s.at)) === night).sort(byTime);
}

/** 밤별로 묶는다. 최근 밤이 먼저 온다. */
export function nightsOf(list: Stamp[]): { night: string; stamps: Stamp[] }[] {
  const by = new Map<string, Stamp[]>();
  for (const s of [...list].sort(byTime)) {
    const night = nightDayStr(new Date(s.at));
    (by.get(night) ?? by.set(night, []).get(night)!).push(s);
  }
  return [...by].map(([night, stamps]) => ({ night, stamps })).sort((a, b) => (a.night < b.night ? 1 : -1));
}

/** 도장을 찍은 적이 있는 자치구 */
/**
 * 연속으로 나온 밤 수: 오늘 밤(새벽 6시 전이면 지난밤)부터 하루씩 거슬러 올라가며 도장이 있는 밤을 센다.
 * 오늘 밤 도장이 없으면 0이다.
 */
export function nightStreak(list: Stamp[], now: Date): number {
  const nights = new Set(list.map((s) => nightDayStr(new Date(s.at))));
  let day = nightDayStr(now);
  let n = 0;
  while (nights.has(day)) {
    n += 1;
    day = addDaysKst(day, -1);
  }
  return n;
}

export function litDistricts(list: Stamp[]): Set<string> {
  return new Set(list.map((s) => s.district));
}

/** 야치 불빛 단계: 오늘 밤 도장 0, 1, 2, 3개 이상 */
export function trailLevel(count: number): 0 | 1 | 2 | 3 {
  return count <= 0 ? 0 : count >= TRAIL_GOAL ? 3 : (count as 1 | 2);
}

/**
 * 걸어서 걸리는 시간의 어림값(분). 직선거리에 1.3을 곱해 실제 길을 어림하고 분당 70m로 나눈다.
 * 길찾기 결과가 아니므로 화면에는 "직선거리 기준"이라고 적는다.
 */
export function walkMinutes(distanceM: number): number {
  return Math.max(1, Math.round((distanceM * 1.3) / 70));
}

function haversineM(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371008.8;
  const rad = (v: number) => (v * Math.PI) / 180;
  const a = Math.sin(rad(lat2 - lat1) / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(rad(lng2 - lng1) / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

export interface NextPicks<T> {
  /** 오늘 밤(진행 중·곧 시작), 직선거리 2km 안. 가까운 순 */
  near: (T & { distanceM: number })[];
  /** 오늘 밤이지만 2km보다 먼 곳. 가까운 순. near가 비었을 때 대신 보여 준다 */
  far: (T & { distanceM: number })[];
  /** 오늘 밤은 아니지만 이번 주에 2km 안에서 열리는 곳. 이른 순 */
  later: (T & { distanceM: number })[];
}

/**
 * 다음 갈 곳. 방금 다녀온 슬롯은 뺀다.
 * 걸어서 갈 만한 오늘 밤 콘텐츠를 먼저 고르고, 없을 때 쓸 대안(먼 곳, 이번 주)을 함께 돌려준다.
 */
export function pickNext<T extends { id: string; lat: number; lng: number; bucket: 'NOW' | 'SOON' | 'WEEK' | null; startAt: string }>(
  from: { slotId: string; lat: number; lng: number },
  events: T[],
): NextPicks<T> {
  const all = events.filter((e) => e.id !== from.slotId && e.bucket).map((e) => ({ ...e, distanceM: Math.round(haversineM(from.lat, from.lng, e.lat, e.lng)) }));
  const tonight = all.filter((e) => e.bucket !== 'WEEK').sort((a, b) => a.distanceM - b.distanceM || (a.bucket === 'NOW' ? 0 : 1) - (b.bucket === 'NOW' ? 0 : 1));
  return {
    near: tonight.filter((e) => e.distanceM <= NEXT_MAX_DISTANCE_M),
    far: tonight.filter((e) => e.distanceM > NEXT_MAX_DISTANCE_M),
    later: all.filter((e) => e.bucket === 'WEEK' && e.distanceM <= NEXT_MAX_DISTANCE_M).sort((a, b) => (a.startAt < b.startAt ? -1 : 1)),
  };
}

export interface DistrictScore {
  district: string;
  /** 방문 확인 건수 */
  checkins: number;
  /** 집계에 들어간 운영 수 */
  runs: number;
  /** 방문 확인이 가장 많은 거점 */
  topPlace: string;
}

/**
 * 동네(자치구) 순위. 개인이 아니라 동네 단위로만 센다.
 * 넘겨받은 운영은 이미 검증된 것(현장 기록이 있고 방문 확인이 현장 인원을 넘지 않음)이어야 한다.
 */
export function districtBoard(runs: { district: string; placeName: string; checkins: number }[]): DistrictScore[] {
  const by = new Map<string, { checkins: number; runs: number; places: Map<string, number> }>();
  for (const r of runs) {
    const d = by.get(r.district) ?? by.set(r.district, { checkins: 0, runs: 0, places: new Map() }).get(r.district)!;
    d.checkins += r.checkins;
    d.runs += 1;
    d.places.set(r.placeName, (d.places.get(r.placeName) ?? 0) + r.checkins);
  }
  return [...by]
    .map(([district, d]) => ({ district, checkins: d.checkins, runs: d.runs, topPlace: [...d.places].sort((a, b) => b[1] - a[1])[0][0] }))
    .filter((d) => d.checkins > 0)
    .sort((a, b) => b.checkins - a.checkins || (a.district < b.district ? -1 : 1));
}
