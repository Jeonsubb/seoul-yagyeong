import type { Metadata } from 'next';
import Link from 'next/link';
import { reviewAction } from '@/app/actions/misc';
import { reportSalesAction, withdrawAction } from '@/app/actions/operator';
import { AccountBar } from '@/components/AccountBar';
import { ActionForm, SubmitButton } from '@/components/forms/ActionForm';
import { ReviewForm } from '@/components/forms/ReviewForm';
import { SalesForm } from '@/components/forms/SalesForm';
import { Onboarding } from '@/components/Onboarding';
import { CumulativeSummaryView } from '@/components/OutcomeSummaryView';
import { PaminiEmpty, PaminiSays } from '@/components/pamini/PaminiSays';
import { RevenueSplitView } from '@/components/RevenueSplitView';
import { PageHeader, SampleBadge, SlotStatusBadge, Stars } from '@/components/ui';
import { requireRole } from '@/lib/auth/guard';
import { prisma } from '@/lib/db';
import { CONTENT_TYPE_LABEL } from '@/lib/domain/content-types';
import { feeLabel, shareDetail } from '@/lib/domain/fees';
import { operatorSummaries } from '@/lib/services/outcomes';
import { ratingSummary } from '@/lib/services/queries';
import { syncSlotStatuses } from '@/lib/services/slots';
import { formatKstDate, formatKstRange } from '@/lib/time';

export const metadata: Metadata = { title: '내 활동 (운영자)' };

const APP_STATUS: Record<string, { label: string; cls: string }> = {
  SUBMITTED: { label: '접수', cls: 'bg-lamp-300/60 text-lamp-700' },
  ACCEPTED: { label: '수락', cls: 'bg-mint-400 text-ink-900' },
  REJECTED: { label: '거절', cls: 'border border-tint/20 text-ink-600' },
  WITHDRAWN: { label: '지원 취소', cls: 'border border-tint/20 text-ink-600' },
};

export default async function OperatorHome() {
  const user = await requireRole(['OPERATOR'], '/operator');
  await syncSlotStatuses().catch(() => undefined);
  const [profile, apps, rating, received, summaries] = await Promise.all([
    prisma.operatorProfile.findUnique({ where: { userId: user.id } }),
    prisma.application.findMany({
      where: { operatorId: user.id },
      include: { slot: { include: { place: { select: { id: true, name: true, district: true } }, reviews: { where: { direction: 'OPERATOR_TO_PLACE' } }, settlement: true } } },
      orderBy: { createdAt: 'desc' },
      take: 60,
    }),
    ratingSummary(user.id, 'PLACE_TO_OPERATOR'),
    prisma.review.findMany({ where: { targetId: user.id, direction: 'PLACE_TO_OPERATOR' }, orderBy: { createdAt: 'desc' }, take: 5, include: { slot: { include: { place: { select: { name: true } } } } } }),
    // 거점 관리자가 심사 화면에서 보는 것과 같은 수치
    operatorSummaries([user.id], user.isSample),
  ]);
  const mySummary = summaries.get(user.id)!;

  const now = Date.now();
  const upcoming = apps.filter((a) => a.status === 'ACCEPTED' && a.slot.status === 'CONFIRMED' && a.slot.endAt.getTime() > now).sort((a, b) => a.slot.startAt.getTime() - b.slot.startAt.getTime());
  const pendingApps = apps.filter((a) => a.status === 'SUBMITTED' && (a.slot.status === 'RECRUITING' || a.slot.status === 'REVIEWING'));
  const pastApps = apps.filter((a) => !pendingApps.includes(a));
  const appRow = (a: (typeof apps)[number]) => (
    <li key={a.id} className="card !py-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${APP_STATUS[a.status].cls}`}>{APP_STATUS[a.status].label}</span>
        <SlotStatusBadge status={a.slot.status} />
        {a.isSample ? <SampleBadge /> : null}
      </div>
      <p className="mt-1.5 text-base font-semibold text-ink-900">{a.title}</p>
      <p className="text-sm text-ink-800">
        <Link href={`/slots/${a.slotId}`} className="link">
          {a.slot.place.name} · {a.slot.title}
        </Link>
      </p>
      <p className="mt-0.5 text-xs text-ink-600">
        {formatKstRange(a.slot.startAt, a.slot.endAt)} · {formatKstDate(a.createdAt)} 지원
        {a.slot.settlement?.status === 'PAID' ? ' · 정산 완료' : ''}
      </p>
      {a.decisionNote ? <p className="mt-1 text-xs text-ink-600">메모: {a.decisionNote}</p> : null}
      {a.status === 'SUBMITTED' && (a.slot.status === 'RECRUITING' || a.slot.status === 'REVIEWING') ? (
        <ActionForm action={withdrawAction.bind(null, a.id)} className="mt-2">
          <SubmitButton className="btn btn-danger btn-sm">지원 취소</SubmitButton>
        </ActionForm>
      ) : null}
    </li>
  );
  // 수익 배분 자리: 운영이 끝났고 아직 정산 전이면 매출을 신고한다
  const toReport = apps.filter((a) => a.status === 'ACCEPTED' && a.slot.status === 'COMPLETED' && a.slot.feeType === 'REVENUE_SHARE');
  // 목록은 3건만 먼저 보여 주고 나머지는 접는다
  const upcomingRow = (a: (typeof apps)[number]) => (
              <li key={a.id} className="card !py-3">
                <p className="flex flex-wrap items-center gap-2">
                  <SlotStatusBadge status={a.slot.status} />
                  {a.isSample ? <SampleBadge /> : null}
                  <Link href={`/events/${a.slotId}`} className="link text-base font-semibold">
                    {a.title}
                  </Link>
                </p>
                <p className="mt-1 text-sm text-ink-800">
                  {a.slot.place.name} · {formatKstRange(a.slot.startAt, a.slot.endAt)}
                </p>
                <p className="mt-0.5 text-xs text-ink-600">{feeLabel(a.slot.feeType, a.slot.amount, a.slot.sharePct)} · 운영 규칙 동의 기록됨</p>
              </li>
  );
  const toReview = apps.filter((a) => a.status === 'ACCEPTED' && (a.slot.status === 'COMPLETED' || a.slot.status === 'SETTLED') && a.slot.reviews.length === 0);

  return (
    <>
      <AccountBar user={user} />
      <Onboarding role="operator" />
      <PageHeader
        title="내 활동"
        action={
          <Link href="/slots" className="btn btn-primary btn-sm">
            자리 찾기
          </Link>
        }
      />

      {!profile ? (
        <div className="card mb-5 border-lamp-500">
          <PaminiSays size={64}>프로필부터 만들어 줘. 그래야 지원할 수 있어!</PaminiSays>
          <Link href="/operator/profile" className="btn btn-primary mt-3 w-full">
            프로필 만들기
          </Link>
        </div>
      ) : (
        <section className="card mb-5" aria-label="내 프로필">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="flex flex-wrap items-center gap-2 text-lg font-bold text-ink-900">
                {profile.displayName}
                {profile.isSample ? <SampleBadge /> : null}
              </p>
              <p className="mt-0.5 text-sm text-ink-600">
                {profile.contentTypes.map((t) => CONTENT_TYPE_LABEL[t]).join(' · ')}
                {profile.region ? ` · ${profile.region}` : ''}
              </p>
              {rating.avg != null ? (
                <p className="mt-1 flex items-center gap-1.5 text-sm text-ink-700">
                  <Stars value={rating.avg} /> {rating.avg} <span className="text-ink-500">(거점 리뷰 {rating.count}개)</span>
                </p>
              ) : null}
            </div>
            <Link href="/operator/profile" className="btn btn-secondary btn-sm shrink-0">
              수정
            </Link>
          </div>
        </section>
      )}

      {mySummary.runs > 0 ? (
        <section aria-labelledby="perf-title" className="mb-6">
          <h2 id="perf-title" className="section-title mb-1 flex flex-wrap items-center gap-2">
            내 성과 {user.isSample ? <SampleBadge /> : null}
          </h2>
          <CumulativeSummaryView summary={mySummary} />
        </section>
      ) : null}

      {toReport.length ? (
        <section aria-labelledby="sales-title" className="mb-6">
          <h2 id="sales-title" className="section-title mb-1">
            매출 신고 {toReport.length}건
          </h2>
          <ul className="grid gap-3">
            {toReport.slice(0, 5).map((a) => {
              const st = a.slot.settlement;
              return (
                <li key={a.id} className="card grid gap-3">
                  <div>
                    <p className="flex flex-wrap items-center gap-2 text-base font-semibold text-ink-900">
                      {a.slot.place.name} · {a.title}
                      {a.isSample ? <SampleBadge /> : null}
                    </p>
                    <p className="text-xs text-ink-600">
                      {formatKstRange(a.slot.startAt, a.slot.endAt)} · {shareDetail(a.slot.sharePct ?? 0)}
                    </p>
                  </div>
                  {st?.salesAmount != null ? (
                    <RevenueSplitView salesAmount={st.salesAmount} placeSharePct={st.placeSharePct ?? 0} platformFeePct={st.platformFeePct ?? 0} placeShareAmount={st.placeShareAmount ?? 0} platformFeeAmount={st.platformFeeAmount ?? 0} viewer="operator" />
                  ) : null}
                  <SalesForm action={reportSalesAction.bind(null, a.slotId)} defaultAmount={st?.salesAmount ?? null} />
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}

      {toReview.length ? (
        <section aria-labelledby="rv-title" className="mb-6">
          <h2 id="rv-title" className="section-title mb-2">
            리뷰를 기다리는 자리 {toReview.length}곳
          </h2>
          <ul className="grid gap-3">
            {toReview.slice(0, 1).map((a) => (
              <li key={a.id} className="card">
                <p className="text-base font-semibold text-ink-900">
                  {a.slot.place.name} · {a.title}
                </p>
                <p className="mb-3 text-xs text-ink-600">{formatKstRange(a.slot.startAt, a.slot.endAt)}</p>
                <ReviewForm action={reviewAction.bind(null, a.slotId, 'OPERATOR_TO_PLACE')} targetLabel={a.slot.place.name} />
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section aria-labelledby="up-title" className="mb-6">
        <h2 id="up-title" className="section-title mb-2">
          확정된 일정
        </h2>
        {upcoming.length === 0 ? (
          <p className="empty-note">아직 확정된 일정이 없어요.</p>
        ) : (
          <ul className="grid gap-2">
            {upcoming.slice(0, 3).map(upcomingRow)}
          </ul>
          )}
          {upcoming.length > 3 ? (
            <details className="mt-1">
              <summary className="cursor-pointer rounded-lg px-1 py-3 text-sm font-semibold text-ink-700 hover:text-ink-900">{upcoming.length - 3}건 더 보기</summary>
              <ul className="mt-1 grid gap-2">{upcoming.slice(3).map(upcomingRow)}</ul>
            </details>
          ) : null}
          
      </section>

      <section aria-labelledby="apps-title" className="mb-6">
        <h2 id="apps-title" className="section-title mb-2">
          지원 현황 <span className="text-sm font-semibold text-ink-600">심사 대기 {pendingApps.length}건</span>
        </h2>
        {apps.length === 0 ? (
          <PaminiEmpty title="아직 지원한 자리가 없어요">
            <p>
              <Link href="/slots" className="link">
                모집 중인 자리
              </Link>
              를 둘러보세요.
            </p>
          </PaminiEmpty>
        ) : pendingApps.length === 0 ? (
          <p className="empty-note">결과를 기다리는 지원서가 없어요.</p>
        ) : (
          <>
            <ul className="grid gap-2">{pendingApps.slice(0, 3).map(appRow)}</ul>
            {pendingApps.length > 3 ? (
              <details className="mt-1">
                <summary className="cursor-pointer rounded-lg px-1 py-3 text-sm font-semibold text-ink-700 hover:text-ink-900">{pendingApps.length - 3}건 더 보기</summary>
                <ul className="mt-1 grid gap-2">{pendingApps.slice(3).map(appRow)}</ul>
              </details>
            ) : null}
          </>
        )}
        {pastApps.length ? (
          <details className="mt-3">
            <summary className="cursor-pointer rounded-lg px-1 py-3 text-sm font-semibold text-ink-700 hover:text-ink-900">지난 지원 {pastApps.length}건 보기</summary>
            <ul className="mt-2 grid gap-2">{pastApps.slice(0, 30).map(appRow)}</ul>
            {pastApps.length > 30 ? <p className="mt-2 text-xs text-ink-500">최근 30건만 보여 줘요.</p> : null}
          </details>
        ) : null}
      </section>

      {received.length ? (
        <section aria-labelledby="got-title">
          <h2 id="got-title" className="section-title mb-2">
            거점에서 받은 리뷰
          </h2>
          <ul className="grid gap-2">
            {received.map((r) => (
              <li key={r.id} className="card !py-3">
                <p className="flex flex-wrap items-center gap-2 text-sm">
                  <Stars value={r.rating} />
                  <span className="font-semibold text-ink-900">{r.slot.place.name}</span>
                  {r.isSample ? <SampleBadge /> : null}
                </p>
                <p className="mt-1 text-sm leading-relaxed text-ink-800">{r.comment}</p>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </>
  );
}
