import type { Metadata } from 'next';
import Link from 'next/link';
import { markAllReadAction } from '@/app/actions/misc';
import { ActionForm, SubmitButton } from '@/components/forms/ActionForm';
import { PaminiEmpty } from '@/components/pamini/PaminiSays';
import { PageHeader } from '@/components/ui';
import { requireUser } from '@/lib/auth/guard';
import { prisma } from '@/lib/db';
import { formatKstDateTime } from '@/lib/time';

export const metadata: Metadata = { title: '알림' };

export default async function NotificationsPage() {
  const user = await requireUser('/notifications');
  const items = await prisma.notification.findMany({ where: { userId: user.id }, orderBy: { createdAt: 'desc' }, take: 50 });
  const unread = items.filter((i) => !i.readAt).length;
  return (
    <>
      <PageHeader
        title="알림"
        desc={unread ? `안 읽은 알림 ${unread}개` : '모두 읽었어요.'}
        action={
          unread ? (
            <ActionForm action={markAllReadAction} showSuccess={false}>
              <SubmitButton className="btn btn-secondary btn-sm">모두 읽음</SubmitButton>
            </ActionForm>
          ) : null
        }
      />
      {items.length === 0 ? (
        <PaminiEmpty title="아직 알림이 없어요">
          <p>지원·확정·리뷰 소식이 생기면 여기로 알려 드려요.</p>
        </PaminiEmpty>
      ) : (
        <ul className="grid gap-2">
          {items.map((n) => (
            <li key={n.id} className={`card !py-3 ${n.readAt ? 'opacity-70' : 'border-lamp-500'}`}>
              <p className="flex items-start justify-between gap-3">
                <span className="text-base font-semibold text-ink-900">
                  {!n.readAt ? <span className="mr-1.5 inline-block h-2 w-2 rounded-full bg-lamp-400 align-middle" aria-label="안 읽음" role="img" /> : null}
                  {n.title}
                </span>
                <time className="shrink-0 text-xs text-ink-500" dateTime={n.createdAt.toISOString()}>
                  {formatKstDateTime(n.createdAt)}
                </time>
              </p>
              <p className="mt-1 text-sm leading-relaxed text-ink-800">{n.body}</p>
              {n.href ? (
                <Link href={n.href} className="link mt-1.5 inline-block text-sm">
                  바로 가기
                </Link>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
