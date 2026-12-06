import { describe, expect, it } from 'vitest';
import { addStamp, districtBoard, litDistricts, MAX_STAMPS, nightsOf, parseStamps, pickNext, tonightTrail, trailLevel, walkMinutes, type Stamp } from '@/lib/domain/trail';

const stamp = (slotId: string, at: string, over: Partial<Stamp> = {}): Stamp => ({
  slotId,
  title: `콘텐츠 ${slotId}`,
  placeName: '사당오락 달빛야장',
  district: '동작구',
  lat: 37.4766,
  lng: 126.9816,
  at,
  sample: true,
  ...over,
});

// KST 2026-12-01 21:00 = UTC 12:00
const NIGHT = '2026-12-01T12:00:00.000Z';

describe('도장 보관', () => {
  it('같은 슬롯의 도장은 한 번만 찍히고 먼저 찍은 시각을 유지한다', () => {
    const a = addStamp([], stamp('s1', NIGHT));
    const b = addStamp(a, stamp('s1', '2026-12-01T13:00:00.000Z'));
    expect(b).toHaveLength(1);
    expect(b[0].at).toBe(NIGHT);
  });

  it('상한을 넘으면 오래된 것부터 버린다', () => {
    let list: Stamp[] = [];
    for (let i = 0; i < MAX_STAMPS + 5; i++) list = addStamp(list, stamp(`s${i}`, new Date(Date.parse(NIGHT) + i * 60000).toISOString()));
    expect(list).toHaveLength(MAX_STAMPS);
    expect(list[0].slotId).toBe('s5');
  });

  it('저장소의 값이 깨져 있으면 맞는 항목만 남긴다', () => {
    expect(parseStamps('x')).toEqual([]);
    expect(parseStamps([{ slotId: 's1' }, stamp('s2', NIGHT), { ...stamp('s3', NIGHT), at: '날짜 아님' }, null])).toEqual([stamp('s2', NIGHT)]);
  });
});

describe('오늘 밤 이어가기', () => {
  it('새벽 6시 전에 찍은 도장은 전날 밤으로 묶인다', () => {
    const list = [
      stamp('s1', '2026-12-01T12:00:00.000Z'), // 12/1 21:00
      stamp('s2', '2026-12-01T17:30:00.000Z'), // 12/2 02:30 → 12/1 밤
      stamp('s3', '2026-12-01T21:30:00.000Z'), // 12/2 06:30 → 12/2 밤
    ];
    // 12/2 01:00 KST 기준 "오늘 밤"은 12/1 밤이다
    expect(tonightTrail(list, new Date('2026-12-01T16:00:00.000Z')).map((s) => s.slotId)).toEqual(['s1', 's2']);
    expect(nightsOf(list).map((n) => [n.night, n.stamps.length])).toEqual([
      ['2026-12-02', 1],
      ['2026-12-01', 2],
    ]);
  });

  it('찍은 순서대로 이어진다', () => {
    const list = [stamp('late', '2026-12-01T13:00:00.000Z'), stamp('early', '2026-12-01T11:00:00.000Z')];
    expect(tonightTrail(list, new Date(NIGHT)).map((s) => s.slotId)).toEqual(['early', 'late']);
  });

  it('불빛은 세 곳에서 가장 밝고 그 뒤로는 그대로다', () => {
    expect([0, 1, 2, 3, 7].map(trailLevel)).toEqual([0, 1, 2, 3, 3]);
  });

  it('도장을 찍은 자치구를 모은다', () => {
    const lit = litDistricts([stamp('a', NIGHT), stamp('b', NIGHT), stamp('c', NIGHT, { district: '광진구' })]);
    expect([...lit].sort()).toEqual(['광진구', '동작구']);
  });
});

describe('다음 갈 곳', () => {
  const from = { slotId: 'here', lat: 37.4766, lng: 126.9816 };
  const ev = (id: string, dLat: number, bucket: 'NOW' | 'SOON' | 'WEEK' | null, startAt = '2026-12-01T12:00:00.000Z') => ({ id, lat: from.lat + dLat, lng: from.lng, bucket, startAt });

  it('오늘 밤 콘텐츠 중 2km 안의 것을 가까운 순으로 고른다', () => {
    const picks = pickNext(from, [
      ev('far', 0.03, 'NOW'), // 약 3.3km
      ev('week', 0.001, 'WEEK'),
      ev('soon', 0.005, 'SOON'), // 약 556m
      ev('now', 0.002, 'NOW'), // 약 222m
      ev('here', 0, 'NOW'),
      ev('ended', 0.001, null),
    ]);
    expect(picks.near.map((e) => e.id)).toEqual(['now', 'soon']);
    expect(picks.near[0].distanceM).toBeGreaterThan(200);
    expect(picks.near[0].distanceM).toBeLessThan(240);
  });

  it('먼 오늘 밤 콘텐츠와 이번 주의 근처 일정은 대안으로 따로 돌려준다', () => {
    const picks = pickNext(from, [
      ev('far2', 0.06, 'SOON'),
      ev('far1', 0.03, 'NOW'),
      ev('week-late', 0.001, 'WEEK', '2026-12-04T10:00:00.000Z'),
      ev('week-early', 0.004, 'WEEK', '2026-12-02T10:00:00.000Z'),
      ev('week-far', 0.05, 'WEEK'),
    ]);
    expect(picks.near).toEqual([]);
    expect(picks.far.map((e) => e.id)).toEqual(['far1', 'far2']);
    expect(picks.later.map((e) => e.id)).toEqual(['week-early', 'week-late']);
  });

  it('같은 자리의 다른 콘텐츠는 거리 0으로 나오고, 진행 중인 것이 먼저다', () => {
    expect(pickNext(from, [ev('soon', 0, 'SOON'), ev('now', 0, 'NOW')]).near.map((e) => [e.id, e.distanceM])).toEqual([
      ['now', 0],
      ['soon', 0],
    ]);
  });

  it('걷는 시간은 직선거리의 1.3배를 분당 70m로 나눈 어림값이다', () => {
    expect(walkMinutes(0)).toBe(1);
    expect(walkMinutes(350)).toBe(7);
    expect(walkMinutes(2000)).toBe(37);
  });
});

describe('동네 순위', () => {
  it('자치구별로 방문 확인을 더하고 많은 순으로 세운다', () => {
    const board = districtBoard([
      { district: '동작구', placeName: '사당오락 달빛야장', checkins: 10 },
      { district: '동작구', placeName: '사당1동 먹자골목', checkins: 25 },
      { district: '광진구', placeName: '건대 맛의거리', checkins: 40 },
      { district: '도봉구', placeName: '창동역 상점가', checkins: 0 },
    ]);
    expect(board).toEqual([
      { district: '광진구', checkins: 40, runs: 1, topPlace: '건대 맛의거리' },
      { district: '동작구', checkins: 35, runs: 2, topPlace: '사당1동 먹자골목' },
    ]);
  });
});

describe('연속으로 나온 밤', () => {
  it('오늘 밤부터 거슬러 올라가며 세고, 하루라도 비면 멈춘다', async () => {
    const { nightStreak } = await import('@/lib/domain/trail');
    const now = new Date('2026-12-07T13:00:00Z'); // KST 12.7 22시
    const at = (iso: string) => stamp(iso, iso);
    expect(nightStreak([], now)).toBe(0);
    expect(nightStreak([at('2026-12-07T12:00:00Z')], now)).toBe(1);
    // 12.6 밤(새벽 1시는 12.6 밤으로 센다)과 12.5 밤, 그리고 하루 건너뛴 12.3 밤
    expect(nightStreak([at('2026-12-07T12:00:00Z'), at('2026-12-06T16:00:00Z'), at('2026-12-05T11:00:00Z'), at('2026-12-03T11:00:00Z')], now)).toBe(3);
    // 오늘 밤 도장이 없으면 0
    expect(nightStreak([at('2026-12-06T12:00:00Z')], now)).toBe(0);
  });
});
