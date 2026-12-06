import type { Metadata } from 'next';
import Link from 'next/link';
import { ColumnChart } from '@/components/charts/ColumnChart';
import { StatTile } from '@/components/charts/Meter';
import { CumulativeSummaryView } from '@/components/OutcomeSummaryView';
import { PrintButton } from '@/components/PrintButton';
import { DataStamp, Notice, PageHeader, SampleBadge, won } from '@/components/ui';
import { requireOwnedPlace } from '@/lib/auth/manage';
import { CONTENT_TYPE_LABEL } from '@/lib/domain/content-types';
import { MIN_DAYS_FOR_CLAIM } from '@/lib/domain/report';
import { loadPlaceReport, reportDays } from '@/lib/services/manage';
import { formatKstDate, formatKstStamp, quarterLabel } from '@/lib/time';

export const metadata: Metadata = { title: '효과 리포트' };

const n0 = (v: number | null) => (v == null ? '–' : Math.round(v).toLocaleString('ko-KR'));
const signed = (v: number | null) => (v == null ? '비교 불가' : `${v > 0 ? '+' : ''}${v}%`);
const DOW = ['일', '월', '화', '수', '목', '금', '토'];

export default async function ReportPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ days?: string; demo?: string }> }) {
  const { id } = await params;
  const sp = await searchParams;
  const { place } = await requireOwnedPlace(id, `/manage/places/${id}/report`);
  const days = reportDays(sp.days);
  const demo = sp.demo === '1';
  const now = new Date();
  const { since, hotspot, slots, stamp, liveCount, demoCount, runBy, byType, nightly, opDates, cmp, enough, quarter, area, flpop, sales, nightSales, living } = await loadPlaceReport(place, days, demo, now);

  const cats = nightly.map((d) => `${Number(d.date.slice(5, 7))}/${Number(d.date.slice(8, 10))}(${DOW[d.dow]})`);
  const split = (pick: (d: (typeof nightly)[number]) => number | null) => [
    { name: '콘텐츠 운영일', color: 'var(--chart-a)', values: nightly.map((d) => (opDates.has(d.date) ? pick(d) : null)) },
    { name: '비운영일', color: 'var(--chart-b)', values: nightly.map((d) => (opDates.has(d.date) ? null : pick(d))) },
  ];
  const link = (over: { days?: number; demo?: boolean }) => {
    const d = over.days ?? days;
    const dm = over.demo ?? demo;
    const q = [d !== 28 ? `days=${d}` : '', dm ? 'demo=1' : ''].filter(Boolean).join('&');
    return `/manage/places/${id}/report${q ? `?${q}` : ''}`;
  };
  const sampleTag = demo ? <SampleBadge label="예시" className="ml-1.5" /> : null;

  return (
    <>
      <PageHeader
        title="효과 리포트"
        desc={
          <>
            {place.name} · 최근 {days}일 ({formatKstDate(since)}~{formatKstDate(now)}) · 야간 17~24시 기준
          </>
        }
        back={{ href: `/manage/places/${id}`, label: place.name }}
        action={<PrintButton />}
      />

      <nav aria-label="기간" className="segment no-print mb-4">
        {[14, 28, 56].map((d) => (
          <Link key={d} href={link({ days: d })} aria-current={d === days ? 'page' : undefined} className="segment-item">
            최근 {d}일
          </Link>
        ))}
      </nav>

      {demo ? (
        <Notice tone="sample" className="mb-4">
          <p className="font-bold">예시 시계열로 보는 중이에요. 아래 인구·결제 수치는 실제 수집값이 아니에요.</p>
          <p className="mt-1">
            리포트 화면의 모양을 미리 보기 위해 무작위로 만든 합성 값이에요. 운영일과 비운영일의 차이에는 아무 의미가 없으니 판단에 쓰지 마세요.{' '}
            <Link href={link({ demo: false })} className="link no-print">
              실제 수집값으로 보기
            </Link>
          </p>
        </Notice>
      ) : null}

      {!place.hotspotCd ? (
        <Notice tone="warn" className="mb-4">
          이 자리에서 1.2km 안에 서울 실시간 도시데이터 장소(주요 121곳)가 없어서, 운영일과 비운영일의 실시간 지표를 비교할 수 없어요. 아래의 운영 기록과 분기 참고 지표만 제공해요.
        </Notice>
      ) : (
        <>
          <p className="print-muted mb-3 text-sm leading-relaxed text-ink-700">
            실시간 장소 <strong className="text-ink-900 print-dark-text">“{hotspot?.name ?? place.hotspotCd}”</strong>의 스냅샷을 날짜별 야간 평균으로 묶어 비교했어요. 실시간 API는 과거 값을 주지 않아서, 수집기가 직접 쌓은 기록만 써요.
            {!demo ? ` 이 기간에 쌓인 실제 스냅샷은 ${liveCount.toLocaleString('ko-KR')}개(야간 ${nightly.length}일)예요.` : ''}
          </p>

          {!demo && !enough ? (
            <Notice tone="warn" className="mb-4">
              <p className="font-semibold">아직 비교하기에는 수집 기간이 짧아요.</p>
              <p className="mt-1">
                운영일 {cmp.op.days}일, 비운영일 {cmp.nonOp.days}일의 야간 기록이 있어요. 양쪽 모두 {MIN_DAYS_FOR_CLAIM}일 이상 쌓이면 의미 있는 비교가 돼요. 수집기를 계속 켜 두면 자동으로 채워져요.
              </p>
              {demoCount > 0 ? (
                <p className="no-print mt-2">
                  <Link href={link({ demo: true })} className="link">
                    예시 시계열로 화면 미리 보기 (실제 값 아님)
                  </Link>
                </p>
              ) : null}
            </Notice>
          ) : null}

          {nightly.length > 0 ? (
            <>
              <section aria-labelledby="kpi-title" className="mb-5">
                <h2 id="kpi-title" className="section-title print-dark-text mb-2">
                  운영일과 비운영일 비교 {sampleTag}
                </h2>
                <div className="grid gap-3 print:grid-cols-3">
                  <StatTile
                    label="야간 평균 인구 (운영일)"
                    value={`${n0(cmp.op.avgPop)}명`}
                    sub={
                      <>
                        비운영일 {n0(cmp.nonOp.avgPop)}명 대비 <strong className="text-ink-900 print-dark-text">{signed(cmp.diffPct.pop)}</strong>
                      </>
                    }
                  />
                  <StatTile
                    label="야간 평균 결제 건수 (운영일)"
                    value={`${n0(cmp.op.avgPayCnt)}건`}
                    sub={
                      <>
                        비운영일 {n0(cmp.nonOp.avgPayCnt)}건 대비 <strong className="text-ink-900 print-dark-text">{signed(cmp.diffPct.payCnt)}</strong>
                      </>
                    }
                  />
                  <StatTile
                    label="야간 평균 결제 금액 (운영일)"
                    value={cmp.op.avgPayAmt == null ? '–' : won(Math.round(cmp.op.avgPayAmt))}
                    sub={
                      <>
                        비운영일 {cmp.nonOp.avgPayAmt == null ? '–' : won(Math.round(cmp.nonOp.avgPayAmt))} 대비 <strong className="text-ink-900 print-dark-text">{signed(cmp.diffPct.payAmt)}</strong>
                      </>
                    }
                  />
                </div>
                <p className="print-muted mt-2 text-xs leading-relaxed text-ink-600">
                  운영일 {cmp.op.days}일 · 비운영일 {cmp.nonOp.days}일.
                  {cmp.sameDowPopDiffPct != null ? ` 같은 요일끼리만 비교하면 인구는 ${signed(cmp.sameDowPopDiffPct)} (${cmp.sameDowPairs}일 기준).` : ''} 인구는 실시간 인구 추정 범위의 중간값, 결제는 신한카드 내국인 결제(스냅샷 시점의 최근 집계)예요.
                </p>
              </section>

              <div className="grid gap-4">
                <ColumnChart title={`날짜별 야간 평균 인구${demo ? ' (예시)' : ''}`} summary="17~24시 스냅샷의 인구 추정 중간값 평균이에요. 콘텐츠를 운영한 날과 아닌 날을 색으로 나눴어요." categories={cats} series={split((d) => Math.round(d.avgPop))} layout="single" unit="명" />
                <ColumnChart title={`날짜별 야간 평균 결제 건수${demo ? ' (예시)' : ''}`} summary="17~24시 스냅샷의 신한카드 결제 건수 평균이에요. 인구와 단위가 달라 차트를 따로 그렸어요." categories={cats} series={split((d) => (d.avgPayCnt == null ? null : Math.round(d.avgPayCnt * 10) / 10))} layout="single" unit="건" />
              </div>

              <ul className="print-muted mt-3 list-disc space-y-1 pl-5 text-xs leading-relaxed text-ink-600">
                {cmp.caveats.map((c) => (
                  <li key={c}>{c}</li>
                ))}
                <li>실시간 장소는 거점보다 넓은 구역이라, 거점 한 곳의 변화가 그대로 드러나지 않을 수 있어요.</li>
              </ul>
            </>
          ) : !demo ? null : (
            <Notice className="mb-4">이 기간에는 예시 시계열이 없어요.</Notice>
          )}
        </>
      )}

      {/* 서울 생활인구(행정동별): 실시간 장소가 없는 거점도 운영일과 비운영일을 비교할 수 있다 */}
      {living && living.nightly.length > 0 ? (
        <section aria-labelledby="living-title" className="mt-6">
          <h2 id="living-title" className="section-title print-dark-text mb-1 flex flex-wrap items-center gap-2">
            생활인구로 본 운영일과 비운영일 {living.mode === 'SAMPLE' ? <SampleBadge label="샘플" /> : null}
          </h2>
          <p className="print-muted mb-2 text-xs leading-relaxed text-ink-600">
            {living.dong.guName} {living.dong.dongName} · 야간 17~24시 · 운영일 {living.cmp.op.days}일 · 비운영일 {living.cmp.nonOp.days}일{living.lastDate ? ` · ${living.lastDate.slice(5).replace('-', '.')}까지의 자료` : ''}
          </p>
          {!living.enough ? (
            <Notice className="mb-3">운영일과 비운영일이 각각 {MIN_DAYS_FOR_CLAIM}일 이상 쌓이면 의미 있는 비교가 돼요. 생활인구는 닷새쯤 늦게 올라와요.</Notice>
          ) : null}
          <div className="grid gap-3 print:grid-cols-2">
            <StatTile
              label="야간 평균 생활인구 (운영일)"
              value={`${n0(living.cmp.op.avgPop)}명`}
              sub={
                <>
                  비운영일 {n0(living.cmp.nonOp.avgPop)}명 대비 <strong className="text-ink-900 print-dark-text">{signed(living.cmp.diffPct.pop)}</strong>
                </>
              }
            />
            <StatTile
              label="20~30대 비중 (운영일)"
              value={living.share2030.op == null ? '–' : `${living.share2030.op}%`}
              sub={<>비운영일 {living.share2030.nonOp == null ? '–' : `${living.share2030.nonOp}%`}</>}
            />
          </div>
          {living.cmp.sameDowPopDiffPct != null ? (
            <p className="print-muted mt-2 text-xs leading-relaxed text-ink-600">
              같은 요일끼리만 비교하면 {signed(living.cmp.sameDowPopDiffPct)} ({living.cmp.sameDowPairs}일 기준).
            </p>
          ) : null}
          <div className="mt-3">
            <ColumnChart
              title="날짜별 야간 평균 생활인구"
              summary="17~24시 생활인구의 평균이에요. 콘텐츠를 운영한 날과 아닌 날을 색으로 나눴어요."
              categories={living.nightly.map((d) => `${Number(d.date.slice(5, 7))}/${Number(d.date.slice(8, 10))}(${DOW[d.dow]})`)}
              series={[
                { name: '콘텐츠 운영일', color: 'var(--chart-a)', values: living.nightly.map((d) => (opDates.has(d.date) ? d.avgPop : null)) },
                { name: '비운영일', color: 'var(--chart-b)', values: living.nightly.map((d) => (opDates.has(d.date) ? null : d.avgPop)) },
              ]}
              layout="single"
              unit="명"
            />
          </div>
          <ul className="print-muted mt-3 list-disc space-y-1 pl-5 text-xs leading-relaxed text-ink-600">
            <li>행정동 단위의 값이라 거점 한 곳의 변화가 그대로 드러나지 않을 수 있어요.</li>
            <li>날씨·행사 등 다른 요인의 영향을 분리하지 않은 단순 비교예요.</li>
            <li>출처: 서울특별시·KT, 서울시 통신데이터(서울 열린데이터광장, 행정동별 서울 생활인구).</li>
          </ul>
        </section>
      ) : null}

      <section aria-labelledby="log-title" className="mt-6">
        <h2 id="log-title" className="section-title print-dark-text mb-2">
          콘텐츠 운영 기록 <span className="text-sm font-semibold text-ink-600">{slots.length}회</span>
        </h2>
        {slots.length === 0 ? (
          <p className="empty-note">이 기간에 운영한 콘텐츠가 없어요.</p>
        ) : (
          <div className="card overflow-x-auto" role="region" aria-label="콘텐츠 운영 기록 표" tabIndex={0}>
            {/* 열이 많아 좁은 화면에서는 가로로 넘긴다. 키보드로도 넘길 수 있게 초점을 받는다. */}
            <table className="table-plain">
              <caption className="sr-only">기간 내 콘텐츠 운영 기록</caption>
              <thead>
                <tr>
                  <th scope="col">날짜</th>
                  <th scope="col">콘텐츠</th>
                  <th scope="col" className="whitespace-nowrap text-right">현장 인원</th>
                  <th scope="col" className="whitespace-nowrap text-right">방문 확인</th>
                </tr>
              </thead>
              <tbody>
                {slots.map((s) => {
                  const a = s.applications[0];
                  const run = runBy.get(s.id);
                  return (
                    <tr key={s.id}>
                      <td className="whitespace-nowrap">{formatKstDate(s.startAt)}</td>
                      <td>
                        {a?.title ?? s.title}
                        {s.isSample ? <SampleBadge className="ml-1.5" label="예시" /> : null}
                        {a ? (
                          <span className="print-muted block text-xs text-ink-600">
                            {CONTENT_TYPE_LABEL[a.contentType]} · {a.operator.operatorProfile?.displayName ?? a.operator.name}
                          </span>
                        ) : null}
                      </td>
                      <td className="whitespace-nowrap text-right tabular-nums">{run?.headcount == null ? '–' : `${run.headcount.toLocaleString('ko-KR')}명`}</td>
                      <td className="whitespace-nowrap text-right tabular-nums">
                        {run ? `${run.checkins.toLocaleString('ko-KR')}건` : '–'}
                        {run?.needsCheck ? <span className="ml-1 text-xs font-semibold text-danger">확인 필요</span> : null}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {byType.length ? (
        <section aria-labelledby="type-title" className="mt-6">
          <h2 id="type-title" className="section-title print-dark-text mb-1 flex flex-wrap items-center gap-2">
            콘텐츠 유형별 성과 {place.isSample ? <SampleBadge label="예시" /> : null}
          </h2>
          <p className="print-muted mb-3 text-[13px] leading-relaxed text-ink-600">
            현장 인원은 호스트가 적은 값, 응답은 QR을 찍은 시민이 고른 값이에요. 현장 기록이 없거나 방문 확인이 현장 인원보다 많은 운영의 응답은 넣지 않았어요.
          </p>
          <ul className="grid gap-3">
            {byType.map((t) => (
              <li key={t.contentType} className="card grid gap-2">
                <p className="print-dark-text text-base font-bold text-ink-900">{CONTENT_TYPE_LABEL[t.contentType]}</p>
                <CumulativeSummaryView summary={t.summary} compact />
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {area && flpop ? (
        <section aria-labelledby="q-title" className="mt-6">
          <h2 id="q-title" className="section-title print-dark-text mb-2">
            분기 참고 지표 · {area.name} 상권
          </h2>
          <div className="grid gap-3 print:grid-cols-3">
            <StatTile label={`야간 유동인구 (${quarterLabel(quarter!)})`} value={`${n0(flpop.tz1721 + flpop.tz2124)}명`} sub={`전체의 ${(((flpop.tz1721 + flpop.tz2124) / flpop.total) * 100).toFixed(1)}%`} />
            <StatTile label="야간 추정매출 (분기)" value={won(Math.round(nightSales))} sub={sales?._sum.amount ? `전체 매출의 ${((nightSales / sales._sum.amount) * 100).toFixed(1)}%` : undefined} />
            <StatTile label="상권 면적" value={`${n0(area.areaSqm)}㎡`} sub={`${area.guName} ${area.dongName}`} />
          </div>
          <p className="print-muted mt-2 text-xs leading-relaxed text-ink-600">분기 데이터는 날짜별로 나뉘지 않아서 운영일과 비운영일을 구분할 수 없어요. 상권의 규모를 가늠하는 참고 지표로만 봐 주세요.</p>
        </section>
      ) : null}

      <DataStamp stamp={stamp} show={['quarterly', 'realtime']} className="mt-6" />
      <p className="print-muted mt-1 text-xs text-ink-500">리포트 생성 {formatKstStamp(now)} · 서울야경(서울시 공식 서비스 아님)</p>
    </>
  );
}
