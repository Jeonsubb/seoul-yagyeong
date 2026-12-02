import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { applyAction } from '@/app/actions/operator';
import { AbuseReport } from '@/components/AbuseReport';
import { ApplyForm } from '@/components/forms/ApplyForm';
import { PaminiSays } from '@/components/pamini/PaminiSays';
import { Notice, PageHeader, SampleBadge, SlotStatusBadge } from '@/components/ui';
import { IconBolt, IconClock, IconDrop, IconPin } from '@/components/ui/icons';
import { getCurrentUser } from '@/lib/auth/session';
import { prisma } from '@/lib/db';
import { CONTENT_TYPE_LABEL, isContentTypeEnabled } from '@/lib/domain/content-types';
import { feeLabel, shareDetail } from '@/lib/domain/fees';
import { canApplyToSlot } from '@/lib/domain/permissions';
import { getFlags } from '@/lib/flags';
import { DAMAGE_TERMS_TEXT, DAMAGE_TERMS_VERSION, rulesText, syncSlotStatuses } from '@/lib/services/slots';
import { formatKstDateTime, formatKstRange } from '@/lib/time';
import { PLACE_CATEGORY_LABEL } from '@/lib/domain/place-categories';
import { isVerified } from '@/lib/services/verifications';

type Params = Promise<{ id: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { id } = await params;
  const slot = await prisma.slot.findUnique({ where: { id }, select: { title: true, place: { select: { name: true } } } });
  return { title: slot ? `${slot.place.name} · ${slot.title}` : '자리를 찾을 수 없어요' };
}

export default async function SlotDetailPage({ params }: { params: Params }) {
  const { id } = await params;
  const now = new Date();
  await syncSlotStatuses(now).catch(() => undefined);
  const flags = getFlags();
  const slot = await prisma.slot.findUnique({ where: { id }, include: { place: true, _count: { select: { applications: true } } } });
  if (!slot || slot.place.status !== 'PUBLISHED' || (slot.place.kind === 'PRIVATE_SPACE' && !flags.privateSpaces)) notFound();

  const user = await getCurrentUser();
  const [mine, profile] = user
    ? await Promise.all([
        prisma.application.findUnique({ where: { slotId_operatorId: { slotId: id, operatorId: user.id } } }),
        prisma.operatorProfile.findUnique({ where: { userId: user.id } }),
      ])
    : [null, null];
  const allowed = slot.allowedTypes.filter((t) => isContentTypeEnabled(t, flags));
  const perm = canApplyToSlot(
    user,
    { status: slot.status, applyDeadline: slot.applyDeadline, allowedTypes: slot.allowedTypes, placeOwnerId: slot.place.ownerId },
    { contentType: allowed[0] ?? 'PERFORMANCE', alreadyApplied: !!mine, hasProfile: !!profile },
    now,
    flags,
  );
  const isSample = slot.isSample || slot.place.isSample;

  // 거점의 운영 근거 서류가 플랫폼 관리자에게 확인됐는지
  const permitOk = await isVerified('PLACE_PERMIT', slot.placeId);
  return (
    <>
      <PageHeader title={`${slot.place.name} · ${slot.title}`} back={{ href: '/slots', label: '자리 찾기' }} />
      <div className="mb-3 flex flex-wrap items-center gap-1.5">
        <SlotStatusBadge status={slot.status} />
        <span className="chip">{feeLabel(slot.feeType, slot.amount, slot.sharePct)}</span>
        {isSample ? <SampleBadge /> : null}
      </div>
      {isSample ? (
        <Notice tone="sample" className="mb-3">
          예시 슬롯이에요. 실제 모집이 아니에요.
        </Notice>
      ) : null}

      <section className="card grid gap-2.5" aria-label="자리 조건">
        <p className="flex items-center gap-2 text-base text-ink-900">
          <IconClock width={18} height={18} className="shrink-0 text-lamp-500" />
          {formatKstRange(slot.startAt, slot.endAt)}
        </p>
        <p className="flex items-start gap-2 text-base text-ink-900">
          <IconPin width={18} height={18} className="mt-0.5 shrink-0 text-lamp-500" />
          <span>
            <Link href={`/places/${slot.place.id}`} className="link font-semibold">
              {slot.place.name}
            </Link>
            <span className="block text-sm text-ink-600">{slot.place.address}</span>
          </span>
        </p>
        <dl className="grid grid-cols-2 gap-x-4 gap-y-2 border-t border-tint/10 pt-3 text-sm">
          <div className="col-span-2">
            <dt className="text-ink-600">자리</dt>
            <dd className="font-semibold text-ink-900">
              {PLACE_CATEGORY_LABEL[slot.place.category]}
              {slot.place.permitBasis ? (
                <span className="block text-[13px] font-normal text-ink-600">
                  운영 근거: {slot.place.permitBasis}{' '}
                  <span className={`ml-0.5 rounded-full px-2 py-0.5 text-[11px] font-bold ${permitOk ? 'bg-mint-400 text-ink-900' : 'bg-tint/8 text-ink-700'}`}>{permitOk ? '서류 확인됨' : '서류 확인 전'}</span>
                </span>
              ) : null}
            </dd>
          </div>
          <div>
            <dt className="text-ink-600">면적</dt>
            <dd className="font-semibold text-ink-900">{slot.areaSqm}㎡</dd>
          </div>
          <div>
            <dt className="text-ink-600">비용</dt>
            <dd className="font-semibold text-ink-900">
              {feeLabel(slot.feeType, slot.amount, slot.sharePct)}
              {slot.feeType === 'REVENUE_SHARE' ? <span className="block text-[13px] font-normal text-ink-600">{shareDetail(slot.sharePct ?? 0)}. 매출이 없으면 내지 않아요.</span> : null}
            </dd>
          </div>
          <div>
            <dt className="text-ink-600">전기</dt>
            <dd className="flex items-center gap-1 font-semibold text-ink-900">
              <IconBolt width={15} height={15} className={slot.hasPower ? 'text-lamp-500' : 'text-ink-300'} />
              {slot.hasPower ? '사용 가능' : '없음'}
            </dd>
          </div>
          <div>
            <dt className="text-ink-600">수도</dt>
            <dd className="flex items-center gap-1 font-semibold text-ink-900">
              <IconDrop width={15} height={15} className={slot.hasWater ? 'text-accent' : 'text-ink-300'} />
              {slot.hasWater ? '사용 가능' : '없음'}
            </dd>
          </div>
          <div className="col-span-2">
            <dt className="text-ink-600">허용 콘텐츠</dt>
            <dd className="mt-1 flex flex-wrap gap-1">
              {slot.allowedTypes.map((t) => (
                <span key={t} className="chip">
                  {CONTENT_TYPE_LABEL[t]}
                  {isContentTypeEnabled(t, flags) ? '' : ' (준비 중)'}
                </span>
              ))}
            </dd>
          </div>
          <div className="col-span-2">
            <dt className="text-ink-600">모집 마감</dt>
            <dd className="font-semibold text-ink-900">
              {formatKstDateTime(slot.applyDeadline)} · 지금까지 {slot._count.applications}건 지원
            </dd>
          </div>
        </dl>
        {slot.note ? <p className="border-t border-tint/10 pt-3 text-sm leading-relaxed text-ink-800">{slot.note}</p> : null}
        {slot.place.kind === 'PRIVATE_SPACE' && slot.depositAmount ? (
          <p className="border-t border-tint/10 pt-3 text-sm text-ink-800">보증금 {slot.depositAmount.toLocaleString('ko-KR')}원 · 파손 책임 약관 동의가 필요해요.</p>
        ) : null}
      </section>

      <section aria-labelledby="apply-title" className="mt-6">
        <h2 id="apply-title" className="section-title mb-2">
          지원하기
        </h2>
        {mine ? (
          <Notice>
            이미 지원한 자리예요. 진행 상황은{' '}
            <Link href="/operator" className="link">
              내 지원 현황
            </Link>
            에서 볼 수 있어요.
          </Notice>
        ) : !user ? (
          <div className="card">
            <PaminiSays size={64}>로그인하면 바로 지원할 수 있어!</PaminiSays>
            <div className="mt-3 flex gap-2">
              <Link href={`/login?next=${encodeURIComponent(`/slots/${id}`)}`} className="btn btn-primary flex-1">
                로그인
              </Link>
              <Link href="/signup" className="btn btn-secondary flex-1">
                운영자로 가입
              </Link>
            </div>
          </div>
        ) : user.role === 'OPERATOR' && !profile ? (
          <div className="card">
            <PaminiSays size={64}>프로필부터 만들어 줘!</PaminiSays>
            <Link href="/operator/profile" className="btn btn-primary mt-3 w-full">
              프로필 만들기
            </Link>
          </div>
        ) : !perm.ok ? (
          <Notice tone="warn">{perm.reason}</Notice>
        ) : (
          <div className="card">
            <ApplyForm action={applyAction.bind(null, id)} allowedTypes={allowed} rules={rulesText(slot.place)} extraTerms={slot.place.kind === 'PRIVATE_SPACE' ? `[${DAMAGE_TERMS_VERSION}] ${DAMAGE_TERMS_TEXT}` : null} defaults={{ portfolioUrl: profile?.portfolioUrl ?? null }} />
          </div>
        )}
      </section>

      <div className="mt-6">
        <AbuseReport targetType="SLOT" targetId={slot.id} />
      </div>
    </>
  );
}
