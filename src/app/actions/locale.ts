'use server';

// 화면 언어 바꾸기. 하단 고지의 언어 버튼(SiteFooter)이 부른다. 주소는 바뀌지 않고 쿠키만 바뀐다.
import { refresh } from 'next/cache';
import { cookies } from 'next/headers';
import { isLocale, LOCALE_COOKIE, LOCALE_COOKIE_MAX_AGE } from '@/lib/i18n/config';

export async function setLocaleAction(fd: FormData): Promise<void> {
  const lang = fd.get('lang');
  if (!isLocale(lang)) return;
  const store = await cookies();
  store.set(LOCALE_COOKIE, lang, { path: '/', maxAge: LOCALE_COOKIE_MAX_AGE, sameSite: 'lax' });
  // 쿠키를 바꾸면 지금 화면과 레이아웃을 서버에서 다시 그려 준다. 다른 화면의 캐시도 비우도록 새로 고친다.
  refresh();
}
