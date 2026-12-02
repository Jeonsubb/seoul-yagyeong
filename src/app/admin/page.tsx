import type { Metadata } from 'next';
import Link from 'next/link';
import { AccountBar } from '@/components/AccountBar';
import { AbuseHandleForm, UserStatusButton, VerificationReview } from '@/components/forms/AdminActions';
import { StatTile } from '@/components/charts/Meter';
import { Notice, PageHeader, SampleBadge, won } from '@/components/ui';
import { requireRole } from '@/lib/auth/guard';
import { prisma } from '@/lib/db';
import { PLATFORM_FEE_PCT } from '@/lib/domain/fees';
import { ROLE_LABEL } from '@/lib/domain/permissions';
import { env } from '@/lib/env';
import { getFlags } from '@/lib/flags';
import { getDataStamp } from '@/lib/services/queries';
import { formatKstDateTime, formatKstStamp, quarterLabel } from '@/lib/time';
import { VERIFICATION_KINDS } from '@/lib/domain/verification';

export const metadata: Metadata = { title: '플랫폼 관리' };

const JOB_LABEL: Record<string, string> = { QUARTERLY: '분기 데이터', REALTIME: '실시간 도시데이터', SCORE: '점수 계산', SAMPLE_LOAD: '샘플 적재' };
const RUN_LABEL: Record<string, string> = { RUNNING: '실행 중', OK: '성공', PARTIAL: '일부 실패', FAILED: '실패' };
const TARGET_LABEL: Record<string, string> = { SLOT: '슬롯', PLACE: '자리', USER: '계정', REVIEW: '리뷰' };
const USER_STATUS: Record<string, string> = { PENDING: '승인 대기', ACTIVE: '활성', SUSPENDED: '정지' };

export default async function AdminPage() {
  const user = await requireRole(['ADMIN'], '/admin');
  const flags = getFlags();
  const [pending, users, reports, handled, runs, stamp, snapCounts, lastSnap] = await Promise.all([
    prisma.user.findMany({ where: { status: 'PENDING' }, orderBy: { createdAt: 'asc' } }),
    prisma.user.findMany({ where: { status: { not: 'PENDING' } }, orderBy: { createdAt: 'desc' }, take: 40 }),
    prisma.abuseReport.findMany({ where: { status: 'OPEN' }, orderBy: { createdAt: 'asc' }, take: 30 }),
    prisma.abuseReport.count({ where: { status: { not: 'OPEN' } } }),
    prisma.collectorRun.findMany({ orderBy: { startedAt: 'desc' }, take: 12 }),
    getDataStamp(),
    prisma.hotspotSnapshot.groupBy({ by: ['source'], _count: true }),
    prisma.hotspotSnapshot.findFirst({ where: { source: 'LIVE' }, orderBy: { observedAt: 'desc' }, select: { observedAt: true } }),
  ]);
  const count = (s: string) => snapCounts.find((c) => c.source === s)?._count ?? 0;
  const lastRealtimeRun = runs.find((r) => r.job === 'REALTIME');
  const staleMin = lastSnap ? Math.round((Date.now() - lastSnap.observedAt.getTime()) / 60000) : null;

  // 신고 대상 이름 붙이기
  const placeIds = reports.filter((r) => r.targetType === 'PLACE').map((r) => r.targetId);
  const slotIds = reports.filter((r) => r.targetType === 'SLOT').map((r) => r.targetId);
  const [rPlaces, rSlots] = await Promise.all([
    prisma.place.findMany({ where: { id: { in: placeIds } }, select: { id: true, name: true } }),
    prisma.slot.findMany({ where: { id: { in: slotIds } }, select: { id: true, title: true, place: { select: { name: true } } } }),
  ]);
  // 플랫폼 수익: 정산이 끝난 수익 배분 건. 예시 운영(슬롯 또는 거점이 예시)은 실제와 섞지 않고 따로 센다.
  const settled = await prisma.settlement.findMany({
    where: { feeType: 'REVENUE_SHARE', status: 'PAID', salesAmount: { not: null } },
    select: { salesAmount: true, placeShareAmount: true, platformFeeAmount: true, slot: { select: { isSample: true, place: { select: { isSample: true } } } } },
  });
  const revenue = { real: { count: 0, sales: 0, place: 0, fee: 0 }, sample: { count: 0, sales: 0, place: 0, fee: 0 } };
  for (const st of settled) {
    const b = st.slot.isSample || st.slot.place.isSample ? revenue.sample : revenue.real;
    b.count += 1;
    b.sales += st.salesAmount ?? 0;
    b.place += st.placeShareAmount ?? 0;
    b.fee += st.platformFeeAmount ?? 0;
  }
  // 확인을 기다리는 서류(예시 데이터는 서류가 없으므로 넣지 않는다)
  const docQueue = await prisma.verification.findMany({ where: { status: 'PENDING', isSample: false }, orderBy: { updatedAt: 'asc' }, take: 30 });
  const [docPlaces, docUsers] = await Promise.all([
    prisma.place.findMany({ where: { id: { in: docQueue.map((v) => v.placeId).filter((x): x is string => !!x) } }, select: { id: true, name: true } }),
    prisma.user.findMany({ where: { id: { in: docQueue.map((v) => v.userId) } }, select: { id: true, name: true } }),
  ]);
  const targetName = (t: string, tid: string) =>
    t === 'PLACE' ? rPlaces.find((p) => p.id === tid)?.name : t === 'SLOT' ? (() => { const s = rSlots.find((x) => x.id === tid); return s ? `${s.place.name} · ${s.title}` : undefined; })() : undefined;
  const targetHref = (t: string, tid: string) => (t === 'PLACE' ? `/places/${tid}` : t === 'SLOT' ? `/slots/${tid}` : null);

  return (
    <>
      <AccountBar user={user} />
      <PageHeader title="플랫폼 관리" />

      <section aria-labelledby="doc-title" className="mb-8">
        <h2 id="doc-title" className="section-title mb-2">
          서류 확인 대기 <span className="text-sm font-semibold text-ink-600">{docQueue.length}</span>
        </h2>
        {docQueue.length === 0 ? (
          <p className="empty-note">확인을 기다리는 서류가 없어요.</p>
        ) : (
          <ul className="grid gap-3">
            {docQueue.map((v) => {
              const subject = v.placeId ? (docPlaces.find((x) => x.id === v.placeId)?.name ?? '거점') : (docUsers.find((x) => x.id === v.userId)?.name ?? '운영자');
              return (
                <li key={v.id} className="card grid gap-2.5">
                  <div>
                    <p className="text-base font-bold text-ink-900">
                      {subject} · {VERIFICATION_KINDS[v.kind].label}
                    </p>
                    <p className="text-[13px] text-ink-600">
                      {VERIFICATION_KINDS[v.kind].doc} · {formatKstDateTime(v.updatedAt)}
                    </p>
                    {v.note ? <p className="mt-1 text-sm text-ink-800">{v.note}</p> : null}
                  </div>
                  {v.fileName ? (
                    <a href={`/api/verifications/${v.id}/file`} target="_blank" rel="noopener noreferrer" className="btn btn-secondary btn-sm">
                      서류 보기<span className="sr-only"> (새 창)</span>
                    </a>
                  ) : null}
                  <VerificationReview id={v.id} subject={`${subject} ${VERIFICATION_KINDS[v.kind].label}`} />
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section aria-labelledby="pend-title" className="mb-8">
        <h2 id="pend-title" className="section-title mb-2">
          승인 대기 계정 <span className="text-sm font-semibold text-ink-600">{pending.length}</span>
        </h2>
        {pending.length === 0 ? (
          <p className="empty-note">승인을 기다리는 계정이 없어요.</p>
        ) : (
          <ul className="grid gap-2">
            {pending.map((u) => (
              <li key={u.id} className="card flex flex-wrap items-center justify-between gap-3 !py-3">
                <div className="min-w-0 text-sm">
                  <p className="flex flex-wrap items-center gap-2 text-base font-semibold text-ink-900">
                    {u.name} <span className="chip">{ROLE_LABEL[u.role]}</span>
                    {u.isSample ? <SampleBadge label="예시 계정" /> : null}
                  </p>
                  <p className="text-ink-700">{u.organization ?? '소속 미입력'}</p>
                  <p className="text-xs text-ink-500">
                    {u.email} · {formatKstDateTime(u.createdAt)} 가입
                  </p>
                </div>
                <div className="flex gap-2">
                  <UserStatusButton userId={u.id} to="ACTIVE" label="승인" name={u.name} />
                  <UserStatusButton userId={u.id} to="SUSPENDED" label="반려" name={u.name} />
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="rep-title" className="mb-8">
        <h2 id="rep-title" className="section-title mb-2">
          처리할 신고 <span className="text-sm font-semibold text-ink-600">{reports.length}</span>
          <span className="ml-2 text-xs font-normal text-ink-500">처리 완료 {handled}건</span>
        </h2>
        {reports.length === 0 ? (
          <p className="empty-note">처리할 신고가 없어요.</p>
        ) : (
          <ul className="grid gap-3">
            {reports.map((r) => {
              const href = targetHref(r.targetType, r.targetId);
              return (
                <li key={r.id} className="card grid gap-2.5">
                  <p className="flex flex-wrap items-center gap-2 text-sm">
                    <span className="chip">{TARGET_LABEL[r.targetType]}</span>
                    <strong className="text-ink-900">{r.reason}</strong>
                    <span className="text-xs text-ink-500">{formatKstDateTime(r.createdAt)}</span>
                  </p>
                  <p className="text-sm text-ink-800">
                    대상:{' '}
                    {href ? (
                      <Link href={href} className="link">
                        {targetName(r.targetType, r.targetId) ?? r.targetId}
                      </Link>
                    ) : (
                      r.targetId
                    )}
                  </p>
                  {r.detail ? <p className="whitespace-pre-line rounded-lg bg-tint/5 p-2.5 text-sm text-ink-800">{r.detail}</p> : null}
                  <AbuseHandleForm reportId={r.id} canHide={r.targetType === 'PLACE' || r.targetType === 'SLOT'} />
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section aria-labelledby="rev-title" className="mb-8">
        <h2 id="rev-title" className="section-title mb-1">
          플랫폼 수익
        </h2>
        <p className="mb-3 text-[13px] leading-relaxed text-ink-600">
          정산이 끝난 수익 배분 건의 수수료(매출의 {PLATFORM_FEE_PCT}%). 금액은 기록이에요.
        </p>
        <div className="grid grid-cols-2 gap-3">
          <StatTile label="실제 운영 · 플랫폼 수수료" value={won(revenue.real.fee)} sub={`정산 ${revenue.real.count}건 · 매출 ${won(revenue.real.sales)}`} />
          <StatTile label="실제 운영 · 거점에 돌아간 몫" value={won(revenue.real.place)} sub="거점(자리를 내준 곳)의 수익" />
        </div>
        {revenue.sample.count ? (
          <p className="mt-2 flex flex-wrap items-center gap-1.5 text-xs text-ink-600">
            <SampleBadge /> 예시 운영 {revenue.sample.count}건: 매출 {won(revenue.sample.sales)}, 거점 몫 {won(revenue.sample.place)}, 플랫폼 수수료 {won(revenue.sample.fee)}. 실제 수익이 아니에요.
          </p>
        ) : null}
      </section>

      <section aria-labelledby="data-title" className="mb-8">
        <h2 id="data-title" className="section-title mb-2">
          데이터 수집 상태
        </h2>
        {!env.hasSeoulKey ? (
          <Notice tone="sample" className="mb-3">
            SEOUL_OPENAPI_KEY가 설정되지 않아 저장된 샘플 스냅샷으로 동작 중이에요. 화면의 공공데이터는 실시간이 아니에요.
          </Notice>
        ) : staleMin != null && staleMin > 120 ? (
          <Notice tone="warn" className="mb-3">
            마지막 실시간 스냅샷이 {staleMin}분 전이에요. 수집기(collector)가 실행 중인지 확인해 주세요. 그동안 화면에는 마지막 성공 스냅샷이 “갱신 지연” 표시와 함께 쓰여요.
          </Notice>
        ) : null}
        <dl className="card grid gap-x-6 gap-y-2.5 text-sm">
          <div>
            <dt className="text-ink-600">동작 모드</dt>
            <dd className="font-semibold text-ink-900">{env.hasSeoulKey ? '실제 OpenAPI 수집' : '샘플 스냅샷'}</dd>
          </div>
          <div>
            <dt className="text-ink-600">분기 데이터</dt>
            <dd className="font-semibold text-ink-900">
              {stamp.quarterly ? `${quarterLabel(stamp.quarterly.quarter)} · ${stamp.quarterly.mode === 'LIVE' ? '실제 수집' : '샘플'} · ${formatKstStamp(new Date(stamp.quarterly.fetchedAt))}` : '없음'}
            </dd>
            {stamp.quarterly ? (
              <dd className="text-xs text-ink-500">
                상권 {stamp.quarterly.counts.areas.toLocaleString('ko-KR')} · 유동인구 {stamp.quarterly.counts.flpop.toLocaleString('ko-KR')} · 매출 {stamp.quarterly.counts.sales.toLocaleString('ko-KR')} · 점포 {stamp.quarterly.counts.stores.toLocaleString('ko-KR')}행
              </dd>
            ) : null}
          </div>
          <div>
            <dt className="text-ink-600">실시간 마지막 성공</dt>
            <dd className="font-semibold text-ink-900">
              {stamp.realtime ? `${formatKstStamp(new Date(stamp.realtime.lastSuccessAt))} · 성공 ${stamp.realtime.ok}곳 / 실패 ${stamp.realtime.failed}곳` : '없음'}
            </dd>
            {lastRealtimeRun?.message ? <dd className="text-xs text-ink-500">{lastRealtimeRun.message}</dd> : null}
          </div>
          <div>
            <dt className="text-ink-600">쌓인 스냅샷</dt>
            <dd className="font-semibold text-ink-900">실제 수집 {count('LIVE').toLocaleString('ko-KR')}개</dd>
            <dd className="text-xs text-ink-500">
              샘플 {count('SAMPLE').toLocaleString('ko-KR')}개 · 시연용 합성 {count('DEMO').toLocaleString('ko-KR')}개(리포트 미리 보기 전용)
            </dd>
          </div>
          <div>
            <dt className="text-ink-600">점수 계산</dt>
            <dd className="font-semibold text-ink-900">{stamp.scores ? `${formatKstStamp(new Date(stamp.scores.computedAt))} · 실시간 보정 적용 상권 ${stamp.scores.liveApplied}곳` : '없음'}</dd>
          </div>
          <div>
            <dt className="text-ink-600">기능 플래그</dt>
            <dd className="font-semibold text-ink-900">
              민간 공간(2단계) {flags.privateSpaces ? '켜짐' : '꺼짐'} · 음식 유형 {flags.foodContent ? '켜짐' : '꺼짐'}
            </dd>
          </div>
        </dl>
        <div className="card mt-3 overflow-x-auto">
          <table className="table-plain min-w-[600px]">
            <caption className="mb-2 text-left text-sm font-semibold text-ink-900">최근 수집 실행</caption>
            <thead>
              <tr>
                <th scope="col">작업</th>
                <th scope="col">결과</th>
                <th scope="col">시작</th>
                <th scope="col" className="whitespace-nowrap text-right">성공/실패</th>
                <th scope="col">메모</th>
              </tr>
            </thead>
            <tbody>
              {runs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="text-ink-600">
                    아직 실행 기록이 없어요.
                  </td>
                </tr>
              ) : (
                runs.map((r) => (
                  <tr key={r.id}>
                    <td className="whitespace-nowrap">{JOB_LABEL[r.job]}</td>
                    <td className={`whitespace-nowrap font-semibold ${r.status === 'OK' ? 'text-mint-600' : r.status === 'RUNNING' ? 'text-ink-700' : 'text-danger'}`}>{RUN_LABEL[r.status]}</td>
                    <td className="whitespace-nowrap">{formatKstStamp(r.startedAt)}</td>
                    <td className="whitespace-nowrap text-right tabular-nums">
                      {r.okCount}/{r.failCount}
                    </td>
                    <td className="text-ink-600">{r.message ?? ''}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section aria-labelledby="users-title">
        <h2 id="users-title" className="section-title mb-2">
          계정 <span className="text-sm font-semibold text-ink-600">최근 {users.length}개</span>
        </h2>
        <div className="card overflow-x-auto">
          <table className="table-plain min-w-[460px]">
            <caption className="sr-only">계정 목록</caption>
            <thead>
              <tr>
                <th scope="col">이름</th>
                <th scope="col">역할</th>
                <th scope="col">상태</th>
                <th scope="col">
                  <span className="sr-only">작업</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id}>
                  <td>
                    <span className="font-medium text-ink-900">{u.name}</span> {u.isSample ? <SampleBadge label="예시" /> : null}
                    <span className="block text-xs text-ink-500">{u.email}</span>
                  </td>
                  <td className="whitespace-nowrap">{ROLE_LABEL[u.role]}</td>
                  <td className={`whitespace-nowrap ${u.status === 'SUSPENDED' ? 'text-danger' : ''}`}>{USER_STATUS[u.status]}</td>
                  <td className="text-right">
                    {u.role === 'ADMIN' ? null : u.status === 'ACTIVE' ? (
                      <UserStatusButton userId={u.id} to="SUSPENDED" label="정지" name={u.name} />
                    ) : (
                      <UserStatusButton userId={u.id} to="ACTIVE" label="정지 해제" name={u.name} />
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
