import type { Metadata } from 'next';
import Link from 'next/link';
import type { Prisma } from '@prisma/client';
import { Onboarding } from '@/components/Onboarding';
import { PaminiEmpty } from '@/components/pamini/PaminiSays';
import { SlotCard } from '@/components/SlotCard';
import { PageHeader } from '@/components/ui';
import { getCurrentUser } from '@/lib/auth/session';
import { prisma } from '@/lib/db';
import { DISTRICTS, isDistrict } from '@/lib/districts';
import { CONTENT_TYPES, isContentTypeEnabled, isContentTypeKey } from '@/lib/domain/content-types';
import { getFlags } from '@/lib/flags';
import { syncSlotStatuses } from '@/lib/services/slots';
import { addDaysKst, fromKst, kstDateStr } from '@/lib/time';

export const metadata: Metadata = { title: '자리 찾기', description: '모집 중인 야간 슬롯을 유형·날짜·지역·비용으로 찾아 지원하세요.' };

type SP = Promise<{ type?: string; gu?: string; from?: string; to?: string; fee?: string }>;

export default async function SlotsPage({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const flags = getFlags();
  const now = new Date();
  await syncSlotStatuses(now).catch(() => undefined);
  const user = await getCurrentUser();

  const type = isContentTypeKey(sp.type) && isContentTypeEnabled(sp.type, flags) ? sp.type : '';
  const gu = isDistrict(sp.gu) ? sp.gu : '';
  const fee = sp.fee === 'FREE' || sp.fee === 'SUBSIDY' || sp.fee === 'FEE' ? sp.fee : '';
  const today = kstDateStr(now);
  const from = sp.from && fromKst(sp.from) ? sp.from : '';
  const to = sp.to && fromKst(sp.to) ? sp.to : '';

  const where: Prisma.SlotWhereInput = {
    status: 'RECRUITING',
    applyDeadline: { gt: now },
    place: { status: 'PUBLISHED', ...(flags.privateSpaces ? {} : { kind: 'HUB' }), ...(gu ? { district: gu } : {}) },
    ...(type ? { allowedTypes: { has: type } } : {}),
    ...(fee ? { feeType: fee } : {}),
    startAt: { gte: from ? fromKst(from)! : now, ...(to ? { lt: fromKst(addDaysKst(to, 1))! } : {}) },
  };
  const slots = await prisma.slot.findMany({
    where,
    include: { place: { select: { name: true, district: true, isSample: true } }, _count: { select: { applications: true } } },
    orderBy: { startAt: 'asc' },
    take: 60,
  });
  const filtered = !!(type || gu || fee || from || to);
  const moreFiltered = !!(gu || fee || from || to);
  const FEE_LABEL = { SUBSIDY: '지원금', FREE: '무료', FEE: '이용료' } as const;
  const moreSummary = [gu, from || to ? `${from ? from.slice(5).replace('-', '.') : ''}~${to ? to.slice(5).replace('-', '.') : ''}` : '', fee ? FEE_LABEL[fee] : ''].filter(Boolean).join(' · ');
  /** 지금 조건에서 일부만 바꾼 주소 */
  const withParams = (over: Record<string, string>) => {
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries({ type, gu, from, to, fee, ...over })) if (v) q.set(k, v);
    const str = q.toString();
    return str ? `/slots?${str}` : '/slots';
  };

  return (
    <>
      {user?.role === 'OPERATOR' ? <Onboarding role="operator" /> : null}
      <PageHeader title="자리 찾기" />

      <div className="no-scrollbar -mx-4 mb-3 overflow-x-auto px-4">
        <nav aria-label="콘텐츠 유형" className="segment">
          <Link href={withParams({ type: '' })} aria-current={type === '' ? 'page' : undefined} className="segment-item">
            전체
          </Link>
          {CONTENT_TYPES.map((c) =>
            isContentTypeEnabled(c.key, flags) ? (
              <Link key={c.key} href={withParams({ type: c.key })} aria-current={type === c.key ? 'page' : undefined} className="segment-item">
                {c.label}
              </Link>
            ) : (
              <span key={c.key} aria-disabled className="segment-item cursor-not-allowed text-ink-500">
                {c.label} <span className="text-[11px] font-medium">준비 중</span>
              </span>
            ),
          )}
        </nav>
      </div>

      <details className="card mb-4 !p-0" open={moreFiltered}>
        <summary className="flex min-h-12 cursor-pointer items-center justify-between px-4 text-sm font-semibold text-ink-800">
          <span>지역 · 날짜 · 비용</span>
          <span className="text-xs font-medium text-ink-500">{moreSummary || '전체'}</span>
        </summary>
        <form method="get" action="/slots" className="grid grid-cols-2 gap-3 border-t border-tint/8 p-4" aria-label="슬롯 검색 조건">
          {type ? <input type="hidden" name="type" value={type} /> : null}
          <div>
            <label htmlFor="s-gu" className="label">지역</label>
            <select id="s-gu" name="gu" defaultValue={gu} className="input">
              <option value="">서울 전체</option>
              {DISTRICTS.map((d) => (
                <option key={d} value={d}>{d}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="s-fee" className="label">비용</label>
            <select id="s-fee" name="fee" defaultValue={fee} className="input">
              <option value="">전체</option>
              <option value="SUBSIDY">지원금 있음</option>
              <option value="FREE">무료</option>
              <option value="FEE">이용료 있음</option>
            </select>
          </div>
          <div>
            <label htmlFor="s-from" className="label">날짜(부터)</label>
            <input id="s-from" type="date" name="from" defaultValue={from} min={today} className="input" />
          </div>
          <div>
            <label htmlFor="s-to" className="label">날짜(까지)</label>
            <input id="s-to" type="date" name="to" defaultValue={to} min={today} className="input" />
          </div>
          <div className="col-span-2 flex gap-2">
            <button type="submit" className="btn btn-primary flex-1">적용</button>
            {filtered ? (
              <Link href="/slots" className="btn btn-secondary">초기화</Link>
            ) : null}
          </div>
        </form>
      </details>

      <p className="mb-2 text-sm text-ink-600" role="status">
        모집 중 <strong className="text-ink-900">{slots.length}곳</strong>
      </p>
      {slots.length === 0 ? (
        <PaminiEmpty title={filtered ? '조건에 맞는 자리가 없어요' : '지금 모집 중인 자리가 없어요'}>
          <p>{filtered ? '조건을 넓혀 보세요.' : '새 자리가 올라오면 불이 켜져요.'}</p>
        </PaminiEmpty>
      ) : (
        <ul className="grid gap-3">
          {slots.map((s) => (
            <li key={s.id}>
              <SlotCard slot={{ ...s, applicantCount: s._count.applications }} href={`/slots/${s.id}`} />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
