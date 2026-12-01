import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ColumnChart } from '@/components/charts/ColumnChart';
import { MeterRow } from '@/components/charts/Meter';
import { LeafletMap } from '@/components/map/LeafletMap';
import { Pamini } from '@/components/pamini/Pamini';
import { paminiForScore } from '@/components/pamini/svg';
import { SCORE_HEX } from '@/components/ScoreLamp';
import { DataStamp, Notice, PageHeader, won } from '@/components/ui';
import { prisma } from '@/lib/db';
import {
  industryCategory,
  LIVE_MIN_SAMPLES,
  SCORE_BAND_LABEL,
  SCORE_CATEGORIES,
  scoreBand,
  WEIGHT_GAP,
  WEIGHT_SUPPLY,
  type ScoreBand,
  type ScoreCategory,
  type ScoreComponents,
} from '@/lib/domain/score';
import { getDataStamp } from '@/lib/services/queries';

type Params = Promise<{ trdarCd: string }>;
type SP = Promise<{ cat?: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { trdarCd } = await params;
  const a = /^\d{5,10}$/.test(trdarCd) ? await prisma.tradeArea.findUnique({ where: { trdarCd }, select: { name: true, guName: true } }) : null;
  return { title: a ? `${a.name} 야간 입지 점수` : '상권을 찾을 수 없어요' };
}

const SAYS: Record<ScoreBand, string> = {
  top: '밤에 사람은 많은데 불 켜진 곳이 부족해. 여기 오늘 밤 딱이야!',
  high: '가능성이 꽤 높아. 어떤 콘텐츠가 어울릴지 살펴봐!',
  mid: '나쁘지 않아. 업종을 바꿔서도 한번 봐 줘.',
  low: '여긴 밤이 이미 꽉 찼거나 조용한 곳이야.',
};

const pct = (v: number) => `${(v * 100).toFixed(1)}%`;
const n = (v: number) => v.toLocaleString('ko-KR');

export default async function ScoreDetailPage({ params, searchParams }: { params: Params; searchParams: SP }) {
  const { trdarCd } = await params;
  const sp = await searchParams;
  if (!/^\d{5,10}$/.test(trdarCd)) notFound();
  const category: ScoreCategory = SCORE_CATEGORIES.some((c) => c.key === sp.cat) ? (sp.cat as ScoreCategory) : 'ALL';

  const [area, row, stamp] = await Promise.all([
    prisma.tradeArea.findUnique({ where: { trdarCd } }),
    prisma.nightScore.findUnique({ where: { trdarCd_category: { trdarCd, category } } }),
    getDataStamp(),
  ]);
  if (!area) notFound();

  const back = { href: `/score?gu=${encodeURIComponent(area.guName)}${category !== 'ALL' ? `&cat=${category}` : ''}`, label: `${area.guName} 점수 지도` };

  if (!row) {
    return (
      <>
        <PageHeader title={area.name} desc={`${area.guName} ${area.dongName} · ${area.typeName}`} back={back} />
        <Notice tone="warn">이 상권은 유동인구 데이터가 제공되지 않아 점수를 계산하지 못했어요.</Notice>
        <DataStamp stamp={stamp} show={['quarterly']} className="mt-4" />
      </>
    );
  }

  const c = row.components as unknown as ScoreComponents;
  const band = scoreBand(row.score);
  const { glow, expression } = paminiForScore(row.score);
  const catInfo = SCORE_CATEGORIES.find((x) => x.key === category)!;

  // 시간대별 비중 비교 차트용 원자료
  const [flpop, sales] = await Promise.all([
    prisma.tradeAreaFlpop.findFirst({ where: { trdarCd, quarter: row.quarter } }),
    prisma.tradeAreaSales.findMany({ where: { trdarCd, quarter: row.quarter } }),
  ]);
  const inCat = sales.filter((s) => category === 'ALL' || industryCategory(s.industryCd) === category);
  const sumAmt = (k: 'amt0006' | 'amt0611' | 'amt1114' | 'amt1417' | 'amt1721' | 'amt2124') => inCat.reduce((t, s) => t + s[k], 0);
  const amtBands = [sumAmt('amt0006'), sumAmt('amt0611'), sumAmt('amt1114'), sumAmt('amt1417'), sumAmt('amt1721'), sumAmt('amt2124')];
  const amtTotal = amtBands.reduce((a, b) => a + b, 0);
  const popBands = flpop ? [flpop.tz0006, flpop.tz0611, flpop.tz1114, flpop.tz1417, flpop.tz1721, flpop.tz2124] : [];
  const popTotal = popBands.reduce((a, b) => a + b, 0);
  const share = (arr: number[], total: number) => arr.map((v) => (total > 0 ? Math.round((v / total) * 1000) / 10 : null));

  return (
    <>
      <PageHeader title={area.name} desc={`${area.guName} ${area.dongName} · ${area.typeName} · 면적 ${n(Math.round(area.areaSqm))}㎡`} back={back} />

      <nav aria-label="업종 선택" className="segment mb-4">
        {SCORE_CATEGORIES.map((x) => (
          <Link
            key={x.key}
            href={`/score/${trdarCd}${x.key === 'ALL' ? '' : `?cat=${x.key}`}`}
            aria-current={x.key === category ? 'page' : undefined}
            className="segment-item"
          >
            {x.label}
          </Link>
        ))}
      </nav>

      <section aria-labelledby="score-title" className="card flex items-center gap-4">
        <div className="relative grid h-[116px] w-[116px] shrink-0 place-items-center">
          {/* 점수만큼 채워지는 링(장식): 같은 값이 옆에 숫자로 적혀 있다 */}
          <div aria-hidden className="score-ring absolute inset-0" style={{ ['--ring' as string]: Math.round(row.score), ['--ring-color' as string]: SCORE_HEX[band] }} />
          <Pamini expression={expression} glow={glow} size={78} motion={band === 'top' ? 'bounce' : 'none'} label={`불빛 밝기 ${glow}단계의 파민이`} />
        </div>
        <div className="relative min-w-0">
          <h2 id="score-title" className="text-sm font-semibold text-ink-600">
            야간 입지 점수 · {catInfo.label}
          </h2>
          <p className="flex flex-wrap items-baseline gap-x-2">
            <span className="whitespace-nowrap">
              <span className="text-[56px] font-extrabold leading-none tabular-nums tracking-tight text-ink-900">{row.score.toFixed(0)}</span>
              <span className="ml-1 text-sm text-ink-600">/ 100</span>
            </span>
            <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-sm font-bold text-ink-900">
              <span aria-hidden className="inline-block h-3 w-3 rounded-full" style={{ background: SCORE_HEX[band] }} />
              {SCORE_BAND_LABEL[band]}
            </span>
          </p>
          <p className="mt-1 text-base leading-snug text-ink-800">“{SAYS[band]}”</p>
        </div>
      </section>

      {c.flags.noSales ? (
        <Notice tone="warn" className="mt-3">
          {catInfo.label} 매출 데이터가 없는 상권이에요. 공급 부족과 소비 격차는 중립값(50)으로 계산했어요.
        </Notice>
      ) : c.flags.lowSample ? (
        <Notice tone="warn" className="mt-3">
          표본 점포가 {c.supply.stores}개뿐이라 참고용으로만 봐 주세요.
        </Notice>
      ) : null}

      <section aria-labelledby="why-title" className="mt-6">
        <h2 id="why-title" className="section-title mb-2">
          왜 이 점수인가요
        </h2>
        <div className="card divide-y divide-tint/10">
          <MeterRow label="야간 수요" value={c.demand.pct} figure={`${c.demand.pct.toFixed(0)}점`}>
            17~24시 유동인구 <strong className="text-ink-800">{n(c.demand.nightPop)}명</strong> · {n(c.demand.densityPerHa)}명/ha
          </MeterRow>
          <MeterRow label="야간 공급 부족" value={c.supply.pct} figure={`${c.supply.pct.toFixed(0)}점`}>
            {c.flags.noSales ? (
              <>매출 데이터가 없어 중립값(50)</>
            ) : (
              <>
                밤에 여는 점포(환산) <strong className="text-ink-800">{c.supply.nightStores.toFixed(1)}개</strong> · 1만 명당 {c.supply.per10k.toFixed(2)}개
              </>
            )}
          </MeterRow>
          <MeterRow label="야간 소비 격차" value={c.gap.pct} figure={`${c.gap.pct.toFixed(0)}점`}>
            {c.gap.nightSalesShare == null ? (
              <>매출 데이터가 없어 중립값(50)</>
            ) : (
              <>
                야간 비중: 유동인구 {pct(c.demand.nightPopShare)} − 매출 {pct(c.gap.nightSalesShare)} ={' '}
                <strong className="text-ink-800">
                  {c.gap.diff >= 0 ? '+' : ''}
                  {(c.gap.diff * 100).toFixed(1)}%p
                </strong>
              </>
            )}
          </MeterRow>
        </div>

        <details className="card mt-3 !p-0 text-sm">
          <summary className="flex min-h-12 cursor-pointer items-center justify-between px-4 font-semibold text-ink-800">
            <span>계산식 보기</span>
            <span className="tabular-nums text-ink-600">
              √({c.demand.pct.toFixed(0)} × {c.shortage.toFixed(0)}) {row.liveAdj ? `${row.liveAdj > 0 ? '+' : '−'} ${Math.abs(row.liveAdj)} ` : ''}= {row.score.toFixed(1)}
            </span>
          </summary>
          <dl className="grid gap-2 border-t border-tint/8 p-4">
            <div className="flex items-baseline justify-between gap-3">
              <dt className="text-ink-700">
                부족 = {WEIGHT_SUPPLY}×공급 부족 + {WEIGHT_GAP}×소비 격차
              </dt>
              <dd className="font-bold tabular-nums text-ink-900">{c.shortage.toFixed(1)}</dd>
            </div>
            <div className="flex items-baseline justify-between gap-3">
              <dt className="text-ink-700">기본 점수 = √(수요 × 부족)</dt>
              <dd className="font-bold tabular-nums text-ink-900">{c.base.toFixed(1)}</dd>
            </div>
            <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
              <dt className="text-ink-700">실시간 보정 (−10~+10)</dt>
              <dd className="font-bold tabular-nums text-ink-900">
                {row.liveAdj > 0 ? '+' : ''}
                {row.liveAdj}
              </dd>
              <dd className="print-muted w-full text-[13px] text-ink-600">
                {c.live == null
                  ? '1km 안에 실시간 장소가 없어 보정하지 않았어요.'
                  : c.live.applied
                    ? `“${c.live.hotspotName}”(${n(c.live.distanceM)}m)의 야간 스냅샷 ${c.live.samples}개 기준. 붐비는데 결제가 한산할수록 +예요.`
                    : `“${c.live.hotspotName}”(${n(c.live.distanceM)}m)의 야간 스냅샷이 ${c.live.samples}개라 아직 보정 전이에요(기준 ${LIVE_MIN_SAMPLES}개).`}
              </dd>
            </div>
            <div className="flex items-baseline justify-between gap-3 border-t border-tint/10 pt-2">
              <dt className="font-semibold text-ink-900">최종 점수</dt>
              <dd className="text-lg font-extrabold tabular-nums text-ink-900">{row.score.toFixed(1)}</dd>
            </div>
            <p className="text-xs text-ink-500">각 점수는 서울 전체 상권 안에서의 백분위예요. 수요와 부족이 둘 다 높아야 점수가 높아요.</p>
          </dl>
        </details>
      </section>

      {popTotal > 0 ? (
        <section className="mt-6" aria-label="시간대별 비중">
          <ColumnChart
            title="시간대별 사람과 매출"
            summary={`하루 전체에서 차지하는 비중(%). 구간 길이가 달라 시간당 값은 아니에요.${amtTotal > 0 ? '' : ' 매출 데이터가 없어 유동인구만 표시해요.'}`}
            categories={['0~6시', '6~11시', '11~14시', '14~17시', '17~21시', '21~24시']}
            series={[
              { name: '유동인구 비중', color: 'var(--chart-b)', values: share(popBands, popTotal) },
              ...(amtTotal > 0 ? [{ name: `매출 비중(${catInfo.label})`, color: 'var(--chart-a)', values: share(amtBands, amtTotal) }] : []),
            ]}
            unit="%"
            valueFormat="decimal"
            labelEvery={1}
          />
        </section>
      ) : null}

      {c.topNightIndustries.length ? (
        <section aria-labelledby="ind-title" className="mt-6">
          <h2 id="ind-title" className="section-title mb-2">
            밤에 매출이 큰 업종
          </h2>
          <div className="card overflow-x-auto">
            <table className="table-plain">
              <caption className="sr-only">야간 매출 상위 업종</caption>
              <thead>
                <tr>
                  <th scope="col">업종</th>
                  <th scope="col" className="text-right">야간 추정매출(분기)</th>
                  <th scope="col" className="text-right">야간 비중</th>
                </tr>
              </thead>
              <tbody>
                {c.topNightIndustries.map((i) => (
                  <tr key={i.name}>
                    <th scope="row" className="!border-tint/8 font-medium text-ink-900">{i.name}</th>
                    <td className="text-right tabular-nums">{won(i.nightAmount)}</td>
                    <td className="text-right tabular-nums">{pct(i.nightShare)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}

      <section aria-labelledby="loc-title" className="mt-6">
        <h2 id="loc-title" className="section-title mb-2">
          위치
        </h2>
        <LeafletMap
          ariaLabel={`${area.name} 상권 위치`}
          circles={[{ id: area.trdarCd, lat: area.lat, lng: area.lng, radiusM: Math.max(60, Math.sqrt(area.areaSqm / Math.PI)), color: SCORE_HEX[band], title: area.name, lines: [`점수 ${row.score.toFixed(0)}점`] }]}
          center={[area.lat, area.lng]}
          zoom={15}
          height={240}
        />
      </section>

      <div className="mt-6 flex flex-wrap gap-2">
        <Link href={`/slots?gu=${encodeURIComponent(area.guName)}`} className="btn btn-primary">
          {area.guName}의 모집 중인 자리 보기
        </Link>
        <Link href="/about#score" className="btn btn-secondary">
          산식과 한계 자세히
        </Link>
      </div>
      <DataStamp stamp={stamp} show={['quarterly', 'realtime']} className="mt-4" />
    </>
  );
}
