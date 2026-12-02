import type { Metadata } from 'next';
import { MeterRow } from '@/components/charts/Meter';
import { StampBoard } from '@/components/stamps/StampBoard';
import { Notice, PageHeader, SampleBadge } from '@/components/ui';
import { getLocale, t as translate, translator } from '@/lib/i18n';
import { syncSlotStatuses } from '@/lib/services/slots';
import { BOARD_DAYS, nextEvents, weeklyDistrictBoard } from '@/lib/services/trail';

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  return { title: translate(locale, 'stamps.title'), description: translate(locale, 'stamps.metaDesc') };
}

export default async function StampsPage({ searchParams }: { searchParams: Promise<{ from?: string }> }) {
  const [{ from }, locale] = await Promise.all([searchParams, getLocale()]);
  const t = translator(locale);
  const now = new Date();
  await syncSlotStatuses(now).catch(() => undefined);
  const [next, { board, sample }] = await Promise.all([from ? nextEvents(from, now, locale) : null, weeklyDistrictBoard(now)]);
  const top = board.slice(0, 5);
  const max = top[0]?.checkins ?? 1;

  return (
    <>
      <PageHeader title={t('stamps.title')} desc={t('stamps.desc')} />
      <StampBoard
        next={next}
        board={
          <section aria-labelledby="board-title" className="mb-6">
            <h2 id="board-title" className="section-title mb-1 flex flex-wrap items-center gap-2">
              {t('stamps.board.title')} {sample && top.length ? <SampleBadge t={t} /> : null}
            </h2>
            <p className="mb-3 text-[13px] leading-relaxed text-ink-600">{t('stamps.board.desc', { days: BOARD_DAYS })}</p>
            {top.length === 0 ? (
              <p className="empty-note">{t('stamps.board.empty')}</p>
            ) : (
              <>
                {sample ? (
                  <Notice tone="sample" className="mb-3">
                    {t('stamps.board.sampleNotice')}
                  </Notice>
                ) : null}
                <ol className="card divide-y divide-tint/8">
                  {top.map((d, i) => (
                    <li key={d.district}>
                      <MeterRow label={`${i + 1}. ${d.district}`} value={d.checkins} max={max} figure={t('stamps.board.figure', { n: d.checkins.toLocaleString('ko-KR') })}>
                        {d.topPlace} · {t('stamps.board.runs', { n: d.runs })}
                      </MeterRow>
                    </li>
                  ))}
                </ol>
              </>
            )}
          </section>
        }
      />
    </>
  );
}
