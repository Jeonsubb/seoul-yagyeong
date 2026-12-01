import { logoutAction } from '@/app/actions/auth';
import type { SessionUser } from '@/lib/auth/session';
import { ROLE_LABEL } from '@/lib/domain/permissions';
import { SampleBadge } from './ui';

/** 역할 화면 상단의 프로필 줄과 로그아웃 */
export function AccountBar({ user }: { user: SessionUser }) {
  return (
    <div className="no-print mb-6 flex items-center gap-3 border-b border-tint/10 pb-4">
      <span aria-hidden className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-lamp-300 text-lg font-bold text-ink-900">
        {user.name.slice(0, 1)}
      </span>
      <p className="min-w-0 flex-1 leading-tight">
        <span className="flex flex-wrap items-center gap-1.5">
          <strong className="text-base text-ink-900">{user.name}</strong>
          {user.isSample ? <SampleBadge label="예시 계정" /> : null}
        </span>
        <span className="mt-0.5 block truncate text-[13px] text-ink-600">
          {ROLE_LABEL[user.role]}
          {user.organization ? ` · ${user.organization}` : ''}
        </span>
      </p>
      <form action={logoutAction} className="shrink-0">
        <button type="submit" className="btn btn-secondary btn-sm">
          로그아웃
        </button>
      </form>
    </div>
  );
}
