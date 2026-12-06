import Link from 'next/link';
import { Fragment } from 'react';
import { setLocaleAction } from '@/app/actions/locale';
import { getCurrentUser } from '@/lib/auth/session';
import { ROLE_LABEL } from '@/lib/domain/permissions';
import { getLocale, LOCALE_NAME, LOCALES, t } from '@/lib/i18n';
import { unreadNotificationCount } from '@/lib/services/queries';
import { Skyline } from './seoul/Skyline';
import { IconBell } from './ui/icons';

export async function SiteHeader() {
  const [user, locale] = await Promise.all([getCurrentUser(), getLocale()]);
  const unread = user ? await unreadNotificationCount(user.id) : 0;
  return (
    // 상단 바는 배경 없이 흰 바탕 위에 바로 놓는다(본문 좌우 여백에 글자를 맞춘다). 떠 있는 알약으로 두면
    // 본문 위에 층이 하나 더 있는 것처럼 보여서 뺐다. 본문이 그 아래로 지나가면 body::before의 흰 띠가 가려 준다.
    <header className="site-header fixed inset-x-0 top-0 z-[1100] pt-[max(env(safe-area-inset-top),8px)]">
      <div className="mx-auto flex h-[52px] max-w-[520px] items-center justify-between gap-3 pl-4 pr-2">
        <Link href="/" className="flex min-h-11 items-center rounded-lg" aria-label={t(locale, 'chrome.homeAria')}>
          <span className="text-[22px] font-extrabold tracking-[-0.03em] text-ink-900">{t(locale, 'brand')}</span>
        </Link>
        <div className="flex items-center gap-1">
          {user ? (
            <>
              <span className="mr-1 hidden text-xs text-ink-600 sm:inline">
                {user.name} · {ROLE_LABEL[user.role]}
              </span>
              <Link href="/notifications" className="btn btn-ghost btn-sm relative !w-11 !px-0">
                <IconBell />
                <span className="sr-only">{t(locale, 'chrome.notifications')}</span>
                {unread > 0 ? (
                  <>
                    <span className="absolute right-0 top-1 min-w-[18px] rounded-full bg-danger px-1 text-center text-[10px] font-bold leading-[18px] text-white">
                      {unread > 9 ? '9+' : unread}
                    </span>
                    <span className="sr-only">{t(locale, 'chrome.unreadSuffix')}</span>
                  </>
                ) : null}
              </Link>
            </>
          ) : (
            <Link href="/login" className="btn btn-secondary btn-sm">
              {t(locale, 'chrome.login')}
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}

/**
 * 모든 페이지 하단 고지: 서울시 공식 서비스가 아님을 밝힌다(어느 언어에서나). 서울시 로고·브랜드는 쓰지 않는다.
 * 그 아래에 화면 언어를 고르는 버튼을 둔다. 주소는 그대로 두고 쿠키만 바꾼다(setLocaleAction).
 */
export async function SiteFooter() {
  const locale = await getLocale();
  return (
    <footer className="site-footer app-shell mx-auto max-w-[520px] px-6 pb-32 pt-8 text-center text-xs leading-relaxed text-ink-500">
      {/* 서울 풍경 실루엣(장식). 화면마다 같은 자리에 옅게 깔아 본문의 끝을 알린다 */}
      <Skyline variant="footer" className="no-print mx-auto mb-3 h-12 w-full max-w-[360px] text-ink-300" />
      <p className="print-muted">
        <strong className="font-semibold text-ink-700">{t(locale, 'footer.disclaimer.strong')}</strong>
        {t(locale, 'footer.disclaimer.rest')}
      </p>
      <p className="footer-links mt-1.5">
        <Link href="/guide" className="link">
          {t(locale, 'footer.guide')}
        </Link>
        <span aria-hidden> · </span>
        <Link href="/about" className="link">
          {t(locale, 'footer.about')}
        </Link>
      </p>
      <form action={setLocaleAction} className="footer-links mt-1">
        <div role="group" aria-label={t(locale, 'footer.language')} className="flex flex-wrap items-center justify-center">
          {LOCALES.map((l, i) => (
            <Fragment key={l}>
              {i > 0 ? <span aria-hidden>·</span> : null}
              {/* 언어 이름은 그 언어로 적고 lang을 붙여 화면 낭독기가 제 발음으로 읽게 한다. */}
              <button
                type="submit"
                name="lang"
                value={l}
                lang={l}
                aria-current={l === locale ? 'true' : undefined}
                className={`min-h-11 cursor-pointer px-2.5 ${l === locale ? 'font-semibold text-ink-700' : 'link'}`}
              >
                {LOCALE_NAME[l]}
              </button>
            </Fragment>
          ))}
        </div>
      </form>
    </footer>
  );
}
