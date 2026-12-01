import Link from 'next/link';
import { getCurrentUser } from '@/lib/auth/session';
import { ROLE_LABEL } from '@/lib/domain/permissions';
import { unreadNotificationCount } from '@/lib/services/queries';
import { Pamini } from './pamini/Pamini';
import { IconBell } from './ui/icons';

export async function SiteHeader() {
  const user = await getCurrentUser();
  const unread = user ? await unreadNotificationCount(user.id) : 0;
  return (
    <header className="site-header glass-chrome sticky top-0 z-[1100] !border-x-0 !border-t-0 pt-[env(safe-area-inset-top)]">
      <div className="mx-auto flex h-14 max-w-[520px] items-center justify-between gap-3 px-4">
        <Link href="/" className="flex min-h-11 items-center gap-1.5 rounded-md" aria-label="밤자리 홈">
          <Pamini size={32} glow={2} />
          <span className="text-xl font-extrabold tracking-tight text-ink-900">밤자리</span>
        </Link>
        <div className="flex items-center gap-1">
          {user ? (
            <>
              <span className="mr-1 hidden text-xs text-ink-600 sm:inline">
                {user.name} · {ROLE_LABEL[user.role]}
              </span>
              <Link href="/notifications" className="btn btn-ghost btn-sm relative !w-11 !px-0">
                <IconBell />
                <span className="sr-only">알림</span>
                {unread > 0 ? (
                  <>
                    <span className="absolute right-0.5 top-0.5 min-w-[18px] rounded-full bg-danger px-1 text-center text-[10px] font-bold leading-[18px] text-white">
                      {unread > 9 ? '9+' : unread}
                    </span>
                    <span className="sr-only">개 안 읽음</span>
                  </>
                ) : null}
              </Link>
            </>
          ) : (
            <Link href="/login" className="btn btn-secondary btn-sm">
              로그인
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}

/** 모든 페이지 하단 고지: 서울시 공식 서비스가 아님을 밝힌다. 서울시 로고·브랜드는 쓰지 않는다. */
export function SiteFooter() {
  return (
    <footer className="site-footer app-shell mx-auto max-w-[520px] px-4 pb-32 pt-12 text-xs text-ink-500">
      <p className="print-muted border-t border-tint/10 pt-4">
        <strong className="font-semibold text-ink-700">서울시 공식 서비스가 아니며</strong>, 서울 열린데이터광장 공공데이터를 활용한 시범 서비스입니다.
      </p>
      <p className="footer-links mt-1.5">
        <Link href="/about" className="link">
          서비스 안내·데이터 출처
        </Link>
      </p>
    </footer>
  );
}
