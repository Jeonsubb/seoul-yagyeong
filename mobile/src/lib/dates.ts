// 날짜 표시는 웹과 같은 src/lib/time.ts(@shared/time)를 쓴다. 이 파일은 그중 앱에서 그대로 쓸 수 없는 함수 하나만 대신한다.
//
// relativeDayLabel(now, d, 'en' | 'ja')은 가까운 날("Today", "明日")을 Intl.RelativeTimeFormat으로 만드는데,
// React Native의 JS 엔진(Hermes)에는 Intl.RelativeTimeFormat이 없어서 오류가 난다(Intl.DateTimeFormat은 있다).
// 한국어는 Intl을 쓰지 않아 문제가 없다. 그래서 영어·일본어의 어제·오늘·내일만 여기서 직접 적고, 나머지는 원래 함수에 맡긴다.
// 화면에서는 @shared/time의 relativeDayLabel 대신 이 relativeDay를 쓴다. 웹 쪽 함수가 고쳐지면 이 파일은 지운다.
import type { Locale } from '@shared/i18n/config';
import { kstDayDiff, relativeDayLabel } from '@shared/time';

const NEAR: Record<Exclude<Locale, 'ko'>, Record<-1 | 0 | 1, string>> = {
  en: { [-1]: 'Yesterday', 0: 'Today', 1: 'Tomorrow' },
  ja: { [-1]: '昨日', 0: '今日', 1: '明日' },
};

/** "오늘" / "내일" / "12.3(목)" · en "Today" / "Tomorrow" / "Thu, 12/3" · ja "今日" / "明日" / "12/3(木)" */
export function relativeDay(now: Date, d: Date, locale: Locale = 'ko'): string {
  if (locale !== 'ko') {
    const diff = kstDayDiff(now, d);
    if (diff === -1 || diff === 0 || diff === 1) return NEAR[locale][diff];
  }
  return relativeDayLabel(now, d, locale);
}

/** 남은 시간: "2시간 18분" / "45분" / "3시간". 1분보다 짧으면 1분으로 적는다 */
export function durationText(ms: number, t: (key: 'm.dur.hm' | 'm.dur.h' | 'm.dur.m', params?: Record<string, string | number>) => string): string {
  const min = Math.max(1, Math.round(ms / 60000));
  const h = Math.floor(min / 60);
  const m = min % 60;
  if (h === 0) return t('m.dur.m', { m });
  return m ? t('m.dur.hm', { h, m }) : t('m.dur.h', { h });
}
