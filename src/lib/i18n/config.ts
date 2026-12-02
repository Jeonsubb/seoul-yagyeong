// 화면 언어 설정과 문구 치환. 사전(ko/en/ja)을 불러오지 않으므로 클라이언트 컴포넌트에서도 가볍게 쓸 수 있다.
// 사전이 필요한 t()는 ./translate, 쿠키를 읽는 getLocale()은 ./index(서버 전용)에 있다.

import type { MessageKey } from './ko';

export const LOCALES = ['ko', 'en', 'ja'] as const;
export type Locale = (typeof LOCALES)[number];

export const DEFAULT_LOCALE: Locale = 'ko';
/** 화면 언어를 담는 쿠키. 없거나 모르는 값이면 한국어로 본다. */
export const LOCALE_COOKIE = 'bamjari_lang';
export const LOCALE_COOKIE_MAX_AGE = 60 * 60 * 24 * 365;

/** 언어 이름은 그 언어로 적는다. */
export const LOCALE_NAME: Record<Locale, string> = { ko: '한국어', en: 'English', ja: '日本語' };

export function isLocale(v: unknown): v is Locale {
  return typeof v === 'string' && (LOCALES as readonly string[]).includes(v);
}

export function resolveLocale(v: string | null | undefined): Locale {
  return isLocale(v) ? v : DEFAULT_LOCALE;
}

export type TParams = Record<string, string | number>;

/** 한 언어로 고정된 번역 함수. 서버에서는 translator(locale), 클라이언트에서는 useT()로 얻는다. */
export type Translate = (key: MessageKey, params?: TParams) => string;

/**
 * 문구 안의 자리표시를 값으로 바꾼다.
 *  - {name}          → params.name
 *  - {n:spot|spots}  → params.n이 1이면 앞, 아니면 뒤 (영어 단·복수용. 한국어·일본어 문구에서는 쓰지 않는다)
 * params에 없는 이름은 그대로 둔다.
 */
export function interpolate(template: string, params?: TParams): string {
  if (!params) return template;
  return template.replace(/\{(\w+)(?::([^|{}]*)\|([^{}]*))?\}/g, (whole, name: string, one?: string, other?: string) => {
    const v = params[name];
    if (v === undefined) return whole;
    if (one === undefined) return String(v);
    return Number(v) === 1 ? one : (other ?? '');
  });
}
