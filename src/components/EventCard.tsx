'use client';

import Link from 'next/link';
import { weatherText } from '@/lib/i18n/labels';
import { useT } from '@/lib/i18n/LocaleProvider';
import type { EventItem, LiveView } from '@/lib/services/events';
import { FavoriteButton } from './Favorites';
import { Pamini } from './pamini/Pamini';
import { CongestBadge, SampleBadge } from './ui';
import { usePrefs } from './prefs/store';

/**
 * 혼잡도와 날씨 한 줄. 기준 시각은 상세 화면과 화면 하단의 "데이터 기준"에 적는다.
 * 혼잡도·날씨 값은 서울시 응답의 한국어 그대로 받고, 여기서 보여 줄 때만 화면 언어로 옮긴다.
 */
export function LiveLine({ live, compact = false }: { live: LiveView | null; compact?: boolean }) {
  const t = useT();
  if (!live) {
    return compact ? null : <p className="text-xs text-ink-500">{t('live.none')}</p>;
  }
  const weather = weatherText(live, t);
  const notLive = live.source === 'SAMPLE' ? t('live.sample') : live.stale ? t('live.delayed') : null;
  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-ink-600">
      <CongestBadge level={live.level} t={t} />
      {weather ? <span>{weather}</span> : null}
      {compact ? (
        notLive ? <span className="text-ink-500">· {notLive}</span> : null
      ) : (
        <span className="text-ink-500">
          {live.hotspotName} · {live.observedLabel}
          {notLive ? ` (${notLive}${live.source === 'SAMPLE' ? t('live.notRealtimeSuffix') : ''})` : ''}
        </span>
      )}
    </div>
  );
}


/** 콘텐츠 카드: 왼쪽의 시각 블록으로 "언제"를 먼저 읽고, 오른쪽에서 "무엇·어디"를 읽는다. */
export function EventCard({ event, headingLevel = 3 }: { event: EventItem; headingLevel?: 3 | 4 }) {
  const t = useT();
  // 시민이 고른 연령대(기기 저장). 추천 연령대에 들어 있으면 표시를 붙인다.
  const age = usePrefs().prefs.age;
  const Heading = headingLevel === 4 ? 'h4' : 'h3';
  return (
    <article className={`card card-press relative ${event.recommended ? '!border-lamp-500 shadow-lamp' : ''}`}>
      {event.recommended ? (
        <p className="-mx-4 -mt-4 mb-3 flex items-center gap-1.5 rounded-t-xl bg-lamp-200 px-4 py-1.5 text-[13px] font-semibold text-ink-900">
          <Pamini expression="excited" size={22} />
          {t('event.paminiPick', { reason: event.recommendReason ?? '' })}
        </p>
      ) : null}
      <div>
        <div className="min-w-0">
          {/* 언제: 네모 칸 대신 한 줄로 적는다. 진행 중이면 점과 함께 끝나는 시각만 보여 준다 */}
          <p className="mb-1.5 flex items-center gap-1.5 pr-9 text-[15px] font-bold tabular-nums text-night-700">
            {event.bucket === 'NOW' ? (
              <>
                <span aria-hidden className="h-2 w-2 rounded-full bg-morning" />
                {t('event.nowShort')}
                <span className="font-semibold text-ink-600">
                  <span className="sr-only">{t('event.fromSr')}</span>~{event.endTime}
                </span>
              </>
            ) : (
              <>
                <span>
                  {event.dayLabel} {event.startTime}
                  <span className="font-semibold text-ink-600">–{event.endTime}</span>
                </span>
              </>
            )}
          </p>
          <div className="flex flex-wrap items-center gap-1.5 text-xs font-medium text-ink-600">
            <span>{event.typeLabel}</span>
            {event.isSample ? <SampleBadge label={t('sample.short')} t={t} /> : null}
            {age && event.ages.includes(age) ? <span className="rounded-full bg-lamp-300 px-2 py-0.5 text-[11px] font-bold text-ink-900">{t('age.recommended', { age: t(`age.${age}`) })}</span> : null}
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
