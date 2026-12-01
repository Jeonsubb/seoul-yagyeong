'use client';

import { useMemo, useState } from 'react';
import type { EventItem } from '@/lib/services/events';
import { TONIGHT_BUCKET_LABEL, type TonightBucket } from '@/lib/domain/tonight';
import { EventCard } from './EventCard';
import { LeafletMap, type MapMarker } from './map/LeafletMap';
import { PaminiEmpty } from './pamini/PaminiSays';
import { IconList, IconMap } from './ui/icons';

const BUCKETS: TonightBucket[] = ['NOW', 'SOON', 'WEEK'];
/** 전체 보기에서 "이번 주"를 미리 보여 주는 개수 */
const WEEK_PREVIEW = 5;

const EMPTY_TEXT: Record<TonightBucket, string> = {
  NOW: '지금 진행 중인 콘텐츠는 없어요.',
  SOON: '오늘 밤에 시작할 콘텐츠는 아직 없어요.',
  WEEK: '이번 주에 예정된 콘텐츠가 아직 없어요.',
};

/** 시민용 "오늘 밤": 지도와 목록을 전환하고, 진행 중·곧 시작·이번 주로 나눠 보여 준다. */
export function TonightView({ events }: { events: EventItem[] }) {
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
          ...list.slice(0, 3).map((e) => `${e.bucket === 'NOW' ? '진행 중' : e.startsIn} · ${e.title}`),
          ...(list.length > 3 ? [`외 ${list.length - 3}건`] : []),
          ...(first.live ? [`혼잡도 ${first.live.level}${first.live.source === 'SAMPLE' ? ' (샘플 스냅샷)' : ''}`] : []),
        ],
        href: `/events/${(rec ?? first).id}`,
        linkLabel: '콘텐츠 보기',
        pin: rec ? 'recommend' : 'event',
      };
    });
  }, [shown]);

  const total = grouped.NOW.length + grouped.SOON.length + grouped.WEEK.length;

  return (
    <div>
      <div className="mb-2.5 flex items-center justify-between gap-2">
        <h2 className="section-title">오늘 밤 콘텐츠</h2>
        <div role="group" aria-label="보기 방식" className="segment">
          <button type="button" aria-pressed={view === 'map'} onClick={() => setView('map')} className="segment-item">
            <IconMap width={16} height={16} /> 지도
          </button>
          <button type="button" aria-pressed={view === 'list'} onClick={() => setView('list')} className="segment-item">
            <IconList width={16} height={16} /> 목록
          </button>
        </div>
      </div>
      <div className="no-scrollbar -mx-4 mb-3 overflow-x-auto px-4">
        <div role="group" aria-label="기간 필터" className="segment">
          {(['ALL', ...BUCKETS] as const).map((b) => {
            const count = b === 'ALL' ? total : grouped[b].length;
            return (
              <button key={b} type="button" aria-pressed={filter === b} onClick={() => setFilter(b)} className="segment-item">
                {b === 'ALL' ? '전체' : TONIGHT_BUCKET_LABEL[b]} <span className="tabular-nums opacity-80">{count}</span>
              </button>
            );
          })}
        </div>
      </div>

      {view === 'map' ? (
        <div className="mb-5">
          <LeafletMap ariaLabel="오늘 밤 콘텐츠 지도" markers={markers} showLocate height={340} />
          <p className="mt-1.5 text-xs text-ink-500">불빛이 밝은 핀이 오늘 밤 추천이에요.</p>
        </div>
      ) : null}

      {total === 0 ? (
        <PaminiEmpty title="오늘 밤은 아직 조용해요">
          <p>콘텐츠가 확정되면 여기에 불이 켜져요.</p>
        </PaminiEmpty>
      ) : (
        // 전체 보기에서는 비어 있는 구간을 숨긴다(위의 숫자 요약에 0으로 나와 있다)
        BUCKETS.filter((b) => (filter === 'ALL' ? grouped[b].length > 0 : filter === b)).map((b) => (
          <section key={b} aria-labelledby={`bucket-${b}`} className="mb-6">
            <h3 id={`bucket-${b}`} className="mb-2 flex items-baseline gap-2 text-[17px] font-extrabold tracking-tight text-ink-900">
              {TONIGHT_BUCKET_LABEL[b]}
              <span className="text-sm font-semibold text-ink-600">{grouped[b].length}곳</span>
            </h3>
            {grouped[b].length === 0 ? (
              <p className="rounded-lg border border-dashed border-tint/15 px-4 py-4 text-sm text-ink-600">{EMPTY_TEXT[b]}</p>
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
                    이번 주 일정 {grouped[b].length}곳 모두 보기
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
