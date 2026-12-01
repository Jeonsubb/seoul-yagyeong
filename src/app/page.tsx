import Link from 'next/link';
import { Onboarding } from '@/components/Onboarding';
import { PaminiSays } from '@/components/pamini/PaminiSays';
import { TonightView } from '@/components/TonightView';
import { DataStamp } from '@/components/ui';
import { IconChevron } from '@/components/ui/icons';
import { markRecommended, toEventItem } from '@/lib/services/events';
import { getDataStamp, getPublicEvents, latestSnapshots } from '@/lib/services/queries';
import { syncSlotStatuses } from '@/lib/services/slots';
import { formatKstDate } from '@/lib/time';

export default async function HomePage() {
  const now = new Date();
  // 수집기가 꺼져 있어도 끝난 일정이 "진행 중"으로 남지 않게 여기서도 상태를 맞춘다.
  await syncSlotStatuses(now).catch(() => undefined);
  const [slots, stamp] = await Promise.all([getPublicEvents(now), getDataStamp()]);
  const live = await latestSnapshots(slots.map((s) => s.place.hotspotCd ?? ''), now);
  const events = markRecommended(slots.map((s) => toEventItem(s, now, live)));

  const nowCount = events.filter((e) => e.bucket === 'NOW').length;
  const soonCount = events.filter((e) => e.bucket === 'SOON').length;
  const anyLive = [...live.values()].find((l) => l.source === 'LIVE' && !l.stale) ?? [...live.values()][0];
  const weatherShort = anyLive ? [anyLive.snapshot.temp != null ? `${Math.round(anyLive.snapshot.temp)}℃` : null, anyLive.snapshot.skyStatus].filter(Boolean).join(' ') : '';
  const stale = anyLive ? anyLive.source === 'SAMPLE' || anyLive.stale : false;
  const weekCount = events.filter((e) => e.bucket === 'WEEK').length;

  return (
    <>
      <Onboarding role="citizen" />
      <section aria-labelledby="tonight-title" className="mb-7">
        <p className="text-sm font-medium text-ink-600">
          {formatKstDate(now)}
          {weatherShort ? ` · ${weatherShort}` : ''}
          {weatherShort && stale ? <span className="text-ink-500"> (실시간 아님)</span> : null}
        </p>
        <h1 id="tonight-title" className="mt-1 text-[32px] font-extrabold text-ink-900">
          오늘 밤,{' '}
          <span className="bg-[linear-gradient(transparent_62%,var(--color-lamp-300)_62%)]">어디 갈까?</span>
        </h1>

        <PaminiSays
          className="mt-4"
          expression={nowCount > 0 ? 'excited' : soonCount > 0 ? 'guide' : 'sleepy'}
          motion={nowCount > 0 ? 'bounce' : soonCount > 0 ? 'none' : 'float'}
          size={72}
        >
          {nowCount > 0 ? <>지금 {nowCount}곳에 불 켜졌어!</> : soonCount > 0 ? <>오늘 밤 {soonCount}곳이 곧 시작해!</> : <>오늘 밤은 아직 조용해.</>}
        </PaminiSays>

        <dl className="card mt-3 grid grid-cols-3 divide-x divide-tint/10 !p-0 text-center">
          {[
            ['진행 중', nowCount],
            ['곧 시작', soonCount],
            ['이번 주', weekCount],
          ].map(([label, n]) => (
            <div key={label} className="px-2 py-3.5">
              <dt className="text-xs font-medium text-ink-600">{label}</dt>
              <dd className="mt-1 text-2xl font-bold leading-none tabular-nums text-ink-900">
                {n}
                <span className="ml-0.5 text-xs font-medium text-ink-600">곳</span>
              </dd>
            </div>
          ))}
        </dl>
      </section>

      <TonightView events={events} />

      <DataStamp stamp={stamp} show={['realtime']} className="mt-2" />

      <section aria-labelledby="join-title" className="mt-10">
        <h2 id="join-title" className="section-title mb-2.5">
          함께하기
        </h2>
        <ul className="card divide-y divide-tint/8 !p-0">
          {(
            [
              ['/slots', '운영자', '자리 찾아 지원하기'],
              ['/manage', '거점 관리자', '슬롯 올리고 확정하기'],
              ['/score', '입지 점수', '밤에 비어 있는 상권 찾기'],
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
