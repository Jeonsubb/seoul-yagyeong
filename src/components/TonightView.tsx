'use client';

// 시민용 "오늘 밤 콘텐츠"(웹 첫 화면의 야경 카드 아래). 앱(mobile/src/features/citizen/TonightView.tsx)과 같은 구성이다.
//   1) 유형 칩 한 줄: 전체·마켓·음식… 과 "내 또래"(연령대를 고른 경우). 고른 칩은 남색 면에 흰 글자다.
//   2) 지금 열린 곳: 진행 중·곧 시작을 큰 그림 카드로 가로로 넘겨 본다. 오늘 밤 열리는 곳이 없으면 이번 주의 가까운 일정을 대신 보여 준다.
//      "지도로 보기"를 누르면 그 자리에 지도를 편다(거점마다 핀 하나, 추천이 있으면 밝은 핀).
//   3) 이번 주: 썸네일이 붙은 줄 목록. 5개를 먼저 보여 주고 나머지는 "모두 보기"로 편다.
import Link from 'next/link';
import { useMemo, useState } from 'react';
import type { EventItem } from '@/lib/services/events';
import { CONTENT_TYPES, type ContentTypeKey } from '@/lib/domain/content-types';
import { fitsAge } from '@/lib/domain/fees';
import type { TonightBucket } from '@/lib/domain/tonight';
import { congestText } from '@/lib/i18n/labels';
import { useT } from '@/lib/i18n/LocaleProvider';
import { FavoriteButton } from './Favorites';
import { NightArt } from './NightArt';
import { TypeIcon } from './TypeIcon';
import { LeafletMap, type MapMarker } from './map/LeafletMap';
import { PaminiEmpty } from './pamini/PaminiSays';
import { usePrefs } from './prefs/store';
import { SampleBadge } from './ui';

/** "이번 주"를 먼저 보여 주는 개수 */
const WEEK_PREVIEW = 5;
/** 오늘 밤 열리는 곳이 없을 때 큰 카드로 대신 보여 주는 이번 주 일정 수 */
const HEAD_FALLBACK = 5;

/** 큰 그림 카드의 왼쪽 위 상태 한 줄 */
function statusOf(e: EventItem, t: ReturnType<typeof useT>): { live: boolean; text: string } {
  if (e.bucket === 'NOW') return { live: true, text: `${t('event.nowShort')} ~${e.endTime}` };
  if (e.bucket === 'SOON') return { live: false, text: e.startsIn };
  return { live: false, text: `${e.dayLabel} ${e.startTime}` };
}

/** 큰 그림 카드: 위는 유형별 밤 풍경 그림, 그 위에 상태·찜·야치 추천, 아래에 제목과 장소 */
function EventTile({ e }: { e: EventItem }) {
  const t = useT();
  const s = statusOf(e, t);
  return (
    <li className="relative w-[248px] shrink-0 snap-start">
      <div className="relative h-[166px] overflow-hidden rounded-[22px]">
        <NightArt type={e.typeKey} className="h-full w-full" />
        <span className="absolute left-2.5 top-2.5 inline-flex max-w-[180px] items-center gap-1.5 rounded-full bg-night-900 px-2.5 py-1 text-xs font-bold tabular-nums text-white">
          {s.live ? <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-morning" /> : null}
          <span className="truncate">{s.text}</span>
        </span>
        {e.recommended ? (
          <span className="absolute bottom-2.5 left-2.5 max-w-[92%] truncate rounded-full bg-lamp-300 px-2.5 py-1 text-xs font-bold text-ink-900">
            {t('event.paminiPick', { reason: e.recommendReason ?? '' })}
          </span>
        ) : null}
      </div>
      <h4 className="mt-2.5 truncate text-[17px] font-extrabold tracking-tight text-ink-900">
        <Link href={`/events/${e.id}`} className="after:absolute after:inset-0 after:rounded-[22px]">
          {e.title}
        </Link>
      </h4>
      <p className="mt-0.5 flex items-center gap-1.5 text-[13px] text-ink-600">
        <span className="truncate">
          {e.placeName} · {e.district}
        </span>
        {e.isSample ? <SampleBadge label={t('sample.short')} t={t} /> : null}
      </p>
      <div className="absolute right-1.5 top-1.5 z-10 rounded-full bg-white/90">
        <FavoriteButton id={e.id} title={e.title} compact />
      </div>
    </li>
  );
}

/** 썸네일 한 줄: 왼쪽 작은 그림, 오른쪽에 언제(남색 굵게)·제목·장소 */
function EventRow({ e, age }: { e: EventItem; age: string | null }) {
  const t = useT();
  const when = e.bucket === 'NOW' ? `${t('event.nowShort')} ~${e.endTime}` : `${e.dayLabel} ${e.startTime}`;
  return (
    <li className="relative flex items-center gap-3.5 rounded-2xl py-2 hover:bg-tint/4">
      <NightArt type={e.typeKey} className="h-[72px] w-[72px] shrink-0 overflow-hidden rounded-[18px]" />
      <div className="min-w-0 flex-1">
        <p className="truncate text-[13px] font-extrabold tabular-nums text-night-700">{when}</p>
        <h4 className="truncate text-base font-bold text-ink-900">
          <Link href={`/events/${e.id}`} className="after:absolute after:inset-0 after:rounded-2xl">
            {e.title}
          </Link>
        </h4>
        <p className="mt-0.5 flex items-center gap-1.5 text-[13px] text-ink-600">
          <span className="truncate">
            {e.placeName} · {e.district}
          </span>
          {e.isSample ? <SampleBadge label={t('sample.short')} t={t} /> : null}
          {age && e.ages.includes(age as never) ? <span className="shrink-0 rounded-full bg-lamp-300 px-2 py-0.5 text-[11px] font-bold text-ink-900">{t('age.recommended', { age: t(`age.${age}` as never) })}</span> : null}
        </p>
      </div>
    </li>
  );
}

/** 구역 제목: 큰 글자 옆에 개수를 흐리게, 오른쪽에 글자 버튼 */
function Head({ id, title, count, action, onAction }: { id: string; title: string; count?: number; action?: string; onAction?: () => void }) {
  return (
    <div className="mb-3 mt-7 flex items-baseline justify-between gap-2">
      <h3 id={id} className="text-xl font-extrabold tracking-tight text-ink-900">
        {title}
        {count != null ? <span className="ml-1.5 text-[17px] font-bold tabular-nums text-ink-500">{count}</span> : null}
      </h3>
      {action && onAction ? (
        <button type="button" onClick={onAction} className="min-h-11 shrink-0 px-1 text-sm font-semibold text-ink-600 hover:text-ink-900">
          {action} ›
        </button>
      ) : null}
    </div>
  );
}

export function TonightView({ events: allEvents }: { events: EventItem[] }) {
  const t = useT();
  // 연령대 맞춤: 시민이 고른 연령대(기기 저장)에 맞는 콘텐츠만 볼 수 있다. 추천 연령대가 없는 콘텐츠는 전 연령으로 본다.
  const age = usePrefs().prefs.age;
  const [ageOnly, setAgeOnly] = useState(false);
  const [type, setType] = useState<ContentTypeKey | 'ALL'>('ALL');
  const [showMap, setShowMap] = useState(false);
  const [weekAll, setWeekAll] = useState(false);

  const events = useMemo(() => allEvents.filter((e) => (type === 'ALL' || e.typeKey === type) && (!age || !ageOnly || fitsAge(e.ages, age))), [allEvents, age, ageOnly, type]);
  const grouped = useMemo(() => {
    const g: Record<TonightBucket, EventItem[]> = { NOW: [], SOON: [], WEEK: [] };
    for (const e of events) if (e.bucket) g[e.bucket].push(e);
    return g;
  }, [events]);
  const tonight = [...grouped.NOW, ...grouped.SOON];
  const head = tonight.length ? tonight : grouped.WEEK.slice(0, HEAD_FALLBACK);
  const headTitle = grouped.NOW.length ? t('tonight.openNow') : grouped.SOON.length ? t('tonight.soonTitle') : t('tonight.next');
  const week = tonight.length ? grouped.WEEK : grouped.WEEK.slice(HEAD_FALLBACK);
  const shown = events.filter((e) => e.bucket);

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

  const chip = (on: boolean) => `inline-flex h-[38px] shrink-0 items-center gap-1.5 rounded-full px-3.5 text-sm font-bold ${on ? 'bg-night-900 text-white' : 'bg-tint/8 text-ink-700 hover:bg-tint/12'}`;

  return (
    <div className="mt-5">
      <h2 className="sr-only">{t('tonight.title')}</h2>
      {/* 유형 칩 한 줄. 연령대를 골랐으면 맨 앞에 "내 또래" 칩을 둔다 */}
      <div className="no-scrollbar -mx-4 overflow-x-auto px-4">
        <div role="group" aria-label={t('tonight.typeAria')} className="flex gap-2">
          {age ? (
            <button type="button" aria-pressed={ageOnly} aria-label={t('age.filterAria')} onClick={() => setAgeOnly(!ageOnly)} className={chip(ageOnly)}>
              {t('age.filter')} · {t(`age.${age}`)}
            </button>
          ) : null}
          {(['ALL', ...CONTENT_TYPES.map((c) => c.key)] as const).map((k) => (
            <button
              key={k}
              type="button"
              aria-pressed={type === k}
              onClick={() => {
                setType(k);
                setWeekAll(false);
              }}
              className={chip(type === k)}
            >
              {k === 'ALL' ? null : <TypeIcon type={k} size={16} />}
              {k === 'ALL' ? t('tonight.all') : t(`contentType.${k}`)}
            </button>
          ))}
        </div>
      </div>

      {shown.length === 0 ? (
        <div className="mt-5">
          <PaminiEmpty title={type !== 'ALL' && allEvents.some((e) => e.bucket) ? t('tonight.noneOfType') : age && ageOnly && allEvents.length ? t('age.noMatch') : t('tonight.quiet.title')}>
            <p>{t('tonight.quiet.body')}</p>
          </PaminiEmpty>
        </div>
      ) : (
        <>
          <section aria-labelledby="tonight-head">
            <Head id="tonight-head" title={headTitle} count={head.length} action={showMap ? t('tonight.mapHide') : t('tonight.mapShow')} onAction={() => setShowMap(!showMap)} />
            {showMap ? (
              <div className="mb-4">
                <LeafletMap ariaLabel={t('tonight.mapAria')} markers={markers} showLocate height={320} />
                <p className="mt-1.5 text-xs text-ink-500">{t('tonight.mapHint')}</p>
              </div>
            ) : null}
            <ul className="no-scrollbar -mx-4 flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 pb-1">
              {head.map((e) => (
                <EventTile key={e.id} e={e} />
              ))}
            </ul>
          </section>

          {week.length ? (
            <section aria-labelledby="tonight-week">
              <Head id="tonight-week" title={t('tonight.week')} count={week.length} />
              <ul>
                {(weekAll ? week : week.slice(0, WEEK_PREVIEW)).map((e) => (
                  <EventRow key={e.id} e={e} age={age} />
                ))}
              </ul>
              {week.length > WEEK_PREVIEW ? (
                <button type="button" className="btn btn-secondary btn-sm mt-2 w-full" onClick={() => setWeekAll(!weekAll)}>
                  {weekAll ? t('tonight.fold') : t('tonight.seeAll', { n: week.length })}
                </button>
              ) : null}
            </section>
          ) : null}
        </>
      )}
    </div>
  );
}
