'use client';

import { useMemo, useState } from 'react';
import type { EventItem } from '@/lib/services/events';
import { CONTENT_TYPES, type ContentTypeKey } from '@/lib/domain/content-types';
import { fitsAge } from '@/lib/domain/fees';
import type { TonightBucket } from '@/lib/domain/tonight';
import { congestText } from '@/lib/i18n/labels';
import { useT } from '@/lib/i18n/LocaleProvider';
import { EventCard } from './EventCard';
import { TypeIcon } from './TypeIcon';
import { LeafletMap, type MapMarker } from './map/LeafletMap';
import { PaminiEmpty } from './pamini/PaminiSays';
import { usePrefs } from './prefs/store';
import { IconList, IconMap } from './ui/icons';

const BUCKETS: TonightBucket[] = ['NOW', 'SOON', 'WEEK'];
/** 전체 보기에서 "이번 주"를 미리 보여 주는 개수 */
const WEEK_PREVIEW = 5;

/** 시민용 "오늘 밤": 지도와 목록을 전환하고, 진행 중·곧 시작·이번 주로 나눠 보여 준다. */
export function TonightView({ events: allEvents }: { events: EventItem[] }) {
  const t = useT();
  // 연령대 맞춤: 시민이 고른 연령대(기기 저장)에 맞는 콘텐츠만 볼 수 있다. 추천 연령대가 없는 콘텐츠는 전 연령으로 본다.
  const age = usePrefs().prefs.age;
  const [ageOnly, setAgeOnly] = useState(false);
  // 유형으로 고르기(마켓, 음식, 클래스 …)
  const [type, setType] = useState<ContentTypeKey | 'ALL'>('ALL');
  const events = useMemo(
    () => allEvents.filter((e) => (type === 'ALL' || e.typeKey === type) && (!age || !ageOnly || fitsAge(e.ages, age))),
    [allEvents, age, ageOnly, type],
  );
  const [view, setView] = useState<'map' | 'list'>('map');
  const [filter, setFilter] = useState<TonightBucket | 'ALL'>('ALL');

  const grouped = useMemo(() => {
    const g: Record<TonightBucket, EventItem[]> = { NOW: [], SOON: [], WEEK: [] };
    for (const e of events) if (e.bucket) g[e.bucket].push(e);
    return g;
  }, [events]);

  const shown = useMemo(() => events.filter((e) => e.bucket && (filter === 'ALL' || e.bucket === filter)), [events, filter]);

  const markers = useMemo<MapMarker[]>(() => {
    const byPlace = new Map<string, EventItem[]>();
    for (const e of shown) (byPlace.get(e.placeId) ?? byPlace.set(e.placeId, []).get(e.placeId)!).push(e);
    return [...byPlace.values()].map((list) => {
      const first = list[0];
      const rec = list.find((e) => e.recommended);
      return {
        id: first.placeId,
        lat: first.lat,
        lng: first.lng,
        title: first.placeName,
        lines: [
          ...list.slice(0, 3).map((e) => `${e.bucket === 'NOW' ? t('bucket.NOW') : e.startsIn} · ${e.title}`),
          ...(list.length > 3 ? [t('tonight.more', { n: list.length - 3 })] : []),
          ...(first.live ? [`${congestText(first.live.level, t)}${first.live.source === 'SAMPLE' ? t('tonight.sampleSnapshotParen') : ''}`] : []),
        ],
        href: `/events/${(rec ?? first).id}`,
        linkLabel: t('common.viewEvent'),
        pin: rec ? 'recommend' : 'event',
      };
    });
  }, [shown, t]);

  const total = grouped.NOW.length + grouped.SOON.length + grouped.WEEK.length;

  return (
    <div>
      <div className="mb-2.5 flex items-center justify-between gap-2">
        <h2 className="section-title">{t('tonight.title')}</h2>
        <div role="group" aria-label={t('tonight.viewAria')} className="segment">
          <button type="button" aria-pressed={view === 'map'} onClick={() => setView('map')} className="segment-item">
            <IconMap width={16} height={16} /> {t('tonight.map')}
          </button>
          <button type="button" aria-pressed={view === 'list'} onClick={() => setView('list')} className="segment-item">
            <IconList width={16} height={16} /> {t('tonight.list')}
          </button>
        </div>
      </div>
      {age ? (
        <button type="button" aria-pressed={ageOnly} aria-label={t('age.filterAria')} onClick={() => setAgeOnly(!ageOnly)} className={`mb-2.5 inline-flex min-h-11 items-center gap-1.5 rounded-full px-4 text-[15px] font-semibold ${ageOnly ? 'bg-night-900 text-surface' : 'bg-tint/8 text-ink-800'}`}>
          {t('age.filter')} · {t(`age.${age}`)}
        </button>
      ) : null}
      <div className="no-scrollbar -mx-4 mb-3 overflow-x-auto px-4">
        <div role="group" aria-label={t('tonight.typeAria')} className="type-bar">
          {(['ALL', ...CONTENT_TYPES.map((c) => c.key)] as const).map((k) => (
            <button key={k} type="button" aria-pressed={type === k} onClick={() => setType(k)} className="type-item">
              <TypeIcon type={k} />
              {k === 'ALL' ? t('tonight.all') : t(`contentType.${k}`)}
            </button>
          ))}
        </div>
      </div>
      <div className="no-scrollbar -mx-4 mb-3 overflow-x-auto px-4">
        <div role="group" aria-label={t('tonight.filterAria')} className="segment">
          {(['ALL', ...BUCKETS] as const).map((b) => {
            const count = b === 'ALL' ? total : grouped[b].length;
            return (
              <button key={b} type="button" aria-pressed={filter === b} onClick={() => setFilter(b)} className="segment-item">
                {b === 'ALL' ? t('tonight.all') : t(`bucket.${b}`)} <span className="tabular-nums opacity-80">{count}</span>
              </button>
            );
          })}
        </div>
      </div>

      {view === 'map' ? (
        <div className="mb-5">
          <LeafletMap ariaLabel={t('tonight.mapAria')} markers={markers} showLocate height={340} />
          <p className="mt-1.5 text-xs text-ink-500">{t('tonight.mapHint')}</p>
        </div>
      ) : null}

      {total === 0 ? (
        <PaminiEmpty title={age && ageOnly && allEvents.length ? t('age.noMatch') : t('tonight.quiet.title')}>
          <p>{t('tonight.quiet.body')}</p>
        </PaminiEmpty>
      ) : (
        // 전체 보기에서는 비어 있는 구간을 숨긴다(위의 숫자 요약에 0으로 나와 있다)
        BUCKETS.filter((b) => (filter === 'ALL' ? grouped[b].length > 0 : filter === b)).map((b) => (
          <section key={b} aria-labelledby={`bucket-${b}`} className="mb-6">
            <h3 id={`bucket-${b}`} className="mb-2 flex items-baseline gap-2 text-[17px] font-extrabold tracking-tight text-ink-900">
              {t(`bucket.${b}`)}
              <span className="text-sm font-semibold text-ink-600">{t('count.spots', { n: grouped[b].length })}</span>
            </h3>
            {grouped[b].length === 0 ? (
              <p className="empty-note">{t(`tonight.empty.${b}`)}</p>
            ) : (
              <>
                <ul className="grid gap-3">
                  {(filter === 'ALL' && b === 'WEEK' ? grouped[b].slice(0, WEEK_PREVIEW) : grouped[b]).map((e) => (
                    <li key={e.id}>
                      <EventCard event={e} headingLevel={4} />
                    </li>
                  ))}
                </ul>
                {filter === 'ALL' && b === 'WEEK' && grouped[b].length > WEEK_PREVIEW ? (
                  <button type="button" className="btn btn-secondary mt-3 w-full" onClick={() => setFilter('WEEK')}>
                    {t('tonight.showAllWeek', { n: grouped[b].length })}
                  </button>
                ) : null}
              </>
            )}
          </section>
        ))
      )}
    </div>
  );
}
