// 화면 언어(한국어·영어·일본어). 서버 컴포넌트와 서버 액션은 여기서 불러 쓴다.
//   const locale = await getLocale();
//   t(locale, 'nav.tonight')
// 쿠키를 읽는 getLocale() 때문에 이 파일은 서버 전용이다. 클라이언트 컴포넌트는 ./LocaleProvider의
// useT()·useLocale()을, 클라이언트에서도 불러오는 공용 모듈은 ./config(사전 없음)를 쓴다.

import { cookies } from 'next/headers';
import { LOCALE_COOKIE, resolveLocale, type Locale } from './config';

export * from './config';
export * from './translate';
export type { MessageKey, Messages } from './ko';

/** 요청의 화면 언어. bamjari_lang 쿠키가 없거나 모르는 값이면 한국어다(Accept-Language는 보지 않는다). */
export async function getLocale(): Promise<Locale> {
  const store = await cookies();
  return resolveLocale(store.get(LOCALE_COOKIE)?.value);
}
