'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { IconChart, IconHeart, IconMoon, IconSearch, IconUser } from './ui/icons';

const ITEMS = [
  { href: '/', label: '오늘 밤', Icon: IconMoon, match: (p: string) => p === '/' || p.startsWith('/events') },
  { href: '/slots', label: '자리 찾기', Icon: IconSearch, match: (p: string) => p.startsWith('/slots') || p.startsWith('/places') },
  { href: '/score', label: '입지 점수', Icon: IconChart, match: (p: string) => p.startsWith('/score') },
  { href: '/favorites', label: '찜', Icon: IconHeart, match: (p: string) => p.startsWith('/favorites') },
  {
    href: '/me',
    label: '내 활동',
    Icon: IconUser,
    match: (p: string) => ['/me', '/operator', '/manage', '/admin', '/provider', '/login', '/signup', '/notifications'].some((x) => p.startsWith(x)),
  },
];

/** 하단 탭 바: 화면 위에 떠 있는 반투명 바. 선택된 탭은 아이콘 뒤에 노란 알약이 깔린다. */
export function BottomNav() {
  const pathname = usePathname();
  return (
    <nav aria-label="주요 메뉴" className="bottom-nav pointer-events-none fixed inset-x-0 bottom-0 z-[1100] px-3 pb-[max(env(safe-area-inset-bottom),0.75rem)]">
      <ul className="glass-chrome pointer-events-auto mx-auto flex max-w-[496px] rounded-2xl p-1 shadow-float">
        {ITEMS.map(({ href, label, Icon, match }) => {
          const active = match(pathname);
          return (
            <li key={href} className="flex-1">
              <Link
                href={href}
                aria-current={active ? 'page' : undefined}
                className={`flex min-h-[54px] flex-col items-center justify-center gap-0.5 rounded-xl text-[11px] transition-colors ${active ? 'font-bold text-ink-900' : 'font-medium text-ink-500 hover:text-ink-900'}`}
              >
                <span className={`grid h-7 w-12 place-items-center rounded-full transition-colors ${active ? 'bg-lamp-400' : ''}`}>
                  <Icon width={20} height={20} strokeWidth={active ? 2.2 : 1.8} />
                </span>
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
