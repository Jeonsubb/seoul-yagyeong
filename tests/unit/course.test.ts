import { describe, expect, it } from 'vitest';
import { MAX_HOP_M, planCourses } from '@/lib/domain/course';

// 위도 0.001도는 약 111m
const ev = (id: string, placeId: string, lat: number, lng = 127) => ({ id, placeId, district: '도봉구', lat, lng });

describe('오늘 밤 코스', () => {
  it('가까운 자리를 가까운 순으로 잇고 걷는 시간을 붙인다', () => {
    const plans = planCourses([ev('a', 'p1', 37.65), ev('b', 'p2', 37.653), ev('c', 'p3', 37.657)], []);
    expect(plans).toHaveLength(1);
    expect(plans[0].stops.map((s) => s.id)).toEqual(['a', 'b', 'c']);
    expect(plans[0].walks).toHaveLength(2);
    expect(plans[0].area).toBe('도봉구');
  });
  it('가까운 문화행사가 있으면 거기서 시작한다', () => {
    const plans = planCourses([ev('a', 'p1', 37.65), ev('b', 'p2', 37.653)], [{ id: 'show', lat: 37.648, lng: 127 }]);
    expect(plans[0].stops).toEqual([
      { kind: 'outside', id: 'show' },
      { kind: 'event', id: 'a' },
      { kind: 'event', id: 'b' },
    ]);
  });
  it('한 곳뿐이거나 너무 멀면 코스가 되지 않는다', () => {
    expect(planCourses([ev('a', 'p1', 37.65)], [])).toEqual([]);
    const far = 37.65 + (MAX_HOP_M / 111_000) * 1.5;
    expect(planCourses([ev('a', 'p1', 37.65), ev('b', 'p2', far)], [])).toEqual([]);
  });
  it('같은 거점의 자리는 이어 붙이지 않는다', () => {
    expect(planCourses([ev('a', 'p1', 37.65), ev('b', 'p1', 37.6501)], [])).toEqual([]);
  });
  it('한 자리는 한 코스에만 들어가고, 긴 코스를 먼저 준다', () => {
    const plans = planCourses([ev('a', 'p1', 37.65), ev('b', 'p2', 37.652), ev('x', 'p8', 37.5), ev('y', 'p9', 37.502), ev('z', 'p10', 37.504)], []);
    expect(plans.map((p) => p.stops.length)).toEqual([3, 2]);
    const ids = plans.flatMap((p) => p.stops.map((s) => s.id));
    expect(new Set(ids).size).toBe(ids.length);
  });
});
