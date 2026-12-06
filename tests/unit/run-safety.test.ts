import { describe, expect, it } from 'vitest';
import {
  attendanceState,
  canArrive,
  canMarkNoShow,
  canReconfirm,
  reliability,
  safetyItems,
  safetyText,
  weatherAlert,
  type ForecastHour,
} from '@/lib/domain/run-safety';

const at = (iso: string) => new Date(iso);
// 운영: 12월 8일 18:00~21:00 (KST) = 09:00~12:00 UTC
const run = { startAt: at('2026-12-08T09:00:00Z'), endAt: at('2026-12-08T12:00:00Z'), status: 'CONFIRMED' };
const hour = (h: number, o: Partial<ForecastHour> = {}): ForecastHour => ({ at: `2026-12-08T${String(h).padStart(2, '0')}:00:00Z`, temp: 5, rainChance: 20, precptType: '없음', sky: '흐림', ...o });

describe('날씨 경고', () => {
  it('운영 시간에 비 예보가 없으면 경고가 없다', () => {
    expect(weatherAlert([hour(8), hour(9), hour(10), hour(11)], run.startAt, run.endAt)).toBeNull();
  });
  it('예보가 운영 시간에 닿지 않으면 경고가 없다', () => {
    expect(weatherAlert([hour(3, { rainChance: 90, precptType: '비' })], run.startAt, run.endAt)).toBeNull();
    expect(weatherAlert([], run.startAt, run.endAt)).toBeNull();
  });
  it('강수확률이 60% 이상이면 비 경고', () => {
    const a = weatherAlert([hour(9), hour(10, { rainChance: 70 }), hour(11)], run.startAt, run.endAt)!;
    expect(a).toMatchObject({ kind: 'RAIN', rainChance: 70, at: '2026-12-08T10:00:00Z' });
  });
  it('강수형태가 적혀 있으면 확률이 낮아도 경고', () => {
    expect(weatherAlert([hour(9, { rainChance: 30, precptType: '빗방울' })], run.startAt, run.endAt)?.kind).toBe('RAIN');
  });
  it('눈만 오면 눈 경고, 비와 섞이면 비 경고', () => {
    expect(weatherAlert([hour(9, { precptType: '눈', rainChance: 60 })], run.startAt, run.endAt)?.kind).toBe('SNOW');
    expect(weatherAlert([hour(9, { precptType: '비/눈', rainChance: 60 })], run.startAt, run.endAt)?.kind).toBe('RAIN');
  });
  it('설치 시간(시작 1시간 전)의 비도 본다', () => {
    expect(weatherAlert([hour(8, { precptType: '비', rainChance: 80 }), hour(9)], run.startAt, run.endAt)?.kind).toBe('RAIN');
    expect(weatherAlert([hour(7, { precptType: '비', rainChance: 80 }), hour(9)], run.startAt, run.endAt)).toBeNull();
  });
  it('영하 5도 이하면 한파 경고, 비가 있으면 비가 먼저', () => {
    expect(weatherAlert([hour(9, { temp: -3 }), hour(10, { temp: -6 })], run.startAt, run.endAt)).toMatchObject({ kind: 'COLD', temp: -6, at: '2026-12-08T10:00:00Z' });
    expect(weatherAlert([hour(9, { temp: -6, precptType: '눈', rainChance: 70 })], run.startAt, run.endAt)?.kind).toBe('SNOW');
    expect(weatherAlert([hour(9, { temp: -4 })], run.startAt, run.endAt)).toBeNull();
  });
});

describe('출석', () => {
  const none = { reconfirmedAt: null, arrivedAt: null, noShowAt: null };
  it('시작 24시간 전까지는 할 일이 없다', () => {
    expect(attendanceState(none, run, at('2026-12-07T08:59:00Z'))).toBe('NONE');
    expect(canReconfirm(none, run, at('2026-12-07T08:59:00Z'))).toBe(false);
  });
  it('24시간 전부터 참석 확인, 확인하면 RECONFIRMED', () => {
    expect(attendanceState(none, run, at('2026-12-07T09:00:00Z'))).toBe('RECONFIRM_DUE');
    expect(canReconfirm(none, run, at('2026-12-07T09:00:00Z'))).toBe(true);
    expect(attendanceState({ ...none, reconfirmedAt: at('2026-12-07T10:00:00Z') }, run, at('2026-12-07T11:00:00Z'))).toBe('RECONFIRMED');
  });
  it('2시간 전부터 끝날 때까지 도착 확인', () => {
    expect(attendanceState(none, run, at('2026-12-08T07:00:00Z'))).toBe('ARRIVE_DUE');
    expect(canArrive(none, run, at('2026-12-08T06:59:00Z'))).toBe(false);
    expect(canArrive(none, run, at('2026-12-08T11:59:00Z'))).toBe(true);
    // 참석 확인을 건너뛰었어도 도착 확인 시간에 참석 확인을 할 수 있다
    expect(canReconfirm(none, run, at('2026-12-08T07:30:00Z'))).toBe(true);
    expect(canReconfirm({ ...none, reconfirmedAt: at('2026-12-07T10:00:00Z') }, run, at('2026-12-08T07:30:00Z'))).toBe(false);
  });
  it('도착했으면 ARRIVED, 도착 없이 끝나면 MISSED, 노쇼 표시가 가장 먼저', () => {
    expect(attendanceState({ ...none, arrivedAt: at('2026-12-08T08:30:00Z') }, run, at('2026-12-08T13:00:00Z'))).toBe('ARRIVED');
    expect(attendanceState(none, run, at('2026-12-08T12:00:00Z'))).toBe('MISSED');
    expect(attendanceState(none, { ...run, status: 'COMPLETED' }, at('2026-12-08T11:00:00Z'))).toBe('MISSED');
    expect(attendanceState({ ...none, arrivedAt: at('2026-12-08T08:30:00Z'), noShowAt: at('2026-12-08T10:00:00Z') }, run, at('2026-12-08T13:00:00Z'))).toBe('NO_SHOW');
    expect(attendanceState(none, { ...run, status: 'CANCELLED' }, at('2026-12-08T10:00:00Z'))).toBe('NONE');
  });
  it('노쇼 표시는 시작 30분 뒤부터, 도착 확인이 없을 때만', () => {
    expect(canMarkNoShow(none, run, at('2026-12-08T09:29:00Z'))).toBe(false);
    expect(canMarkNoShow(none, run, at('2026-12-08T09:30:00Z'))).toBe(true);
    expect(canMarkNoShow(none, { ...run, status: 'COMPLETED' }, at('2026-12-09T00:00:00Z'))).toBe(true);
    expect(canMarkNoShow({ ...none, arrivedAt: at('2026-12-08T08:30:00Z') }, run, at('2026-12-08T10:00:00Z'))).toBe(false);
    expect(canMarkNoShow(none, { ...run, status: 'CANCELLED' }, at('2026-12-08T10:00:00Z'))).toBe(false);
  });
  it('출석 기록은 끝난 운영만 센다', () => {
    const now = at('2026-12-08T00:00:00Z');
    const r = reliability(
      [
        { endAt: '2026-12-01T12:00:00Z', status: 'SETTLED', noShowAt: null },
        { endAt: '2026-12-02T12:00:00Z', status: 'COMPLETED', noShowAt: '2026-12-02T10:00:00Z' },
        { endAt: '2026-12-03T12:00:00Z', status: 'CANCELLED', noShowAt: null },
        { endAt: '2026-12-09T12:00:00Z', status: 'CONFIRMED', noShowAt: null },
      ],
      now,
    );
    expect(r).toEqual({ runs: 2, noShows: 1 });
  });
  it('노쇼로 기록된 운영은 끝나기 전이라도 바로 센다', () => {
    const now = at('2026-12-08T10:00:00Z');
    expect(reliability([{ endAt: '2026-12-08T12:00:00Z', status: 'CONFIRMED', noShowAt: '2026-12-08T09:40:00Z' }], now)).toEqual({ runs: 1, noShows: 1 });
    expect(reliability([{ endAt: '2026-12-08T12:00:00Z', status: 'CANCELLED', noShowAt: '2026-12-08T09:40:00Z' }], now)).toEqual({ runs: 0, noShows: 0 });
  });
});

describe('안전 점검', () => {
  it('공통 항목에 유형별 항목을 더한다', () => {
    expect(safetyItems('GOODS')).toHaveLength(4);
    expect(safetyItems('PERFORMANCE')).toHaveLength(5);
    expect(safetyText('FOOD').split('\n')).toHaveLength(5);
    expect(safetyText('GOODS')).toContain('✓ 통행로와 비상구를 막지 않았어요');
  });
});
