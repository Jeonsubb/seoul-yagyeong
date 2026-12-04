// 화면 언어와 문구. 사전은 웹과 같은 파일(src/lib/i18n/{ko,en,ja}.ts)을 그 자리에서 불러온다. 앱에만 있는 문구는 ./messages.ts에 있다.
//   const t = useT();          t('nav.tonight')  /  t('count.spots', { n: 3 })  /  t('m.login.title')
//   const locale = useLocale();   formatWeekday(now, locale)
// 언어는 기기에 저장하고(stores/language.ts), 저장된 값이 없으면 한국어다. 기기 언어는 보지 않는다(웹과 같은 규칙).
// 주의: 웹의 src/lib/i18n/index.ts는 next/headers를 불러오므로 앱에서 불러오지 않는다.
import { useMemo } from 'react';
import { interpolate, type Locale, type TParams } from '@shared/i18n/config';
import { en } from '@shared/i18n/en';
import { ja } from '@shared/i18n/ja';
import { ko, type MessageKey } from '@shared/i18n/ko';
import { languageStore } from '@/stores/language';
import { mobileEn, mobileJa, mobileKo, type MobileMessageKey } from './messages';

export { LOCALES, LOCALE_NAME, DEFAULT_LOCALE, type Locale, type TParams } from '@shared/i18n/config';
export type { MessageKey } from '@shared/i18n/ko';
export type { MobileMessageKey } from './messages';

/** 웹과 함께 쓰는 키와 앱 전용 키('m.'으로 시작) */
export type AppMessageKey = MessageKey | MobileMessageKey;
/** 한 언어로 고정된 번역 함수. 웹의 Translate를 받는 공용 함수(src/lib/i18n/labels.ts 등)에 그대로 넘길 수 있다 */
export type AppTranslate = (key: AppMessageKey, params?: TParams) => string;

const DICT: Record<Locale, Record<string, string>> = {
  ko: { ...ko, ...mobileKo },
  en: { ...en, ...mobileEn },
  ja: { ...ja, ...mobileJa },
};

/** 문구 하나. 그 언어에 없으면 한국어, 그것도 없으면 키를 그대로 돌려준다. */
export function translate(locale: Locale, key: AppMessageKey, params?: TParams): string {
  return interpolate(DICT[locale][key] ?? DICT.ko[key] ?? key, params);
}

/** 지금 화면 언어 */
export function useLocale(): Locale {
  return languageStore.useValue();
}

/** 지금 언어의 번역 함수. 언어가 바뀌지 않으면 같은 함수를 돌려준다. */
export function useT(): AppTranslate {
  const locale = useLocale();
  return useMemo<AppTranslate>(() => (key, params) => translate(locale, key, params), [locale]);
}

/** 컴포넌트 밖(API 오류 문구 등)에서 지금 언어로 문구를 만든다. */
export function tNow(key: AppMessageKey, params?: TParams): string {
  return translate(languageStore.get(), key, params);
}
