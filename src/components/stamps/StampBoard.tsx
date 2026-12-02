'use client';

import Link from 'next/link';
import { useMemo, useState, type ReactNode } from 'react';
import { LeafletMap, type MapMarker } from '@/components/map/LeafletMap';
import { Pamini, type PaminiMotion } from '@/components/pamini/Pamini';
import type { PaminiExpression } from '@/components/pamini/svg';
import { SampleBadge } from '@/components/ui';
import { DISTRICTS } from '@/lib/districts';
import type { Translate } from '@/lib/i18n/config';
import type { MessageKey } from '@/lib/i18n/ko';
import { useLocale, useT } from '@/lib/i18n/LocaleProvider';
import { litDistricts, nightsOf, tonightTrail, TRAIL_GOAL, trailLevel, type Stamp } from '@/lib/domain/trail';
import type { NextEvent, NextPlaces } from '@/lib/services/trail';
import { formatKstDate, fromKst, kstTimeStr, nightDayStr } from '@/lib/time';
import { useStamps } from './store';

// 야치의 말은 사전(src/lib/i18n)의 stamps.hero.0~3에 있다.
const HERO: Record<0 | 1 | 2 | 3, { expression: PaminiExpression; motion: PaminiMotion; say: MessageKey }> = {
  0: { expression: 'sleepy', motion: 'float', say: 'stamps.hero.0' },
  1: { expression: 'default', motion: 'none', say: 'stamps.hero.1' },
  2: { expression: 'guide', motion: 'none', say: 'stamps.hero.2' },
  3: { expression: 'excited', motion: 'bounce', say: 'stamps.hero.3' },
};

/** 도장 칸: 오늘 밤 목표(세 곳)까지 몇 칸 찼는지 */
export function Lamps({ count, size = 'md' }: { count: number; size?: 'sm' | 'md' }) {
  const t = useT();
  const dim = size === 'sm' ? 'h-3.5 w-3.5' : 'h-6 w-6';
  return (
    <span className="inline-flex items-center gap-1.5" role="img" aria-label={t('stamps.lampsAria', { count, goal: TRAIL_GOAL })}>
      {Array.from({ length: TRAIL_GOAL }, (_, i) => (
        <span key={i} className={`${dim} rounded-full border ${i < count ? 'border-lamp-500 bg-lamp-400' : 'border-tint/20 bg-tint/5'}`} />
      ))}
    </span>
  );
}

function StampRow({ stamp, index }: { stamp: Stamp; index?: number }) {
  const t = useT();
  return (
    <li className="flex items-center gap-3 py-2.5">
      {index != null ? <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-lamp-400 text-sm font-bold tabular-nums text-ink-900">{index + 1}</span> : null}
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-center gap-1.5 text-[15px] font-semibold text-ink-900">
          <Link href={`/events/${stamp.slotId}`} className="link">
            {stamp.title}
          </Link>
          {stamp.sample ? <SampleBadge label={t('sample.short')} t={t} /> : null}
        </p>
        <p className="text-[13px] text-ink-600">
          {stamp.placeName} · {stamp.district} · {kstTimeStr(new Date(stamp.at))}
        </p>
      </div>
    </li>
  );
}

function NextCard({ e, when, where }: { e: NextEvent; when: string; where: string }) {
  const t = useT();
  return (
    <li>
      <Link href={`/events/${e.id}`} className="card flex items-center gap-3 !py-3">
        <span className={`shrink-0 rounded-md px-2 py-1 text-xs font-bold ${e.bucket === 'NOW' ? 'bg-night-900 text-surface' : e.bucket === 'SOON' ? 'bg-lamp-300 text-ink-900' : 'bg-tint/8 text-ink-900'}`}>{when}</span>
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-1.5 text-[15px] font-semibold text-ink-900">
            {e.title}
            {e.isSample ? <SampleBadge label={t('sample.short')} t={t} /> : null}
          </span>
          <span className="block text-[13px] text-ink-600">
            {e.placeName} · {where}
          </span>
        </span>
      </Link>
    </li>
  );
}

const tonightWhen = (e: NextEvent, t: Translate) => (e.bucket === 'NOW' ? t('event.nowShort') : e.startTime);
const walkWhere = (e: NextEvent, t: Translate) => (e.distanceM < 30 ? t('stamps.samePlace') : t('stamps.walk', { m: e.distanceM.toLocaleString('ko-KR'), min: e.walkMin }));
const km = (m: number, t: Translate) => t('stamps.km', { km: (m / 1000).toFixed(1) });

/** 다음 갈 곳. 이미 도장을 찍은 곳은 뺀다. 걸어갈 곳이 없으면 오늘 밤의 다른 동네와 이번 주의 근처 일정을 대신 보여 준다. */
function NextList({ next, stamped }: { next: NextPlaces; stamped: Set<string> }) {
  const t = useT();
  const fresh = (list: NextEvent[], n: number) => list.filter((e) => !stamped.has(e.id)).slice(0, n);
  const near = fresh(next.near, 3);
  const far = near.length ? [] : fresh(next.far, 3);
  const later = near.length ? [] : fresh(next.later, 2);
  return (
    <section aria-labelledby="next-title" className="mb-6">
      <h2 id="next-title" className="section-title mb-2">
        {t('stamps.next.title')}
      </h2>
      {near.length ? (
        <>
          <ul className="grid gap-2">
            {near.map((e) => (
              <NextCard key={e.id} e={e} when={tonightWhen(e, t)} where={walkWhere(e, t)} />
            ))}
          </ul>
          <p className="mt-1.5 text-xs text-ink-600">{t('stamps.next.walkNote')}</p>
        </>
      ) : (
        <>
          <p className="mb-3 text-sm text-ink-600">{t('stamps.next.noneNear', { place: next.fromPlace })}</p>
          {later.length ? (
            <>
              <h3 className="mb-1.5 text-sm font-bold text-ink-900">{t('stamps.next.later')}</h3>
              <ul className="mb-3 grid gap-2">
                {later.map((e) => (
                  <NextCard key={e.id} e={e} when={`${e.dayLabel} ${e.startTime}`} where={walkWhere(e, t)} />
                ))}
              </ul>
            </>
          ) : null}
          {far.length ? (
            <>
              <h3 className="mb-1.5 text-sm font-bold text-ink-900">{t('stamps.next.far')}</h3>
              <ul className="grid gap-2">
                {far.map((e) => (
                  <NextCard key={e.id} e={e} when={tonightWhen(e, t)} where={`${e.district} · ${km(e.distanceM, t)}`} />
                ))}
              </ul>
            </>
          ) : null}
          {!later.length && !far.length ? (
            <Link href="/" className="link text-sm">
              {t('stamps.next.all')}
            </Link>
          ) : null}
        </>
      )}
    </section>
  );
}

/**
 * 밤 도장판. 도장은 이 기기에만 있다.
 * next: 방금 다녀온 곳에서 이어 갈 곳(서버가 계산), board: 동네 순위(서버가 그린 구역)
 */
export function StampBoard({ next, board }: { next: NextPlaces | null; board: ReactNode }) {
  const { stamps, clear } = useStamps();
  const t = useT();
  const locale = useLocale();
  const [confirming, setConfirming] = useState(false);
  const trail = useMemo(() => tonightTrail(stamps, new Date()), [stamps]);
  const level = trailLevel(trail.length);
  const hero = HERO[level];
  const lit = useMemo(() => litDistricts(stamps), [stamps]);
  const stamped = useMemo(() => new Set(stamps.map((s) => s.slotId)), [stamps]);
  const tonight = nightDayStr(new Date());
  const past = useMemo(() => nightsOf(stamps).filter((n) => n.night !== tonight).slice(0, 12), [stamps, tonight]);

  const markers = useMemo<MapMarker[]>(
    () =>
      trail.map((s, i) => ({
        id: s.slotId,
        lat: s.lat,
        lng: s.lng,
        title: `${i + 1}. ${s.title}`,
        lines: [s.placeName, kstTimeStr(new Date(s.at))],
        href: `/events/${s.slotId}`,
        linkLabel: t('common.viewEvent'),
        pin: i === trail.length - 1 ? 'recommend' : 'event',
      })),
    [trail, t],
  );
  const path = useMemo(() => trail.map((s) => [s.lat, s.lng] as [number, number]), [trail]);
  const last = trail[trail.length - 1];

  return (
    <>
      <section aria-label={t('nav.tonight')} className="card mb-6 flex items-center gap-3">
        <Pamini expression={hero.expression} glow={level} motion={hero.motion} size={88} />
        <div className="min-w-0 flex-1">
          <p className="text-[17px] font-bold leading-snug text-ink-900">{t(hero.say, { n: trail.length })}</p>
          <p className="mt-2 flex items-center gap-2 text-sm text-ink-600">
            <Lamps count={Math.min(trail.length, TRAIL_GOAL)} />
            <span className="tabular-nums">{t('stamps.tonightCount', { n: trail.length })}</span>
          </p>
        </div>
      </section>

      {next ? (
        <NextList next={next} stamped={stamped} />
      ) : last ? (
        <Link href={`/stamps?from=${last.slotId}`} className="btn btn-primary mb-6 w-full">
          {t('stamps.findNext')}
        </Link>
      ) : (
        <Link href="/" className="btn btn-primary mb-6 w-full">
          {t('stamps.seeTonight')}
        </Link>
      )}

      {trail.length ? (
        <section aria-labelledby="trail-title" className="mb-6">
          <h2 id="trail-title" className="section-title mb-2">
            {t('stamps.trail.title')}
          </h2>
          <LeafletMap ariaLabel={t('stamps.trail.mapAria')} markers={markers} path={path} height={220} />
          <ol className="card mt-3 divide-y divide-tint/8 !py-1">
            {trail.map((s, i) => (
              <StampRow key={s.slotId} stamp={s} index={i} />
            ))}
          </ol>
        </section>
      ) : null}

      <section aria-labelledby="lit-title" className="mb-6">
        <h2 id="lit-title" className="section-title mb-2">
          {t('stamps.lit.title')}{' '}
          <span className="text-sm font-semibold tabular-nums text-ink-600">
            {lit.size} / {DISTRICTS.length}
          </span>
        </h2>
        <ul className="flex flex-wrap gap-1.5">
          {DISTRICTS.map((d) => (
            <li key={d} className={`rounded-full px-2.5 py-1 text-xs font-semibold ${lit.has(d) ? 'bg-lamp-400 text-ink-900' : 'bg-tint/5 text-ink-600'}`}>
              {d}
              {lit.has(d) ? <span className="sr-only">{t('stamps.lit.sr')}</span> : null}
            </li>
          ))}
        </ul>
      </section>

      {board}

      {past.length ? (
        <section aria-labelledby="past-title" className="mb-6">
          <h2 id="past-title" className="section-title mb-2">
            {t('stamps.past.title')}
          </h2>
          <ul className="grid gap-2">
            {past.map((n) => (
              <li key={n.night} className="card !py-2">
                <p className="pt-1.5 text-sm font-semibold text-ink-900">
                  {formatKstDate(fromKst(n.night, '12:00')!, locale)} · {t('count.spots', { n: n.stamps.length })}
                </p>
                <ul className="divide-y divide-tint/8">
                  {n.stamps.map((s) => (
                    <StampRow key={s.slotId} stamp={s} />
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section aria-label={t('stamps.storage.aria')} className="text-[13px] leading-relaxed text-ink-600">
        <p>{t('stamps.storage.note')}</p>
        {stamps.length ? (
          confirming ? (
            <p className="mt-2 flex flex-wrap items-center gap-2">
              <span className="font-semibold text-ink-900">{t('stamps.clear.confirm', { n: stamps.length })}</span>
              <button
                type="button"
                className="btn btn-danger btn-sm"
                onClick={() => {
                  clear();
                  setConfirming(false);
                }}
              >
                {t('stamps.clear.yes')}
              </button>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setConfirming(false)}>
                {t('common.cancel')}
              </button>
            </p>
          ) : (
            <button type="button" className="btn btn-ghost btn-sm mt-1 !px-0 text-ink-600 underline" onClick={() => setConfirming(true)}>
              {t('stamps.clear.all')}
            </button>
          )
        ) : null}
      </section>
    </>
  );
}

/** 첫 화면의 도장판 입구: 오늘 밤 몇 곳을 이었는지 한 줄로 보여 준다. */
export function StampEntry() {
  const { stamps } = useStamps();
  const t = useT();
  const count = tonightTrail(stamps, new Date()).length;
  return (
    <Link href="/stamps" className="card mt-3 flex min-h-14 items-center gap-3 !py-3">
      <Lamps count={Math.min(count, TRAIL_GOAL)} size="sm" />
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-semibold text-ink-900">{t('stamps.title')}</span>
        <span className="block text-[13px] text-ink-600">{count > 0 ? t('stamps.entry.active', { n: count }) : t('stamps.entry.idle')}</span>
      </span>
      <span aria-hidden className="text-ink-300">
        ›
      </span>
    </Link>
  );
}
