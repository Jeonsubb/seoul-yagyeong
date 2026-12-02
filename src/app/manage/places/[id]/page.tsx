import type { Metadata } from 'next';
import Link from 'next/link';
import { PaminiEmpty } from '@/components/pamini/PaminiSays';
import { SlotCard } from '@/components/SlotCard';
import { Notice, PageHeader, SampleBadge } from '@/components/ui';
import { requireOwnedPlace } from '@/lib/auth/manage';
import { prisma } from '@/lib/db';
import { SLOT_STATUS_LABEL, type SlotStatusKey } from '@/lib/domain/slot-status';
import { syncSlotStatuses } from '@/lib/services/slots';

export const metadata: Metadata = { title: '자리 상세' };

const ORDER: SlotStatusKey[] = ['REVIEWING', 'RECRUITING', 'CONFIRMED', 'COMPLETED', 'SETTLED', 'CANCELLED'];

/** 먼저 보여 주는 슬롯 수: 진행 중인 상태는 3개, 끝난 상태는 2개, 취소는 접어 둔다 */
const shown = (st: string) => (st === 'CANCELLED' ? 0 : st === 'COMPLETED' || st === 'SETTLED' ? 2 : 3);

export default async function ManagePlacePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { place } = await requireOwnedPlace(id, `/manage/places/${id}`);
  await syncSlotStatuses().catch(() => undefined);
  const slots = await prisma.slot.findMany({ where: { placeId: id }, include: { _count: { select: { applications: true } } }, orderBy: { startAt: 'desc' }, take: 150 });
  const groups = ORDER.map((st) => ({ st, list: slots.filter((s) => s.status === st) })).filter((g) => g.list.length);
  // 다가오는 일정이 먼저 보이도록, 끝나지 않은 상태는 시작 시각 오름차순으로 뒤집는다.
  for (const g of groups) if (g.st === 'RECRUITING' || g.st === 'REVIEWING' || g.st === 'CONFIRMED') g.list.reverse();

  return (
    <>
      <PageHeader
        title={place.name}
        desc={`${place.district} · ${place.address}`}
        back={{ href: '/manage', label: '관리 홈' }}
        action={
          <div className="flex flex-wrap justify-end gap-2">
            <Link href={`/manage/places/${id}/slots/new`} className="btn btn-primary btn-sm">
              슬롯 올리기
            </Link>
            <Link href={`/manage/places/${id}/report`} className="btn btn-secondary btn-sm">
              효과 리포트
            </Link>
            <Link href={`/manage/places/${id}/edit`} className="btn btn-secondary btn-sm">
              정보·사진 수정
            </Link>
          </div>
        }
      />
      <div className="mb-4 flex flex-wrap items-center gap-2 text-sm">
        {place.isSample ? <SampleBadge /> : null}
        <Link href={`/places/${id}`} className="link">
          공개 화면 보기
        </Link>
        <span className="text-ink-500">
          공공데이터 · 상권 {place.trdarCd ?? '없음'} · 실시간 {place.hotspotCd ?? '없음'}
        </span>
      </div>
      {place.status === 'HIDDEN' ? (
        <Notice tone="warn" className="mb-4">
          신고 처리로 숨김 상태예요. 시민·운영자 화면에 나오지 않아요.
        </Notice>
      ) : null}

      {groups.length === 0 ? (
        <PaminiEmpty title="아직 올린 슬롯이 없어요">
          <p>
            <Link href={`/manage/places/${id}/slots/new`} className="link">
              첫 슬롯을 올려
            </Link>{' '}
            운영자를 모집해 보세요.
          </p>
        </PaminiEmpty>
      ) : (
        groups.map(({ st, list }) => (
          <section key={st} aria-labelledby={`g-${st}`} className="mb-6">
            <h2 id={`g-${st}`} className="section-title mb-2">
              {SLOT_STATUS_LABEL[st]} <span className="text-sm font-semibold text-ink-600">{list.length}</span>
            </h2>
            <ul className="grid gap-3">
              {list.slice(0, shown(st)).map((s) => (
                <li key={s.id}>
                  <SlotCard slot={{ ...s, place: { name: place.name, district: place.district, isSample: place.isSample }, applicantCount: s._count.applications }} href={`/manage/slots/${s.id}`} showStatus />
                </li>
              ))}
            </ul>
            {list.length > shown(st) ? (
              <details className="mt-1">
                <summary className="cursor-pointer rounded-lg px-1 py-3 text-sm font-semibold text-ink-700 hover:text-ink-900">{Math.min(list.length, 30) - shown(st)}개 {shown(st) === 0 ? '보기' : '더 보기'}</summary>
                <ul className="mt-1 grid gap-3">
                  {list.slice(shown(st), 30).map((s) => (
                <li key={s.id}>
                  <SlotCard slot={{ ...s, place: { name: place.name, district: place.district, isSample: place.isSample }, applicantCount: s._count.applications }} href={`/manage/slots/${s.id}`} showStatus />
                </li>
                  ))}
                </ul>
              </details>
            ) : null}
          </section>
        ))
      )}
    </>
  );
}
