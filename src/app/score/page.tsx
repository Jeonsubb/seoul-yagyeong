import type { Metadata } from 'next';
import Link from 'next/link';
import { PaminiEmpty, PaminiSays } from '@/components/pamini/PaminiSays';
import { ScoreLamp, ScoreLegend } from '@/components/ScoreLamp';
import { ScoreMap, type ScorePoint } from '@/components/ScoreMap';
import { DataStamp, PageHeader } from '@/components/ui';
import { prisma } from '@/lib/db';
import { DISTRICTS, isDistrict } from '@/lib/districts';
import { SCORE_CATEGORIES, type ScoreCategory, type ScoreComponents } from '@/lib/domain/score';
import { getDataStamp } from '@/lib/services/queries';

export const metadata: Metadata = {
  title: '야간 입지 점수',
  description: '밤 수요에 비해 열린 곳이 부족한 서울 상권을 0~100점으로 보여 줍니다.',
};

type SP = Promise<{ gu?: string; cat?: string; all?: string }>;

export default async function ScorePage({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const category: ScoreCategory = SCORE_CATEGORIES.some((c) => c.key === sp.cat) ? (sp.cat as ScoreCategory) : 'ALL';
  const gu = isDistrict(sp.gu) ? sp.gu : '';
  const includeWeak = sp.all === '1';

  const [scores, areas, stamp] = await Promise.all([
    prisma.nightScore.findMany({ where: { category }, select: { trdarCd: true, score: true, components: true } }),
    prisma.tradeArea.findMany({ where: gu ? { guName: gu } : undefined }),
    getDataStamp(),
  ]);
  const areaBy = new Map(areas.map((a) => [a.trdarCd, a]));
  const points: ScorePoint[] = [];
  for (const s of scores) {
    const a = areaBy.get(s.trdarCd);
    if (!a) continue;
    const flags = (s.components as unknown as ScoreComponents).flags;
    points.push({ cd: a.trdarCd, name: a.name, gu: a.guName, type: a.typeName, lat: a.lat, lng: a.lng, area: a.areaSqm, score: s.score, weak: flags.noSales || flags.lowSample });
  }
  const ranked = points.filter((p) => includeWeak || !p.weak).sort((a, b) => b.score - a.score);
  const top = ranked.slice(0, 20);
  const catLabel = SCORE_CATEGORIES.find((c) => c.key === category)!.label;
  return (
    <>
      <PageHeader title="야간 입지 점수" desc="밤에 사람은 많은데 열린 곳이 부족할수록 점수가 높아요." />

      <form method="get" action="/score" className="card mb-4 grid gap-3 sm:grid-cols-[1fr_1fr_auto]" aria-label="점수 필터">
        <div>
          <label htmlFor="f-gu" className="label">
            자치구
          </label>
          <select id="f-gu" name="gu" defaultValue={gu} className="input">
            <option value="">서울 전체</option>
            {DISTRICTS.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="f-cat" className="label">
            업종
          </label>
          <select id="f-cat" name="cat" defaultValue={category} className="input">
            {SCORE_CATEGORIES.map((c) => (
              <option key={c.key} value={c.key}>
                {c.label}
              </option>
            ))}
          </select>
        </div>
        <div className="flex items-end">
          <button type="submit" className="btn btn-primary w-full">
            적용
          </button>
        </div>
        <label className="flex items-center gap-2 text-sm text-ink-700 sm:col-span-3">
          <input type="checkbox" name="all" value="1" defaultChecked={includeWeak} className="h-4 w-4 accent-accent" />
          표본이 적은 상권도 순위에 포함
        </label>
      </form>

      {points.length === 0 ? (
        <PaminiEmpty title="아직 점수 데이터가 없어요">
          <p>수집기가 상권 데이터를 가져오면 여기에 지도가 켜져요.</p>
        </PaminiEmpty>
      ) : (
        <>
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm text-ink-700">
              <strong className="text-ink-900">{gu || '서울 전체'}</strong> · {catLabel} · 상권 {points.length.toLocaleString('ko-KR')}곳
            </p>
            <ScoreLegend />
          </div>
          <ScoreMap points={points} category={category} />
          <p className="mt-1.5 text-xs text-ink-500">원은 상권의 중심과 면적으로 그린 근사 표시예요. 누르면 근거가 나와요.</p>

          <section aria-labelledby="top-title" className="mt-6">
            <h2 id="top-title" className="section-title mb-1">
              점수가 높은 상권 {top.length}곳
            </h2>
            {top[0] ? (
              <PaminiSays expression="excited" size={60} className="mb-3">
                {gu || '서울'}에서는 <strong className="text-accent">{top[0].name}</strong> 쪽이 제일 눈에 띄어!
              </PaminiSays>
            ) : null}
            <ol className="grid gap-2">
              {top.map((p, i) => (
                <li key={p.cd}>
                  <Link href={`/score/${p.cd}?cat=${category}`} className="card flex items-center justify-between gap-3 !py-3">
                    <span className="flex min-w-0 items-center gap-3">
                      <span className="w-6 shrink-0 text-center text-sm font-bold tabular-nums text-ink-600">{i + 1}</span>
                      <span className="min-w-0">
                        <span className="block truncate text-base font-semibold text-ink-900">{p.name}</span>
                        <span className="block text-xs text-ink-600">
                          {p.gu} · {p.type}
                          {p.weak ? ' · 표본 적음' : ''}
                        </span>
                      </span>
                    </span>
                    <ScoreLamp score={p.score} size={38} />
                  </Link>
                </li>
              ))}
            </ol>
            {ranked.length > top.length ? <p className="mt-2 text-xs text-ink-500">상위 20곳만 보여 줘요.</p> : null}
          </section>
        </>
      )}

      <details className="card mt-6 !p-0 text-sm">
        <summary className="flex min-h-12 cursor-pointer items-center px-4 font-semibold text-ink-800">점수 읽는 법</summary>
        <ul className="list-disc space-y-1.5 border-t border-tint/8 py-3 pl-9 pr-4 text-ink-700">
          <li>“밤에 열린 곳”은 점포 수에 업종별 야간 매출 비중을 곱해 추정했어요.</li>
          <li>유동인구에는 지나가는 사람과 거주자도 포함돼요. 매출을 보장하지 않아요.</li>
          <li>
            <Link href="/about#score" className="link">
              산식과 한계 자세히
            </Link>
          </li>
        </ul>
      </details>
      <DataStamp stamp={stamp} show={['quarterly', 'realtime']} className="mt-4" />
      {gu || category !== 'ALL' || includeWeak ? (
        <p className="mt-3 text-sm">
          <Link href="/score" className="link">
            필터 초기화
          </Link>
        </p>
      ) : null}
    </>
  );
}
