import Link from 'next/link';
import { Onboarding } from '@/components/Onboarding';
import { StampEntry } from '@/components/stamps/StampBoard';
import { NightTimeline } from '@/components/NightTimeline';
import { OutsideSection } from '@/components/OutsideSection';
import { Skyline } from '@/components/seoul/Skyline';
import { TonightView } from '@/components/TonightView';
import { DataStamp } from '@/components/ui';
import { IconChevron } from '@/components/ui/icons';
import { getLocale, translator } from '@/lib/i18n';
import { homeHeadline, splitMark, weatherText } from '@/lib/i18n/labels';
import { paminiSvg } from '@/components/pamini/svg';
import { markRecommended, toEventItem } from '@/lib/services/events';
import { getDataStamp, getPublicEvents, latestSnapshots } from '@/lib/services/queries';
import { syncSlotStatuses } from '@/lib/services/slots';
import { formatWeekday, kstTimeStr } from '@/lib/time';

export default async function HomePage() {
  const now = new Date();
  const locale = await getLocale();
  const t = translator(locale);
  // 수집기가 꺼져 있어도 끝난 일정이 "진행 중"으로 남지 않게 여기서도 상태를 맞춘다.
  await syncSlotStatuses(now).catch(() => undefined);
  const [slots, stamp] = await Promise.all([getPublicEvents(now), getDataStamp()]);
  const live = await latestSnapshots(slots.map((s) => s.place.hotspotCd ?? ''), now);
  const events = markRecommended(slots.map((s) => toEventItem(s, now, live, locale)), locale);

  const nowCount = events.filter((e) => e.bucket === 'NOW').length;
  const soonCount = events.filter((e) => e.bucket === 'SOON').length;
  const anyLive = [...live.values()].find((l) => l.source === 'LIVE' && !l.stale) ?? [...live.values()][0];
  const weatherShort = anyLive ? weatherText({ temp: anyLive.snapshot.temp, sky: anyLive.snapshot.skyStatus }, t) : '';
  const stale = anyLive ? anyLive.source === 'SAMPLE' || anyLive.stale : false;
  const weekCount = events.filter((e) => e.bucket === 'WEEK').length;
  // 헤드라인: 묻는 말 대신 지금의 상태. 곧 시작이면 가장 이른 시작 시각을 적는다
  const firstSoon = events.filter((e) => e.bucket === 'SOON').sort((a, b) => Date.parse(String(a.startAt)) - Date.parse(String(b.startAt)))[0];
  const [headA, headMark, headB] = splitMark(homeHeadline({ NOW: nowCount, SOON: soonCount }, firstSoon ? kstTimeStr(new Date(firstSoon.startAt)) : null, t));
  // 지붕 위의 야치: 진행 중이면 초롱이 가장 밝고, 곧 시작이면 중간, 조용하면 졸고 있다
  const perch = paminiSvg(nowCount > 0 ? { expression: 'excited', glow: 3 } : soonCount > 0 ? { expression: 'default', glow: 2 } : { expression: 'sleepy', glow: 0 });

  return (
    <>
      <Onboarding role="citizen" />
      <section aria-labelledby="tonight-title" className="mb-7">
        {/* 서울 야경 카드: 해 질 무렵의 하늘 아래에 직접 그린 서울 풍경을 깐다 */}
        <div className="hero-sky relative overflow-hidden rounded-2xl">
        <div className="relative z-[1] px-5 pb-[132px] pt-5">
        <p className="text-sm font-medium text-ink-700">
          {formatWeekday(now, locale)}
          {weatherShort ? ` · ${weatherShort}` : ''}
          {weatherShort && stale ? <span className="text-ink-500">{t('live.notRealtimeParen')}</span> : null}
        </p>
        <h1 id="tonight-title" className="mt-1.5 text-[30px] font-extrabold leading-[1.25] tracking-[-0.02em] text-ink-900">
          {headA}
          {headMark ? <span className="bg-[linear-gradient(transparent_62%,var(--color-lamp-300)_62%)]">{headMark}</span> : null}
          {headB}
        </h1>
        </div>
          <Skyline className="absolute inset-x-0 bottom-0 h-[120px] w-full" perch={perch} />
        </div>

        <NightTimeline events={events} now={now} t={t} />

        <dl className="card mt-3 grid grid-cols-3 divide-x divide-tint/10 !p-0 text-center">
          {(
            [
              ['NOW', nowCount],
              ['SOON', soonCount],
              ['WEEK', weekCount],
            ] as const
          ).map(([bucket, n]) => (
            <div key={bucket} className="px-2 py-3.5">
              <dt className="text-xs font-medium text-ink-600">{t(`bucket.${bucket}`)}</dt>
              <dd className="mt-1 text-2xl font-bold leading-none tabular-nums text-ink-900">
                {n}
                <span className="ml-0.5 text-xs font-medium text-ink-600">{t('unit.spot', { n })}</span>
              </dd>
            </div>
          ))}
        </dl>
        <StampEntry />
      </section>

      <TonightView events={events} />

      <OutsideSection t={t} locale={locale} now={now} />

      <DataStamp stamp={stamp} show={['realtime']} className="mt-2" t={t} locale={locale} />

      <section aria-labelledby="join-title" className="mt-10">
        <h2 id="join-title" className="section-title mb-2.5">
          {t('home.join.title')}
        </h2>
        <ul className="card divide-y divide-tint/8 !p-0">
          {(
            [
              ['/slots', t('home.join.operator.title'), t('home.join.operator.desc')],
              ['/manage', t('home.join.manager.title'), t('home.join.manager.desc')],
              ['/score', t('home.join.score.title'), t('home.join.score.desc')],
            ] as const
          ).map(([href, title, desc]) => (
            <li key={href}>
              <Link href={href} className="flex min-h-14 items-center gap-3 px-4 py-3 hover:bg-tint/4">
                <span className="w-24 shrink-0 text-[13px] font-medium text-ink-600">{title}</span>
                <span className="min-w-0 flex-1 text-base font-semibold text-ink-900">{desc}</span>
                <IconChevron width={18} height={18} className="shrink-0 text-ink-300" />
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
