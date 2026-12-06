// 오늘 밤 코스: 걸어서 이을 수 있는 자리를 두세 곳 묶는다(대회 주제 "골목 연결"). 웹과 앱이 같은 규칙을 쓴다.
// - 오늘 밤 열리는 서울야경 자리를 기준으로, 앞뒤 자리 사이가 MAX_HOP_M(직선거리) 안인 곳을 가까운 순으로 잇는다.
// - 서울시 문화행사(공공데이터)가 가까이 있으면 거기서 시작해 골목의 자리로 이어지게 한다.
// - 야경 명소는 넣지 않는다(휴관일과 운영 시간을 원문 글로만 알 수 있어서, 닫힌 곳을 권할 수 있다).
// - 걷는 시간은 직선거리로 어림한 값이다.

import { haversineM } from '../geo';
import { walkMinutes } from './trail';

/** 코스에서 앞뒤 자리 사이의 최대 거리(직선, 미터) */
export const MAX_HOP_M = 1200;
export const MAX_STOPS = 3;

export interface CoursePoint {
  id: string;
  lat: number;
  lng: number;
}

/** 서울야경 자리(확정된 콘텐츠). 같은 거점의 자리는 한 코스에 한 번만 넣는다 */
export interface CourseEventPoint extends CoursePoint {
  placeId: string;
  district: string;
}

export interface CourseStopRef {
  kind: 'event' | 'outside';
  id: string;
}

export interface CoursePlan {
  /** 코스 이름에 쓰는 자치구 */
  area: string;
  stops: CourseStopRef[];
  /** 자리 사이를 걷는 시간(분). 길이는 stops.length - 1 */
  walks: number[];
}

const dist = (a: CoursePoint, b: CoursePoint) => haversineM(a.lat, a.lng, b.lat, b.lng);

/** 오늘 밤 열리는 자리(events)와 오늘 밤의 문화행사(outside)로 코스를 만든다. 두 곳 이상 이어질 때만 코스가 된다. */
export function planCourses(events: CourseEventPoint[], outside: CoursePoint[], max = 2): CoursePlan[] {
  const used = new Set<string>();
  const plans: CoursePlan[] = [];
  const nearest = <T extends CoursePoint>(from: CoursePoint, list: T[]): T | undefined =>
    list
      .map((x) => ({ x, m: dist(from, x) }))
      .filter((v) => v.m <= MAX_HOP_M)
      .sort((a, b) => a.m - b.m)[0]?.x;

  for (const seed of events) {
    if (used.has(seed.id)) continue;
    const points: (CoursePoint & { kind: 'event' | 'outside'; placeId?: string })[] = [];
    // 가까운 문화행사가 있으면 거기서 시작한다
    const lead = nearest(seed, outside);
    if (lead) points.push({ ...lead, kind: 'outside' });
    points.push({ ...seed, kind: 'event' });
    const mine = new Set([seed.id]);
    while (points.length < MAX_STOPS) {
      const last = points[points.length - 1];
      const next = nearest(
        last,
        events.filter((e) => !used.has(e.id) && !mine.has(e.id) && e.placeId !== (last.kind === 'event' ? last.placeId : '')),
      );
      if (!next) break;
      mine.add(next.id);
      points.push({ ...next, kind: 'event' });
    }
    if (points.length < 2) continue;
    for (const id of mine) used.add(id);
    plans.push({ area: seed.district, stops: points.map((p) => ({ kind: p.kind, id: p.id })), walks: points.slice(1).map((p, i) => walkMinutes(dist(points[i], p))) });
  }
  return plans.sort((a, b) => b.stops.length - a.stops.length).slice(0, max);
}
