'use client';

// 클라이언트 컴포넌트에 화면 언어와 그 언어의 문구를 전한다. 루트 레이아웃에서 한 번 감싼다.
//   const t = useT();        t('fav.save')  /  t('count.spots', { n: 3 })
//   const locale = useLocale();
import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { DEFAULT_LOCALE, interpolate, type Locale, type Translate } from './config';
import type { Messages } from './ko';

const LocaleCtx = createContext<{ locale: Locale; messages: Partial<Messages> }>({ locale: DEFAULT_LOCALE, messages: {} });

export function LocaleProvider({ locale, messages, children }: { locale: Locale; messages: Messages; children: ReactNode }) {
  const value = useMemo(() => ({ locale, messages }), [locale, messages]);
  return <LocaleCtx.Provider value={value}>{children}</LocaleCtx.Provider>;
}

export function useLocale(): Locale {
  return useContext(LocaleCtx).locale;
}

/** 지금 언어의 번역 함수. 문구가 바뀌지 않으면 같은 함수를 돌려주므로 effect·memo의 의존값으로 써도 된다. */
export function useT(): Translate {
  const { messages } = useContext(LocaleCtx);
  return useMemo<Translate>(() => (key, params) => interpolate(messages[key] ?? key, params), [messages]);
}
