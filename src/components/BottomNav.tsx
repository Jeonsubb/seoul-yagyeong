'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useT } from '@/lib/i18n/LocaleProvider';
import type { MessageKey } from '@/lib/i18n/ko';
import { GlassBar } from './glass/GlassBar';
import { IconChart, IconHeart, IconMoon, IconSearch, IconUser } from './ui/icons';

const ITEMS: { href: string; label: MessageKey; Icon: typeof IconMoon; match: (p: string) => boolean }[] = [
  { href: '/', label: 'nav.tonight', Icon: IconMoon, match: (p: string) => p === '/' || p.startsWith('/events') || p.startsWith('/stamps') || p.startsWith('/c/') },
  { href: '/slots', label: 'nav.slots', Icon: IconSearch, match: (p: string) => p.startsWith('/slots') || p.startsWith('/places') },
  { href: '/score', label: 'nav.score', Icon: IconChart, match: (p: string) => p.startsWith('/score') },
  { href: '/favorites', label: 'nav.favorites', Icon: IconHeart, match: (p: string) => p.startsWith('/favorites') },
  {
    href: '/me',
    label: 'nav.me',
    Icon: IconUser,
    match: (p: string) => ['/me', '/operator', '/manage', '/admin', '/provider', '/login', '/signup', '/notifications'].some((x) => p.startsWith(x)),
  },
];

/** 하단 탭 바: 화면 위에 떠 있는 반투명 바. 선택된 탭은 아이콘 뒤에 노란 알약이 깔린다. */
/**
 * 작업 화면(입력하고 제출하는 화면). 여기서는 탭 바를 숨기고, 그 자리에 화면의 주요 버튼이 붙는다.
 * 돌아가는 길은 화면 위의 뒤로 가기와 상단 바의 홈이다.
 */
const TASK_ROUTES = [/^\/c\//, /^\/slots\/[^/]+$/, /^\/manage\/places\/new$/, /^\/manage\/places\/[^/]+\/(edit|slots\/new)$/, /^\/operator\/profile/, /^\/login/, /^\/signup/];

export function BottomNav() {
  const pathname = usePathname();
  const t = useT();
  if (TASK_ROUTES.some((r) => r.test(pathname))) return null;
  return (
    <nav aria-label={t('nav.aria')} className="bottom-nav">
      <GlassBar edge="bottom" height={64} radius={32}>
      <ul className="flex h-full items-center px-1.5">
        {ITEMS.map(({ href, label, Icon, match }) => {
          const active = match(pathname);
          return (
            <li key={href} className="flex-1">
              <Link
                href={href}
                aria-current={active ? 'page' : undefined}
                className={`flex min-h-[54px] flex-col items-center justify-center gap-0.5 rounded-full text-[11px] transition-colors ${active ? 'font-semibold text-ink-900' : 'font-medium text-ink-700 hover:text-ink-900'}`}
              >
                <span className={`grid h-7 w-12 place-items-center rounded-full transition-colors ${active ? 'bg-lamp-400' : ''}`}>
                  <Icon width={20} height={20} strokeWidth={active ? 2.2 : 1.8} />
                </span>
                {t(label)}
              </Link>
            </li>
          );
        })}
      </ul>
      </GlassBar>
    </nav>
  );
}
