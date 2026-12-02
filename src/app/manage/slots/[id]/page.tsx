import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { saveOutcomeAction } from '@/app/actions/manage';
import { reviewAction } from '@/app/actions/misc';
import { OutcomeForm } from '@/components/forms/OutcomeForm';
import { ReviewForm } from '@/components/forms/ReviewForm';
import { DecisionForms, SettleForm, SlotEventButton } from '@/components/forms/SlotActions';
import { CumulativeSummaryView, RunSummaryView } from '@/components/OutcomeSummaryView';
import { PrintButton } from '@/components/PrintButton';
import { RevenueSplitView } from '@/components/RevenueSplitView';
import { Notice, PageHeader, SampleBadge, SlotStatusBadge, Stars } from '@/components/ui';
import { requireManager } from '@/lib/auth/manage';
import { prisma } from '@/lib/db';
import { CONTENT_TYPE_LABEL } from '@/lib/domain/content-types';
import { feeLabel, shareDetail } from '@/lib/domain/fees';
import { canManagePlace } from '@/lib/domain/permissions';
import { SLOT_FLOW, SLOT_STATUS_LABEL } from '@/lib/domain/slot-status';
import { checkinUrl, qrSvg } from '@/lib/qr';
import { ensureCheckinCode, operatorSummaries, overlappingSlotCount, slotRunSummary } from '@/lib/services/outcomes';
import { rulesText, syncSlotStatuses } from '@/lib/services/slots';
import { formatKstDate, formatKstDateTime, formatKstRange } from '@/lib/time';
import { verifiedIds } from '@/lib/services/verifications';

export const metadata: Metadata = { title: '슬롯 심사' };

const APP_LABEL: Record<string, string> = { SUBMITTED: '접수', ACCEPTED: '수락', REJECTED: '거절', WITHDRAWN: '지원 취소' };

export default async function ManageSlotPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { user, flags } = await requireManager(`/manage/slots/${id}`);
  await syncSlotStatuses().catch(() => undefined);
  const slot = await prisma.slot.findUnique({
    where: { id },
    include: {
      place: true,
      settlement: true,
      outcome: true,
      reviews: { include: { author: { select: { name: true } } } },
      agreements: { where: { stage: 'CONFIRM' }, include: { user: { select: { name: true, role: true } } }, orderBy: { agreedAt: 'asc' } },
      applications: { include: { operator: { select: { id: true, name: true, operatorProfile: true } } }, orderBy: { createdAt: 'asc' } },
    },
  });
  if (!slot) redirect('/manage');
  if (!canManagePlace(user, slot.place, flags).ok) redirect('/forbidden');

  const now = new Date();
  const isSample = slot.isSample || slot.place.isSample;
  const accepted = slot.applications.find((a) => a.status === 'ACCEPTED');
  const ran = slot.status === 'COMPLETED' || slot.status === 'SETTLED';
  const hasCheckin = !!accepted && (slot.status === 'CONFIRMED' || ran);
  const comparing = slot.status === 'RECRUITING' || slot.status === 'REVIEWING';

  // 지원자 비교에 쓸 이력: 받은 리뷰 평균과 지난 운영의 성과.
  // 성과는 이 슬롯과 같은 종류(예시/실제)의 운영만 센다. 예시 계정의 수치가 실제 심사에 섞이지 않게 하려는 것이다.
  const operatorIds = slot.applications.map((a) => a.operatorId);
  const [ratings, history, overlap, checkinCode, runSummary] = await Promise.all([
    prisma.review.groupBy({ by: ['targetId'], where: { targetId: { in: operatorIds }, direction: 'PLACE_TO_OPERATOR' }, _avg: { rating: true }, _count: true }),
    comparing ? operatorSummaries(operatorIds, isSample) : null,
    slot.status === 'CANCELLED' ? 0 : overlappingSlotCount(slot.placeId, slot.startAt, slot.endAt, slot.id),
    hasCheckin ? ensureCheckinCode(slot.id) : null,
    hasCheckin ? slotRunSummary(slot.id) : null,
  ]);
  // 서류가 확인된 지원자
  const [bizOk, foodOk] = await Promise.all([verifiedIds('OPERATOR_BUSINESS', operatorIds), verifiedIds('OPERATOR_FOOD', operatorIds)]);
  const ratingBy = new Map(ratings.map((r) => [r.targetId, { avg: r._avg.rating ? Math.round(r._avg.rating * 10) / 10 : null, count: r._count }]));
  const checkinLink = checkinCode ? checkinUrl(checkinCode) : null;
  const qr = checkinLink ? await qrSvg(checkinLink) : null;

  const candidates = slot.applications.filter((a) => a.status === 'SUBMITTED');
  const others = slot.applications.filter((a) => a.status !== 'SUBMITTED' && a.status !== 'ACCEPTED');
  const myReview = slot.reviews.find((r) => r.direction === 'PLACE_TO_OPERATOR');
  const theirReview = slot.reviews.find((r) => r.direction === 'OPERATOR_TO_PLACE');
  const step = SLOT_FLOW.indexOf(slot.status as (typeof SLOT_FLOW)[number]);

  return (
    <>
      <PageHeader title={`${slot.place.name} · ${slot.title}`} desc={formatKstRange(slot.startAt, slot.endAt)} back={{ href: `/manage/places/${slot.placeId}`, label: slot.place.name }} />
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <SlotStatusBadge status={slot.status} />
        <span className="chip">{feeLabel(slot.feeType, slot.amount, slot.sharePct)}</span>
        {isSample ? <SampleBadge /> : null}
      </div>

      {slot.status !== 'CANCELLED' ? (
        <ol className="mb-5 flex items-center gap-1 text-[11px] font-semibold sm:text-xs" aria-label="진행 단계">
          {SLOT_FLOW.map((s, i) => (
            <li key={s} aria-current={i === step ? 'step' : undefined} className={`flex-1 rounded-full px-1 py-1.5 text-center ${i < step ? 'bg-tint/15 text-ink-800' : i === step ? 'bg-lamp-400 text-ink-900' : 'border border-tint/12 text-ink-500'}`}>
              {SLOT_STATUS_LABEL[s]}
            </li>
          ))}
        </ol>
      ) : (
        <Notice tone="warn" className="mb-5">
          취소된 슬롯이에요.{slot.cancelReason ? ` 사유: ${slot.cancelReason}` : ''}
        </Notice>
      )}

      {overlap > 0 ? (
        <Notice className="mb-5">
          같은 시간대에 이 거점의 다른 슬롯이 <strong>{overlap}개</strong> {ran ? '있었어요.' : '있어요.'}
        </Notice>
      ) : null}

      <section className="card mb-5 grid grid-cols-2 gap-x-4 gap-y-2 text-sm" aria-label="슬롯 조건">
        <div>
          <p className="text-ink-600">면적·설비</p>
          <p className="font-semibold text-ink-900">
            {slot.areaSqm}㎡ · 전기 {slot.hasPower ? '가능' : '없음'} · 수도 {slot.hasWater ? '가능' : '없음'}
          </p>
        </div>
        <div>
          <p className="text-ink-600">모집 마감</p>
          <p className="font-semibold text-ink-900">{formatKstDateTime(slot.applyDeadline)}</p>
        </div>
        <div className="col-span-2">
          <p className="text-ink-600">허용 콘텐츠</p>
          <p className="font-semibold text-ink-900">{slot.allowedTypes.map((t) => CONTENT_TYPE_LABEL[t]).join(' · ')}</p>
        </div>
        {slot.note ? <p className="col-span-2 border-t border-tint/10 pt-2 text-ink-800">{slot.note}</p> : null}
      </section>

      {slot.status === 'RECRUITING' ? (
        <section className="card mb-5 border-lamp-500" aria-label="모집 마감">
          <p className="text-sm leading-relaxed text-ink-800">
            지원자 <strong className="text-ink-900">{candidates.length}명</strong>. 마감일이 지나면 자동으로 심사가 시작돼요.
          </p>
          <div className="mt-3">
            <SlotEventButton slotId={id} event="CLOSE_RECRUITING" label="모집 마감하고 심사 시작" tone="primary" />
          </div>
        </section>
      ) : null}

      {accepted ? (
        <section aria-labelledby="acc-title" className="mb-6">
          <h2 id="acc-title" className="section-title mb-2">
            확정된 운영자
          </h2>
          <div className="card border-mint-400/40">
            <p className="flex flex-wrap items-center gap-2 text-[17px] font-bold text-ink-900">
              {accepted.operator.operatorProfile?.displayName ?? accepted.operator.name}
              {accepted.isSample ? <SampleBadge /> : null}
            </p>
            <p className="mt-0.5 text-sm text-ink-700">
              {CONTENT_TYPE_LABEL[accepted.contentType]} · {accepted.title}
            </p>
            <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-ink-800">{accepted.plan}</p>
            {slot.status === 'CONFIRMED' ? (
              <p className="mt-3 text-sm">
                <Link href={`/events/${id}`} className="link">
                  시민 화면에서 보기
                </Link>
              </p>
            ) : null}
          </div>
          {slot.agreements.length ? (
            <div className="card mt-3">
              <p className="text-sm font-semibold text-ink-900">운영 규칙 동의 기록</p>
              <ul className="mt-1.5 grid gap-1 text-sm text-ink-800">
                {slot.agreements.map((ag) => (
                  <li key={ag.id}>
                    {ag.user.name} ({ag.user.role === 'OPERATOR' ? '운영자' : '관리자'}) · {formatKstDateTime(ag.agreedAt)}
                  </li>
                ))}
              </ul>
              <details className="mt-2 text-sm">
                <summary className="cursor-pointer py-3 text-ink-600 hover:text-ink-900">동의한 규칙 원문 보기</summary>
                <p className="mt-2 whitespace-pre-line rounded-lg bg-tint/5 p-3 text-ink-800">{slot.agreements[0].textSnapshot}</p>
              </details>
            </div>
          ) : null}
        </section>
      ) : null}

      {checkinLink && qr && runSummary ? (
        <section aria-labelledby="qr-title" className="mb-6">
          <div className="mb-2 flex items-center justify-between gap-3">
            <h2 id="qr-title" className="section-title">
              방문 확인 QR
            </h2>
            <PrintButton />
          </div>
          <div className="card flex items-center gap-4">
            <div role="img" aria-label="방문 확인 QR 코드" className="w-32 shrink-0 overflow-hidden rounded-md bg-white" dangerouslySetInnerHTML={{ __html: qr }} />
            <div className="min-w-0">
              <p className="text-2xl font-extrabold tabular-nums text-ink-900" data-testid="checkin-count">
                {runSummary.checkins.toLocaleString('ko-KR')}건
              </p>
              <p className="text-sm text-ink-600">지금까지의 방문 확인</p>
              <a href={checkinLink} data-testid="checkin-url" className="link mt-1 block break-all text-[13px]">
                {checkinLink}
              </a>
            </div>
          </div>
        </section>
      ) : null}

      {ran && runSummary ? (
        <section aria-labelledby="outcome-title" className="mb-6 grid gap-3">
          <h2 id="outcome-title" className="section-title flex flex-wrap items-center gap-2">
            이 밤의 성과 {isSample ? <SampleBadge /> : null}
          </h2>
          <RunSummaryView summary={runSummary} />
          <div className="card">
            <h3 className="mb-3 text-base font-bold text-ink-900">현장 기록</h3>
            <OutcomeForm action={saveOutcomeAction.bind(null, id)} defaults={slot.outcome} />
          </div>
        </section>
      ) : null}

      {comparing ? (
        <section aria-labelledby="cand-title" className="mb-6">
          <h2 id="cand-title" className="section-title mb-1">
            지원자 비교 <span className="text-sm font-semibold text-ink-600">{candidates.length}명</span>
          </h2>
          <p className="mb-3 text-[13px] text-ink-600">
            {slot.status === 'REVIEWING' ? '한 팀을 수락하면 확정돼요.' : '모집을 마감하면 확정할 수 있어요.'}
          </p>
          {candidates.length === 0 ? (
            <p className="empty-note">아직 접수된 지원서가 없어요.</p>
          ) : (
            <ul className="grid gap-3">
              {candidates.map((a) => {
                const r = ratingBy.get(a.operatorId);
                const name = a.operator.operatorProfile?.displayName ?? a.operator.name;
                return (
                  <li key={a.id} className="card grid content-start gap-2.5">
                    <div>
                      <p className="flex flex-wrap items-center gap-2 text-[17px] font-bold text-ink-900">
                        {name}
                        {a.isSample ? <SampleBadge /> : null}
                      </p>
                      <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-sm text-ink-700">
                        {r?.avg != null ? (
                          <span className="inline-flex items-center gap-1">
                            <Stars value={r.avg} /> {r.avg} ({r.count})
                          </span>
                        ) : (
                          <span className="text-ink-500">리뷰 없음</span>
                        )}
                      </p>
                    </div>
                    {bizOk.has(a.operatorId) || foodOk.has(a.operatorId) ? (
                      <p className="flex flex-wrap gap-1.5">
                        {bizOk.has(a.operatorId) ? <span className="rounded-full bg-mint-400 px-2.5 py-0.5 text-xs font-bold text-ink-900">사업자 확인됨</span> : null}
                        {foodOk.has(a.operatorId) ? <span className="rounded-full bg-mint-400 px-2.5 py-0.5 text-xs font-bold text-ink-900">영업신고 확인됨</span> : null}
                      </p>
                    ) : null}
                    {history?.get(a.operatorId) ? <CumulativeSummaryView summary={history.get(a.operatorId)!} compact /> : null}
                    <dl className="grid gap-2 text-sm">
                      <div>
                        <dt className="text-xs font-semibold text-ink-600">콘텐츠</dt>
                        <dd className="font-semibold text-ink-900">
                          {CONTENT_TYPE_LABEL[a.contentType]} · {a.title}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs font-semibold text-ink-600">소개</dt>
                        <dd className="whitespace-pre-line leading-relaxed text-ink-800">{a.intro}</dd>
                      </div>
                      <div>
                        <dt className="text-xs font-semibold text-ink-600">운영 계획</dt>
                        <dd className="whitespace-pre-line leading-relaxed text-ink-800">{a.plan}</dd>
                      </div>
                      {a.operator.operatorProfile?.bio ? (
                        <div>
                          <dt className="text-xs font-semibold text-ink-600">운영자 소개</dt>
                          <dd className="leading-relaxed text-ink-800">{a.operator.operatorProfile.bio}</dd>
                        </div>
                      ) : null}
                    </dl>
                    <p className="text-xs text-ink-600">
                      {formatKstDate(a.createdAt)} 지원 · 운영 규칙 사전 동의함
                      {a.portfolioUrl ? (
                        <>
                          {' · '}
                          <a href={a.portfolioUrl} target="_blank" rel="noopener noreferrer nofollow ugc" className="link">
                            포트폴리오<span className="sr-only"> (새 창)</span>
                          </a>
                        </>
                      ) : null}
                    </p>
                    <DecisionForms slotId={id} applicationId={a.id} canAccept={slot.status === 'REVIEWING'} applicantName={name} />
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      ) : null}

      {ran ? (
        <section aria-labelledby="after-title" className="mb-6 grid gap-3">
          <h2 id="after-title" className="section-title">
            운영 후 마무리
          </h2>
          {theirReview ? (
            <div className="card">
              <p className="text-sm font-semibold text-ink-900">운영자가 남긴 리뷰</p>
              <p className="mt-1 flex items-center gap-2 text-sm">
                <Stars value={theirReview.rating} /> {theirReview.isSample ? <SampleBadge /> : null}
              </p>
              <p className="mt-1 text-sm leading-relaxed text-ink-800">{theirReview.comment}</p>
            </div>
          ) : null}
          {myReview ? (
            <div className="card">
              <p className="text-sm font-semibold text-ink-900">내가 남긴 리뷰</p>
              <p className="mt-1 flex items-center gap-2 text-sm">
                <Stars value={myReview.rating} /> {myReview.isSample ? <SampleBadge /> : null}
              </p>
              <p className="mt-1 text-sm leading-relaxed text-ink-800">{myReview.comment}</p>
            </div>
          ) : accepted ? (
            <div className="card">
              <ReviewForm action={reviewAction.bind(null, id, 'PLACE_TO_OPERATOR')} targetLabel={accepted.operator.operatorProfile?.displayName ?? accepted.operator.name} />
            </div>
          ) : null}
          {slot.feeType === 'REVENUE_SHARE' ? (
            <div className="card grid gap-3">
              <div>
                <h3 className="text-base font-bold text-ink-900">수익 배분</h3>
                <p className="text-[13px] text-ink-600">{shareDetail(slot.sharePct ?? 0)}</p>
              </div>
              {slot.settlement?.salesAmount != null ? (
                <RevenueSplitView
                  salesAmount={slot.settlement.salesAmount}
                  placeSharePct={slot.settlement.placeSharePct ?? 0}
                  platformFeePct={slot.settlement.platformFeePct ?? 0}
                  placeShareAmount={slot.settlement.placeShareAmount ?? 0}
                  platformFeeAmount={slot.settlement.platformFeeAmount ?? 0}
                  viewer="manager"
                />
              ) : (
                <p className="empty-note">운영자의 매출 신고를 기다리고 있어요.</p>
              )}
              {slot.status === 'COMPLETED' && slot.settlement?.salesAmount != null ? <SettleForm slotId={id} free={false} /> : null}
            </div>
          ) : slot.status === 'COMPLETED' ? (
            <div className="card">
              <p className="mb-3 text-sm leading-relaxed text-ink-800">
                {slot.feeType === 'FREE' ? '무료 슬롯이에요.' : `${feeLabel(slot.feeType, slot.amount)} 정산이 끝나면 완료로 표시해요.`}
              </p>
              <SettleForm slotId={id} free={slot.feeType === 'FREE'} />
            </div>
          ) : null}
          {slot.status === 'COMPLETED' ? null : (
            <Notice>
              정산완료 · {slot.settlement?.settledAt ? formatKstDateTime(slot.settlement.settledAt) : ''}
              {slot.settlement?.memo ? ` · ${slot.settlement.memo}` : ''}
            </Notice>
          )}
        </section>
      ) : null}

      {others.length ? (
        <section aria-labelledby="other-title" className="mb-6">
          <h2 id="other-title" className="section-title mb-2">
            그 밖의 지원서
          </h2>
          <ul className="grid gap-2">
            {others.map((a) => (
              <li key={a.id} className="card flex flex-wrap items-center justify-between gap-2 !py-2.5 text-sm">
                <span className="text-ink-800">
                  {a.operator.operatorProfile?.displayName ?? a.operator.name} · {a.title}
                </span>
                <span className="chip">{APP_LABEL[a.status]}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section aria-label="그 밖의 작업" className="grid gap-2">
        {slot.status === 'REVIEWING' && slot.applyDeadline.getTime() > now.getTime() ? <SlotEventButton slotId={id} event="REOPEN" label="다시 모집하기" /> : null}
        {slot.status === 'CONFIRMED' && slot.endAt.getTime() <= now.getTime() ? <SlotEventButton slotId={id} event="COMPLETE" label="운영완료로 표시" tone="primary" /> : null}
        {(slot.status === 'RECRUITING' || slot.status === 'REVIEWING' || (slot.status === 'CONFIRMED' && slot.startAt.getTime() > now.getTime())) ? (
          <SlotEventButton slotId={id} event="CANCEL" label="이 슬롯 취소하기" tone="danger" withReason />
        ) : null}
      </section>

      <details className="mt-6 text-sm">
        <summary className="cursor-pointer py-3 text-ink-600 hover:text-ink-900">이 자리의 운영 규칙 보기</summary>
        <p className="well mt-2 whitespace-pre-line p-3 text-ink-800">{rulesText(slot.place)}</p>
      </details>
    </>
  );
}
