// 시민용 "오늘 밤" 화면의 구간 분류.

import type { Locale } from '../i18n/config';
import { t } from '../i18n/translate';
import { addDaysKst, fromKst, kstDateStr } from '../time';

export type TonightBucket = 'NOW' | 'SOON' | 'WEEK';

/** 한국어 구간 이름. 화면 언어에 맞춘 이름은 사전의 `bucket.NOW` 등을 쓴다(src/lib/i18n). */
export const TONIGHT_BUCKET_LABEL: Record<TonightBucket, string> = {
  NOW: '진행 중',
  SOON: '곧 시작',
  WEEK: '이번 주',
};

/** "곧 시작"의 끝: 달력상 오늘(KST)의 다음 날 06:00. 오늘 밤과 이어지는 새벽까지 포함한다. */
export function tonightBoundary(now: Date): Date {
  return fromKst(addDaysKst(kstDateStr(now), 1), '06:00')!;
}

/**
 * 지금 시각 기준 분류.
 *  - NOW : 시작했고 아직 안 끝남
 *  - SOON: 아직 시작 전이고 오늘 밤(다음 날 06시 전)에 시작
 *  - WEEK: 그 이후 7일 이내에 시작
 *  - null: 이미 끝났거나 7일보다 먼 일정
 */
export function classifyTonight(now: Date, slot: { startAt: Date; endAt: Date }): TonightBucket | null {
  const t = now.getTime();
  if (slot.endAt.getTime() <= t) return null;
  if (slot.startAt.getTime() <= t) return 'NOW';
  if (slot.startAt.getTime() < tonightBoundary(now).getTime()) return 'SOON';
  if (slot.startAt.getTime() < t + 7 * 86400000) return 'WEEK';
  return null;
}

export function groupTonight<T extends { startAt: Date; endAt: Date }>(now: Date, slots: T[]): Record<TonightBucket, T[]> {
  const out: Record<TonightBucket, T[]> = { NOW: [], SOON: [], WEEK: [] };
  for (const s of slots) {
    const b = classifyTonight(now, s);
    if (b) out[b].push(s);
  }
  for (const k of Object.keys(out) as TonightBucket[]) out[k].sort((a, b) => a.startAt.getTime() - b.startAt.getTime());
  return out;
}

/** 시작까지 남은 시간을 짧게 표현한다. 화면 언어를 넘기지 않으면 한국어다. */
export function startsInLabel(now: Date, startAt: Date, locale: Locale = 'ko'): string {
  const min = Math.round((startAt.getTime() - now.getTime()) / 60000);
  if (min <= 0) return t(locale, 'bucket.NOW');
  if (min < 60) return t(locale, 'startsIn.min', { min });
  const h = Math.floor(min / 60);
  const m = min % 60;
  if (h < 24) return m ? t(locale, 'startsIn.hourMin', { h, m }) : t(locale, 'startsIn.hour', { h });
  return t(locale, 'startsIn.days', { d: Math.floor(h / 24) });
}
