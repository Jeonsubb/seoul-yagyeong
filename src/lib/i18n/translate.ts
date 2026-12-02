// 사전을 읽어 문구를 만든다. 세 언어의 사전을 모두 불러오므로 서버 쪽(페이지, 서비스, 액션)에서만 쓴다.
// 클라이언트 컴포넌트는 이 파일 대신 LocaleProvider의 useT()를 쓴다(그 언어의 문구만 내려받는다).

import { interpolate, type Locale, type TParams, type Translate } from './config';
import { en } from './en';
import { ja } from './ja';
import { ko, type MessageKey, type Messages } from './ko';

const MESSAGES: Record<Locale, Messages> = { ko, en, ja };

/** 한 언어의 사전 전체. 루트 레이아웃이 LocaleProvider에 넘긴다. */
export function getMessages(locale: Locale): Messages {
  return MESSAGES[locale];
}

/** 문구 하나. 예: t(locale, 'count.spots', { n: 3 }) */
export function t(locale: Locale, key: MessageKey, params?: TParams): string {
  return interpolate(MESSAGES[locale][key] ?? ko[key] ?? key, params);
}

/** 언어를 고정한 번역 함수. 표시용 공통 컴포넌트(SampleBadge 등)의 t prop으로 넘길 때 쓴다. */
export function translator(locale: Locale): Translate {
  return (key, params) => t(locale, key, params);
}
