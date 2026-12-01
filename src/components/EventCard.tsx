'use client';

import Link from 'next/link';
import type { EventItem, LiveView } from '@/lib/services/events';
import { FavoriteButton } from './Favorites';
import { Pamini } from './pamini/Pamini';
import { CongestBadge, SampleBadge } from './ui';

/** 혼잡도와 날씨 한 줄. 기준 시각은 상세 화면과 화면 하단의 "데이터 기준"에 적는다. */
export function LiveLine({ live, compact = false }: { live: LiveView | null; compact?: boolean }) {
  if (!live) {
    return compact ? null : <p className="text-xs text-ink-500">실시간 데이터가 없는 지역이에요.</p>;
  }
  const weather = [live.temp != null ? `${Math.round(live.temp)}℃` : null, live.sky, live.precptType && live.precptType !== '없음' ? live.precptType : null].filter(Boolean).join(' ');
  const notLive = live.source === 'SAMPLE' ? '샘플' : live.stale ? '갱신 지연' : null;
  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-ink-600">
      <CongestBadge level={live.level} />
      {weather ? <span>{weather}</span> : null}
      {compact ? (
        notLive ? <span className="text-ink-500">· {notLive}</span> : null
      ) : (
        <span className="text-ink-500">
          {live.hotspotName} · {live.observedLabel}
          {notLive ? ` (${notLive}${live.source === 'SAMPLE' ? ', 실시간 아님' : ''})` : ''}
        </span>
      )}
    </div>
  );
}

const WHEN_STYLE = {
  NOW: 'bg-ink-900 text-surface',
  SOON: 'bg-lamp-300 text-ink-900',
  WEEK: 'bg-tint/5 text-ink-900',
} as const;

/** 콘텐츠 카드: 왼쪽의 시각 블록으로 "언제"를 먼저 읽고, 오른쪽에서 "무엇·어디"를 읽는다. */
export function EventCard({ event, headingLevel = 3 }: { event: EventItem; headingLevel?: 3 | 4 }) {
  const Heading = headingLevel === 4 ? 'h4' : 'h3';
  const bucket = event.bucket ?? 'WEEK';
  return (
    <article className={`card card-press relative ${event.recommended ? '!border-lamp-500 shadow-lamp' : ''}`}>
      {event.recommended ? (
        <p className="-mx-4 -mt-4 mb-3 flex items-center gap-1.5 rounded-t-xl bg-lamp-200 px-4 py-1.5 text-[13px] font-semibold text-ink-900">
          <Pamini expression="excited" size={22} />
          파민이 추천 · {event.recommendReason}
        </p>
      ) : null}
      <div className="flex items-stretch gap-3.5">
        <p className={`flex w-[62px] shrink-0 flex-col items-center justify-center rounded-lg py-2 leading-none ${WHEN_STYLE[bucket]}`}>
          <span className="text-[11px] font-semibold opacity-80">{event.bucket === 'NOW' ? '진행 중' : event.dayLabel}</span>
          <span className="mt-1.5 text-lg font-bold tabular-nums">{event.startTime}</span>
          <span className="mt-1 text-[11px] font-medium tabular-nums opacity-80">
            <span className="sr-only">부터 </span>~{event.endTime}
          </span>
        </p>
        <div className="min-w-0 flex-1 py-0.5">
          <div className="flex flex-wrap items-center gap-1.5 pr-9 text-xs font-medium text-ink-600">
            <span>{event.typeLabel}</span>
            {event.bucket === 'SOON' ? <span className="font-semibold text-lamp-700">· {event.startsIn}</span> : null}
            {event.isSample ? <SampleBadge label="예시" /> : null}
          </div>
          <Heading className="mt-1 text-[17px] font-bold text-ink-900">
            <Link href={`/events/${event.id}`} className="after:absolute after:inset-0 after:rounded-xl">
              {event.title}
            </Link>
          </Heading>
          <p className="mt-0.5 truncate text-sm text-ink-600">
            {event.placeName} · {event.district}
          </p>
          <div className="mt-2">
            <LiveLine live={event.live} compact />
          </div>
        </div>
      </div>
      <div className={`absolute right-1 z-10 ${event.recommended ? 'top-10' : 'top-1'}`}>
        <FavoriteButton id={event.id} title={event.title} compact />
      </div>
    </article>
  );
}
