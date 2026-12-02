'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useLocale, useT } from '@/lib/i18n/LocaleProvider';
import type { EventItem } from '@/lib/services/events';
import { EventCard } from './EventCard';
import { useFavorites } from './Favorites';
import { PaminiEmpty, PaminiError, PaminiLoading } from './pamini/PaminiSays';

export function FavoritesList() {
  const { ids } = useFavorites();
  const t = useT();
  // 카드의 날짜·유형 문구는 서버가 화면 언어로 만들어 준다. 언어를 바꾸면 다시 받아 온다.
  const locale = useLocale();
  const [events, setEvents] = useState<EventItem[] | null>(null);
  const [error, setError] = useState(false);
  const [mounted, setMounted] = useState(false);
  const key = ids.join(',');

  useEffect(() => setMounted(true), []);

  useEffect(() => {
    if (!mounted) return;
    if (!key) {
      setEvents([]);
      return;
    }
    let cancelled = false;
    setError(false);
    fetch(`/api/events?ids=${encodeURIComponent(key)}`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((d: { events: EventItem[] }) => !cancelled && setEvents(d.events))
      .catch(() => !cancelled && setError(true));
    return () => {
      cancelled = true;
    };
  }, [key, mounted, locale]);

  if (error) {
    return (
      <PaminiError title={t('fav.error.title')}>
        <p>{t('common.retryLater')}</p>
      </PaminiError>
    );
  }
  if (!mounted || events === null) return <PaminiLoading text={t('fav.loading')} />;

  const shown = events.filter((e) => ids.includes(e.id));
  if (shown.length === 0) {
    return (
      <PaminiEmpty title={t('fav.empty.title')}>
        <p>
          {t('fav.empty.pre')}
          <Link href="/" className="link">
            {t('fav.empty.link')}
          </Link>
          {t('fav.empty.post')}
        </p>
      </PaminiEmpty>
    );
  }
  const upcoming = shown.filter((e) => e.bucket !== null || new Date(e.startAt).getTime() > Date.now());
  const past = shown.filter((e) => !upcoming.includes(e));
  return (
    <div className="grid gap-6">
      {upcoming.length ? (
        <ul className="grid gap-3">
          {upcoming.map((e) => (
            <li key={e.id}>
              <EventCard event={e} />
            </li>
          ))}
        </ul>
      ) : null}
      {past.length ? (
        <section aria-labelledby="past-title">
          <h2 id="past-title" className="section-title mb-2">
            {t('fav.past')}
          </h2>
          <ul className="grid gap-3 opacity-70">
            {past.map((e) => (
              <li key={e.id}>
                <EventCard event={e} />
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
