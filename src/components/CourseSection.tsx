// 오늘 밤 코스(웹 첫 화면): 걸어서 이을 수 있는 자리를 두세 곳 묶어 보여 준다. 묶는 규칙은 앱과 같다(src/lib/domain/course.ts).
// 서울시 문화행사가 가까이 있으면 거기서 시작해 골목의 서울야경 자리로 이어진다. 문화행사는 원문 안내 페이지를 새 창으로 연다.
import Link from 'next/link';
import type { Translate } from '@/lib/i18n/config';
import { planCourses } from '@/lib/domain/course';
import { outsideTypeOf } from '@/lib/domain/outside';
import type { EventItem } from '@/lib/services/events';
import type { outsideFeed } from '@/lib/services/outside';
import { NightArt } from './NightArt';
import { SampleBadge } from './ui';

type OutsideEvent = Awaited<ReturnType<typeof outsideFeed>>['events'][number];

export function CourseSection({ events, outsideEvents, t }: { events: EventItem[]; outsideEvents: OutsideEvent[]; t: Translate }) {
  // 오늘 밤(진행 중, 곧 시작)에 열리는 자리만 코스에 넣는다
  const tonight = events.filter((e) => e.bucket === 'NOW' || e.bucket === 'SOON');
  const eventBy = new Map(tonight.map((e) => [e.id, e]));
  const outsideBy = new Map(outsideEvents.map((o) => [o.id, o]));
  const plans = planCourses(
    tonight.map((e) => ({ id: e.id, placeId: e.placeId, district: e.district, lat: e.lat, lng: e.lng })),
    outsideEvents.map((o) => ({ id: o.id, lat: o.lat, lng: o.lng })),
  );
  if (plans.length === 0) return null;

  return (
    <section aria-labelledby="course-title" className="mt-7">
      <h2 id="course-title" className="section-title mb-2.5">
        {t('course.title')}
      </h2>
      <ul className="grid gap-3 sm:grid-cols-2">
        {plans.map((plan) => {
          const total = plan.walks.reduce((a, b) => a + b, 0);
          return (
            <li key={plan.stops.map((s) => s.id).join('-')} className="overflow-hidden rounded-[26px] border border-tint/10 bg-white shadow-card">
              <div className="relative flex h-[104px] gap-0.5">
                {plan.stops.map((s) => {
                  const art = s.kind === 'event' ? eventBy.get(s.id)!.typeKey : (outsideTypeOf(outsideBy.get(s.id)!.category) ?? 'EXPERIENCE');
                  return <NightArt key={s.id} type={art} className="h-full min-w-0 flex-1" />;
                })}
                <span className="absolute left-3 top-3 rounded-full bg-night-900 px-2.5 py-1 text-xs font-bold tabular-nums text-white">{t('course.meta', { n: plan.stops.length, min: total })}</span>
              </div>
              <div className="p-4">
                <h3 className="text-lg font-extrabold text-ink-900">{t('course.name', { area: plan.area })}</h3>
                <ol className="mt-2">
                  {plan.stops.map((s, i) => {
                    const e = s.kind === 'event' ? eventBy.get(s.id)! : null;
                    const o = s.kind === 'outside' ? outsideBy.get(s.id)! : null;
                    const title = e ? e.title : o!.title;
                    const sub = e ? `${e.placeName} · ${e.bucket === 'NOW' ? t('event.nowShort') : e.startTime}` : [t(`outside.badge.${o!.source}`), o!.timeText].filter(Boolean).join(' · ');
                    const body = (
                      <>
                        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-lamp-400 text-sm font-extrabold tabular-nums text-ink-900">{i + 1}</span>
                        <span className="min-w-0">
                          <span className="flex items-center gap-1.5">
                            <span className="truncate text-[15px] font-bold text-ink-900">{title}</span>
                            {e?.isSample ? <SampleBadge label={t('sample.short')} /> : null}
                          </span>
                          <span className="block truncate text-[13px] text-ink-600">{sub}</span>
                        </span>
                      </>
                    );
                    return (
                      <li key={s.id}>
                        {i > 0 ? <p className="py-1 pl-10 text-xs font-bold tabular-nums text-night-700">{t('course.walk', { min: plan.walks[i - 1] })}</p> : null}
                        {e ? (
                          <Link href={`/events/${e.id}`} className="flex items-center gap-3 rounded-xl py-1.5 hover:bg-tint/4">
                            {body}
                          </Link>
                        ) : (
                          <a href={o!.url ?? `https://map.naver.com/p/search/${encodeURIComponent(o!.placeName)}`} target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 rounded-xl py-1.5 hover:bg-tint/4">
                            {body}
                          </a>
                        )}
                      </li>
                    );
                  })}
                </ol>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
