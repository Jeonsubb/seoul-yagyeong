// 서울의 다른 밤(웹 첫 화면): 서울시 공공데이터의 오늘 밤 문화행사와 야경 명소. 이 플랫폼의 일정이 아니다.
// 카드마다 출처 배지를 붙이고, 누르면 원문 안내 페이지(서울문화포털·기관 누리집)를 새 창으로 연다.
// 원문 링크가 없으면 지도 검색으로 연다. 구역 끝에 출처와 "가기 전에 원문을 확인"을 적는다.
import type { Locale, Translate } from '@/lib/i18n/config';
import { outsideTypeOf } from '@/lib/domain/outside';
import { outsideFeed } from '@/lib/services/outside';
import { NightArt } from './NightArt';
import { formatKstDate, fromKst } from '@/lib/time';

const MAX_EVENTS = 15;
const MAX_SPOTS = 12;

type Item = Awaited<ReturnType<typeof outsideFeed>>['events'][number];

function hrefOf(o: Item): string {
  return o.url ?? `https://map.naver.com/p/search/${encodeURIComponent(o.placeName)}`;
}

function Card({ o, day, t, locale }: { o: Item; day: string; t: Translate; locale: Locale }) {
  const end = o.endDate ? fromKst(o.endDate, '12:00') : null;
  const period = !o.endDate ? '' : o.endDate === day ? t('outside.today') : end ? t('outside.until', { date: formatKstDate(end, locale) }) : '';
  const where = o.source === 'NIGHT_VIEW' ? (o.district ?? '') : o.district && !o.placeName.includes(o.district) ? `${o.placeName} · ${o.district}` : o.placeName;
  return (
    <li className="w-[200px] shrink-0 snap-start">
      <a href={hrefOf(o)} target="_blank" rel="noopener noreferrer" className="block overflow-hidden rounded-2xl border border-tint/15 bg-white hover:bg-tint/4">
        <div className="relative h-[116px]">
          {o.imageUrl ? (
            <img src={o.imageUrl} alt="" className="h-full w-full object-cover" loading="lazy" />
          ) : (
            <NightArt type={o.source === 'NIGHT_VIEW' ? 'VIEW' : (outsideTypeOf(o.category) ?? 'EXPERIENCE')} className="h-full w-full" />
          )}
          <span className="absolute left-2 top-2 rounded-full bg-white/95 px-2 py-0.5 text-[11px] font-bold text-ink-900">{t(`outside.badge.${o.source}`)}</span>
        </div>
        <div className="grid gap-0.5 px-3 pb-3 pt-2.5">
          <p className="line-clamp-2 text-[15px] font-bold text-ink-900">{o.title}</p>
          <p className="line-clamp-1 break-all text-[13px] text-ink-600">{where}</p>
          {o.timeText ? <p className="line-clamp-1 break-all text-xs text-ink-600">{o.timeText}</p> : null}
          <p className="mt-1 flex flex-wrap items-center gap-1.5 text-xs font-bold">
            {period ? <span className="text-night-700">{period}</span> : null}
            {o.isFree ? <span className="rounded-full bg-mint-400/30 px-1.5 text-mint-600">{t('outside.free')}</span> : null}
            {o.sample ? <span className="rounded-full border border-dashed border-tint/40 px-1.5 font-semibold text-ink-600">{t('outside.sample')}</span> : null}
          </p>
        </div>
      </a>
    </li>
  );
}

export async function OutsideSection({ t, locale, now = new Date() }: { t: Translate; locale: Locale; now?: Date }) {
  const feed = await outsideFeed(now).catch(() => null);
  if (!feed || (!feed.events.length && !feed.spots.length)) return null;
  const row = (list: Item[], label: string, n: number) => (
    <>
      <h3 className="mb-2 mt-4 text-base font-bold text-ink-800">
        {label} <span className="tabular-nums text-ink-500">{n}</span>
      </h3>
      <ul className="no-scrollbar -mx-4 flex snap-x scroll-px-4 gap-2.5 overflow-x-auto px-4 pb-1">
        {list.map((o) => (
          <Card key={o.id} o={o} day={feed.day} t={t} locale={locale} />
        ))}
      </ul>
    </>
  );
  return (
    <section aria-labelledby="outside-title" className="mt-8">
      <h2 id="outside-title" className="section-title">
        {t('outside.title')}
      </h2>
      <p className="mt-1 text-[13px] text-ink-600">
        {t('outside.desc')}
        {locale !== 'ko' ? ` ${t('outside.koreanOnly')}` : ''}
      </p>
      {feed.events.length ? row(feed.events.slice(0, MAX_EVENTS), t('outside.events'), feed.events.length) : null}
      {feed.spots.length ? row(feed.spots.slice(0, MAX_SPOTS), t('outside.spots'), feed.spots.length) : null}
      <p className="mt-3 text-xs text-ink-500">{t('outside.source')}</p>
    </section>
  );
}
