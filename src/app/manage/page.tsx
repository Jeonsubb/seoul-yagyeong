import type { Metadata } from 'next';
import Link from 'next/link';
import { AccountBar } from '@/components/AccountBar';
import { Onboarding } from '@/components/Onboarding';
import { PaminiEmpty } from '@/components/pamini/PaminiSays';
import { Notice, PageHeader, SampleBadge, SlotStatusBadge } from '@/components/ui';
import { requireManager } from '@/lib/auth/manage';
import { prisma } from '@/lib/db';
import { syncSlotStatuses } from '@/lib/services/slots';
import { formatKstRange } from '@/lib/time';

export const metadata: Metadata = { title: '거점 관리' };

export default async function ManageHome() {
  const { user, kind } = await requireManager('/manage');
  await syncSlotStatuses().catch(() => undefined);
  const isAdmin = user.role === 'ADMIN';
  const places = await prisma.place.findMany({
    where: isAdmin ? {} : { ownerId: user.id, kind },
    include: { _count: { select: { slots: true } }, slots: { select: { status: true } } },
    orderBy: { createdAt: 'asc' },
  });
  // 지금 할 일: 심사할 슬롯을 먼저(가까운 일정순), 그다음 리뷰·정산이 남은 슬롯(최근 종료순)
  const todoInclude = {
    place: { select: { name: true } },
    _count: { select: { applications: { where: { status: 'SUBMITTED' as const } } } },
    reviews: { where: { direction: 'PLACE_TO_OPERATOR' as const } },
  };
  const placeWhere = isAdmin ? {} : { ownerId: user.id, kind };
  const [reviewing, completed] = await Promise.all([
    prisma.slot.findMany({ where: { place: placeWhere, status: 'REVIEWING' }, include: todoInclude, orderBy: { startAt: 'asc' }, take: 12 }),
    prisma.slot.findMany({ where: { place: placeWhere, status: 'COMPLETED' }, include: todoInclude, orderBy: { startAt: 'desc' }, take: 8 }),
  ]);
  const todo = [...reviewing, ...completed].slice(0, 12);
  const label = kind === 'PRIVATE_SPACE' ? '공간' : '거점';

  return (
    <>
      <AccountBar user={user} />
      {user.status === 'PENDING' ? (
        <Notice tone="warn" className="mb-4">
          <p className="font-semibold">계정 승인을 기다리는 중이에요.</p>
          <p className="mt-1">플랫폼 관리자가 소속을 확인한 뒤 승인하면 {label}을 등록할 수 있어요. 승인되면 알림으로 알려 드려요.</p>
        </Notice>
      ) : (
        <Onboarding role="manager" />
      )}
      <PageHeader
        title={`${label} 관리`}
        action={
          user.status === 'ACTIVE' ? (
            <Link href="/manage/places/new" className="btn btn-primary btn-sm">
              {label} 등록
            </Link>
          ) : null
        }
      />

      {todo.length ? (
        <section aria-labelledby="todo-title" className="mb-6">
          <h2 id="todo-title" className="section-title mb-2">
            지금 할 일
          </h2>
          <ul className="grid gap-2">
            {todo.map((s) => (
              <li key={s.id}>
                <Link href={`/manage/slots/${s.id}`} className="card flex items-center justify-between gap-3 !py-3">
                  <span className="min-w-0">
                    <span className="flex flex-wrap items-center gap-2">
                      <SlotStatusBadge status={s.status} />
                      {s.isSample ? <SampleBadge /> : null}
                    </span>
                    <span className="mt-1 block truncate text-base font-semibold text-ink-900">
                      {s.place.name} · {s.title}
                    </span>
                    <span className="block text-xs text-ink-600">{formatKstRange(s.startAt, s.endAt)}</span>
                  </span>
                  <span className="shrink-0 text-right text-sm font-semibold text-accent">
                    {s.status === 'REVIEWING' ? `지원자 ${s._count.applications}명 심사` : s.reviews.length ? '정산하기' : '리뷰·정산'}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section aria-labelledby="places-title">
        <h2 id="places-title" className="section-title mb-2">
          내 {label}
        </h2>
        {places.length === 0 ? (
          <PaminiEmpty title={`아직 등록한 ${label}이 없어요`}>
            {user.status === 'ACTIVE' ? (
              <p>
                <Link href="/manage/places/new" className="link">
                  첫 {label}을 등록
                </Link>
                해 보세요.
              </p>
            ) : (
              <p>승인이 끝나면 등록할 수 있어요.</p>
            )}
          </PaminiEmpty>
        ) : (
          <ul className="grid gap-3">
            {places.map((p) => {
              const c = (st: string) => p.slots.filter((s) => s.status === st).length;
              return (
                <li key={p.id}>
                  <Link href={`/manage/places/${p.id}`} className="card block">
                    <p className="flex flex-wrap items-center gap-2 text-[17px] font-bold text-ink-900">
                      {p.name}
                      {p.isSample ? <SampleBadge /> : null}
                      {p.status === 'HIDDEN' ? <span className="chip !text-danger">숨김 처리됨</span> : null}
                    </p>
                    <p className="mt-0.5 text-sm text-ink-600">{p.district}</p>
                    <p className="mt-2 text-sm text-ink-800">
                      모집중 {c('RECRUITING')} · 심사중 {c('REVIEWING')} · 확정 {c('CONFIRMED')} · 완료 {c('COMPLETED') + c('SETTLED')}
                    </p>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </>
  );
}
