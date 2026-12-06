import { beforeEach, describe, expect, it, vi } from 'vitest';

// getLocale()이 읽는 쿠키를 테스트마다 바꿔 끼운다.
const cookie = vi.hoisted(() => ({ value: undefined as string | undefined }));
vi.mock('next/headers', () => ({
  cookies: async () => ({ get: (name: string) => (cookie.value === undefined ? undefined : { name, value: cookie.value }) }),
}));

import { CONTENT_TYPES } from '@/lib/domain/content-types';
import { checkinWindow, NEXT_ACTION_LABEL, VISIT_REASON_LABEL } from '@/lib/domain/outcome';
import { startsInLabel, TONIGHT_BUCKET_LABEL } from '@/lib/domain/tonight';
import { getLocale, getMessages, interpolate, isLocale, LOCALE_COOKIE, LOCALES, resolveLocale, t, translator, type Locale, type MessageKey } from '@/lib/i18n';
import { en } from '@/lib/i18n/en';
import { ja } from '@/lib/i18n/ja';
import { ko } from '@/lib/i18n/ko';
import { abuseReasonText, congestLevelText, congestText, precipText, skyText, weatherText } from '@/lib/i18n/labels';
import { markRecommended, type EventItem } from '@/lib/services/events';
import { formatKstDate, formatKstRange, formatKstShort, fromKst, relativeDayLabel } from '@/lib/time';
import { ABUSE_REASONS } from '@/lib/validation';

const kst = (d: string, time: string) => fromKst(d, time)!;
const HANGUL = /[가-힣]/;
/** 문구 안의 자리표시 이름들: "{n}곳" → ["n"], "{n:spot|spots}" → ["n"] */
const placeholders = (s: string) => [...new Set([...s.matchAll(/\{(\w+)(?::[^{}]*)?\}/g)].map((m) => m[1]))].sort();

describe('사전(ko·en·ja)', () => {
  const keys = Object.keys(ko).sort();

  it('세 언어의 키가 같다', () => {
    expect(Object.keys(en).sort()).toEqual(keys);
    expect(Object.keys(ja).sort()).toEqual(keys);
  });

  it('한국어 문구가 있는 키는 다른 언어에도 문구가 있다', () => {
    for (const key of keys as MessageKey[]) {
      if (ko[key] === '') continue; // 어순 때문에 한국어에서만 비는 조각(fav.empty.pre)
      expect(en[key], `en ${key}`).not.toBe('');
      expect(ja[key], `ja ${key}`).not.toBe('');
    }
  });

  it('자리표시 이름이 세 언어에서 같다', () => {
    for (const key of keys as MessageKey[]) {
      // 단·복수 조각만 있는 영어 문구(unit.spot)는 한국어·일본어에 자리표시가 없어도 된다.
      const base = placeholders(ko[key]);
      for (const name of base) {
        expect(placeholders(en[key]), `en ${key}`).toContain(name);
        expect(placeholders(ja[key]), `ja ${key}`).toContain(name);
      }
      expect(placeholders(ja[key]), `ja ${key}`).toEqual(base);
    }
  });

  it('영어·일본어 문구에 한글이 남아 있지 않다', () => {
    for (const key of keys as MessageKey[]) {
      expect(en[key], `en ${key}`).not.toMatch(HANGUL);
      expect(ja[key], `ja ${key}`).not.toMatch(HANGUL);
    }
  });

  it('어느 언어에서나 서울시 공식 서비스가 아니라고 밝힌다', () => {
    expect(t('ko', 'footer.disclaimer.strong')).toBe('서울시 공식 서비스가 아니며');
    expect(t('en', 'footer.disclaimer.strong')).toMatch(/not an official seoul/i);
    expect(t('ja', 'footer.disclaimer.strong')).toContain('公式サービスではありません');
  });

  it('getMessages는 그 언어의 사전을 돌려준다', () => {
    expect(getMessages('ko')).toBe(ko);
    expect(getMessages('en')).toBe(en);
    expect(getMessages('ja')).toBe(ja);
  });
});

describe('문구 치환', () => {
  it('{name}을 값으로 바꾼다', () => {
    expect(interpolate('{place}에서 {when}', { place: '달빛야장', when: '18:00' })).toBe('달빛야장에서 18:00');
    expect(interpolate('{n}곳 중 {n}곳', { n: 3 })).toBe('3곳 중 3곳');
    expect(t('ko', 'count.spots', { n: 3 })).toBe('3곳');
    expect(t('ja', 'count.spots', { n: 3 })).toBe('3か所');
    expect(t('ko', 'fav.addAria', { title: '달빛 공연' })).toBe('달빛 공연 찜하기');
    expect(translator('en')('fav.addAria', { title: 'Moonlight' })).toBe('Save Moonlight');
  });

  it('값이 없는 자리표시는 그대로 두고, 값 안의 중괄호는 다시 바꾸지 않는다', () => {
    expect(interpolate('{a} {b}', { a: 'x' })).toBe('x {b}');
    expect(interpolate('{a} {b}')).toBe('{a} {b}');
    expect(interpolate('{a}/{b}', { a: '{b}', b: 'y' })).toBe('{b}/y');
  });

  it('영어 단·복수: {n:one|other}', () => {
    expect(t('en', 'count.spots', { n: 1 })).toBe('1 spot');
    expect(t('en', 'count.spots', { n: 0 })).toBe('0 spots');
    expect(t('en', 'count.spots', { n: 12 })).toBe('12 spots');
    expect(t('en', 'unit.spot', { n: 1 })).toBe('spot');
    expect(t('en', 'home.head.now', { n: 1 })).toBe('[[1 spot]] is lit up right now');
    expect(t('en', 'home.head.now', { n: 4 })).toBe('[[4 spots]] are lit up right now');
    // 천 단위 쉼표가 들어간 글자는 1이 아니므로 복수로 읽는다.
    expect(t('en', 'stamps.board.figure', { n: '1,234' })).toBe('1,234 check-ins');
  });
});

describe('화면 언어 정하기', () => {
  beforeEach(() => {
    cookie.value = undefined;
  });

  it('언어는 ko·en·ja 세 가지이고 쿠키 이름은 bamjari_lang이다', () => {
    expect([...LOCALES]).toEqual(['ko', 'en', 'ja']);
    expect(LOCALE_COOKIE).toBe('bamjari_lang');
    expect(isLocale('ja')).toBe(true);
    expect(isLocale('JA')).toBe(false);
  });

  it('쿠키가 없거나 모르는 값이면 한국어', () => {
    for (const v of [undefined, null, '', 'fr', 'en-US', 'KO', 'ko;q=1']) expect(resolveLocale(v)).toBe('ko');
    expect(resolveLocale('en')).toBe('en');
    expect(resolveLocale('ja')).toBe('ja');
  });

  it('getLocale은 쿠키를 읽고, 없거나 모르는 값이면 한국어를 돌려준다', async () => {
    expect(await getLocale()).toBe('ko');
    cookie.value = 'zz';
    expect(await getLocale()).toBe('ko');
    cookie.value = 'en';
    expect(await getLocale()).toBe('en');
    cookie.value = 'ja';
    expect(await getLocale()).toBe('ja');
  });
});

describe('한국어 출력은 그대로다', () => {
  const now = kst('2026-12-01', '19:00');
  const both = <T>(fn: (locale?: Locale) => T) => [fn(), fn('ko')];

  it('날짜·시간 (src/lib/time.ts)', () => {
    expect(both((l) => formatKstDate(kst('2026-12-01', '18:00'), l))).toEqual(['12.1(화)', '12.1(화)']);
    expect(both((l) => formatKstRange(kst('2026-12-01', '18:00'), kst('2026-12-01', '22:00'), l))).toEqual(['12.1(화) 18:00–22:00', '12.1(화) 18:00–22:00']);
    expect(both((l) => formatKstRange(kst('2026-12-01', '22:00'), kst('2026-12-02', '01:00'), l))).toEqual(['12.1(화) 22:00–익일 01:00', '12.1(화) 22:00–익일 01:00']);
    expect(both((l) => formatKstShort(kst('2026-12-01', '19:10'), l))).toEqual(['12.01 19:10', '12.01 19:10']);
    expect(both((l) => relativeDayLabel(now, kst('2026-12-01', '23:30'), l))).toEqual(['오늘', '오늘']);
    expect(both((l) => relativeDayLabel(now, kst('2026-12-02', '00:30'), l))).toEqual(['내일', '내일']);
    expect(both((l) => relativeDayLabel(now, kst('2026-11-30', '20:00'), l))).toEqual(['어제', '어제']);
    expect(both((l) => relativeDayLabel(now, kst('2026-12-03', '19:00'), l))).toEqual(['12.3(목)', '12.3(목)']);
  });

  it('남은 시간 (src/lib/domain/tonight.ts)', () => {
    expect(both((l) => startsInLabel(now, kst('2026-12-01', '19:40'), l))).toEqual(['40분 뒤 시작', '40분 뒤 시작']);
    expect(both((l) => startsInLabel(now, kst('2026-12-01', '21:00'), l))).toEqual(['2시간 뒤 시작', '2시간 뒤 시작']);
    expect(both((l) => startsInLabel(now, kst('2026-12-01', '21:05'), l))).toEqual(['2시간 5분 뒤 시작', '2시간 5분 뒤 시작']);
    expect(both((l) => startsInLabel(now, kst('2026-12-01', '18:00'), l))).toEqual(['진행 중', '진행 중']);
    expect(both((l) => startsInLabel(now, kst('2026-12-04', '19:00'), l))).toEqual(['3일 뒤', '3일 뒤']);
  });

  it('사전의 한국어는 도메인 모듈의 한국어 라벨과 같다', () => {
    for (const c of CONTENT_TYPES) expect(t('ko', `contentType.${c.key}`)).toBe(c.label);
    for (const [k, label] of Object.entries(TONIGHT_BUCKET_LABEL)) expect(t('ko', `bucket.${k}` as MessageKey)).toBe(label);
    for (const [k, label] of Object.entries(VISIT_REASON_LABEL)) expect(t('ko', `visitReason.${k}` as MessageKey)).toBe(label);
    for (const [k, label] of Object.entries(NEXT_ACTION_LABEL)) expect(t('ko', `nextAction.${k}` as MessageKey)).toBe(label);
  });

  it('방문 확인을 받지 않는 이유는 판정 코드로 찾은 한국어 문구와 같다', () => {
    const slot = { status: 'CONFIRMED' as const, startAt: kst('2026-12-01', '19:00'), endAt: kst('2026-12-01', '21:00'), sample: false };
    const cases = [
      checkinWindow({ ...slot, status: 'CANCELLED' }, now),
      checkinWindow({ ...slot, status: 'RECRUITING' }, now),
      checkinWindow(slot, kst('2026-12-01', '18:00')),
      checkinWindow(slot, kst('2026-12-02', '00:00')),
    ];
    expect(cases.map((c) => (c.ok ? null : c.code))).toEqual(['CANCELLED', 'NOT_CONFIRMED', 'TOO_EARLY', 'CLOSED']);
    for (const c of cases) {
      if (c.ok) throw new Error('받지 않는 경우여야 한다');
      expect(t('ko', `checkin.window.${c.code}`)).toBe(c.reason);
      expect(t('en', `checkin.window.${c.code}`)).not.toMatch(HANGUL);
    }
  });

  it('혼잡도·날씨·신고 사유: 한국어에서는 저장된 값 그대로, 다른 언어에서는 표시만 바꾼다', () => {
    const tk = translator('ko');
    const te = translator('en');
    const tj = translator('ja');
    for (const level of ['여유', '보통', '약간 붐빔', '붐빔']) {
      expect(congestLevelText(level, tk)).toBe(level);
      expect(congestText(level, tk)).toBe(`혼잡도 ${level}`);
      expect(congestLevelText(level, te)).not.toMatch(HANGUL);
      expect(congestLevelText(level, tj)).not.toMatch(HANGUL);
    }
    for (const sky of ['맑음', '구름조금', '구름많음', '흐림']) {
      expect(skyText(sky, tk)).toBe(sky);
      expect(skyText(sky, te)).not.toMatch(HANGUL);
    }
    for (const p of ['비', '눈', '소나기', '빗방울', '눈날림', '빗방울눈날림', '진눈깨비', '비 또는 눈']) {
      expect(precipText(p, tk)).toBe(p);
      expect(precipText(p, tj)).not.toMatch(HANGUL);
    }
    for (const r of ABUSE_REASONS) {
      expect(abuseReasonText(r, tk)).toBe(r);
      expect(abuseReasonText(r, te)).not.toMatch(HANGUL);
    }
    // 표에 없는 값은 받은 글자 그대로 보여 준다.
    expect(congestText('매우 붐빔', te)).toBe('Crowd: 매우 붐빔');
    expect(skyText('toString', te)).toBe('toString');
    expect(weatherText({ temp: 3.4, sky: '맑음', precptType: '없음' }, tk)).toBe('3℃ 맑음');
    expect(weatherText({ temp: 3.4, sky: '맑음', precptType: '비' }, tk)).toBe('3℃ 맑음 비');
    expect(weatherText({ temp: null, sky: null }, tk)).toBe('');
    expect(weatherText({ temp: -1.6, sky: '흐림', precptType: '눈' }, te)).toBe('-2°C Overcast Snow');
  });

  it('추천 이유: 판정은 저장된 한국어 값으로 하고 문구만 화면 언어로 쓴다', () => {
    const item = (id: string, level: string): EventItem =>
      ({ id, placeId: id, bucket: 'NOW', recommended: false, recommendReason: null, live: { level, source: 'LIVE', stale: false, precptType: '없음' } }) as unknown as EventItem;
    const koItems = markRecommended([item('a', '여유'), item('b', '보통'), item('c', '붐빔')]);
    expect(koItems.map((e) => e.recommendReason)).toEqual(['지금 한산해!', '붐비지 않아!', null]);
    const enItems = markRecommended([item('a', '여유'), item('b', '보통'), item('c', '붐빔')], 'en');
    expect(enItems.map((e) => e.recommended)).toEqual([true, true, false]);
    expect(enItems.map((e) => e.recommendReason)).toEqual(['Quiet right now!', 'Not crowded!', null]);
  });
});

describe('영어·일본어 날짜와 시간은 서울 시간으로 적는다', () => {
  const now = kst('2026-12-01', '19:00');

  it('영어', () => {
    expect(formatKstDate(kst('2026-12-01', '18:00'), 'en')).toBe('Tue, Dec 1');
    // UTC로는 아직 12월 1일이지만 서울은 12월 2일 새벽이다.
    expect(formatKstDate(kst('2026-12-02', '00:30'), 'en')).toBe('Wed, Dec 2');
    expect(formatKstRange(kst('2026-12-01', '18:00'), kst('2026-12-01', '22:00'), 'en')).toBe('Tue, Dec 1, 18:00–22:00');
    expect(formatKstRange(kst('2026-12-01', '22:00'), kst('2026-12-02', '01:00'), 'en')).toBe('Tue, Dec 1, 22:00 – Wed, Dec 2, 01:00');
    expect(formatKstRange(kst('2026-12-01', '21:00'), kst('2026-12-02', '00:00'), 'en')).toBe('Tue, Dec 1, 21:00 – Wed, Dec 2, 00:00');
    expect(formatKstShort(kst('2026-12-01', '19:10'), 'en')).toBe('Dec 1, 19:10');
    expect(relativeDayLabel(now, kst('2026-12-01', '23:30'), 'en')).toBe('Today');
    expect(relativeDayLabel(now, kst('2026-12-02', '00:30'), 'en')).toBe('Tomorrow');
    expect(relativeDayLabel(now, kst('2026-11-30', '20:00'), 'en')).toBe('Yesterday');
    expect(relativeDayLabel(now, kst('2026-12-03', '19:00'), 'en')).toBe('Thu, 12/3');
    expect(startsInLabel(now, kst('2026-12-01', '19:40'), 'en')).toBe('Starts in 40 min');
    expect(startsInLabel(now, kst('2026-12-01', '21:05'), 'en')).toBe('Starts in 2 hr 5 min');
    expect(startsInLabel(now, kst('2026-12-01', '18:00'), 'en')).toBe('On now');
    expect(startsInLabel(now, kst('2026-12-02', '19:00'), 'en')).toBe('In 1 day');
    expect(startsInLabel(now, kst('2026-12-04', '19:00'), 'en')).toBe('In 3 days');
  });

  it('일본어', () => {
    expect(formatKstDate(kst('2026-12-01', '18:00'), 'ja')).toBe('12月1日(火)');
    expect(formatKstRange(kst('2026-12-01', '18:00'), kst('2026-12-01', '22:00'), 'ja')).toBe('12月1日(火) 18:00～22:00');
    expect(formatKstRange(kst('2026-12-01', '22:00'), kst('2026-12-02', '01:00'), 'ja')).toBe('12月1日(火) 22:00～12月2日(水) 01:00');
    expect(formatKstShort(kst('2026-12-01', '19:10'), 'ja')).toBe('12月1日 19:10');
    expect(relativeDayLabel(now, kst('2026-12-01', '23:30'), 'ja')).toBe('今日');
    expect(relativeDayLabel(now, kst('2026-12-02', '00:30'), 'ja')).toBe('明日');
    expect(relativeDayLabel(now, kst('2026-11-30', '20:00'), 'ja')).toBe('昨日');
    expect(relativeDayLabel(now, kst('2026-12-03', '19:00'), 'ja')).toBe('12/3(木)');
    expect(startsInLabel(now, kst('2026-12-01', '19:40'), 'ja')).toBe('40分後に開始');
    expect(startsInLabel(now, kst('2026-12-04', '19:00'), 'ja')).toBe('3日後');
  });
});

describe('첫 화면 헤드라인', () => {
  it('진행 중 > 곧 시작 > 조용함 순서로 고르고, 형광펜 부분을 나눈다', async () => {
    const { homeHeadline, splitMark } = await import('@/lib/i18n/labels');
    const ko = (k: Parameters<typeof t>[1], p?: Parameters<typeof t>[2]) => t('ko', k, p);
    expect(splitMark(homeHeadline({ NOW: 4, SOON: 2 }, '18:00', ko))).toEqual(['지금 ', '4곳', '에 불이 켜졌어요']);
    expect(splitMark(homeHeadline({ NOW: 0, SOON: 3 }, '18:00', ko))).toEqual(['오늘 밤 ', '3곳', '이 18:00부터 열려요']);
    expect(splitMark(homeHeadline({ NOW: 0, SOON: 0 }, null, ko))).toEqual(['오늘 밤은 아직 조용해요', '', '']);
  });
});
