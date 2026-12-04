// 화면 언어. 기기에 저장한다. 저장된 값이 없으면 기기 언어가 아니라 한국어다(웹과 같은 규칙).
import { DEFAULT_LOCALE, resolveLocale, type Locale } from '@shared/i18n/config';
import { createDeviceStore } from './createStore';

export const languageStore = createDeviceStore<Locale>('bamjari:lang', DEFAULT_LOCALE, (raw) =>
  resolveLocale(typeof raw === 'string' ? raw : null),
);

export function setLanguage(locale: Locale) {
  languageStore.set(locale);
}
