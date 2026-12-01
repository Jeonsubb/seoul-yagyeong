'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import type { EventItem } from '@/lib/services/events';
import { EventCard } from './EventCard';
import { useFavorites } from './Favorites';
import { PaminiEmpty, PaminiError, PaminiLoading } from './pamini/PaminiSays';

export function FavoritesList() {
  const { ids } = useFavorites();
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
  }, [key, mounted]);

  if (error) {
    return (
      <PaminiError title="앗, 찜 목록을 못 불러왔어">
        <p>잠시 뒤에 다시 시도해 주세요.</p>
      </PaminiError>
    );
  }
  if (!mounted || events === null) return <PaminiLoading text="찜한 자리를 찾는 중이야…" />;

  const shown = events.filter((e) => ids.includes(e.id));
  if (shown.length === 0) {
    return (
      <PaminiEmpty title="아직 찜한 콘텐츠가 없어요">
        <p>
          <Link href="/" className="link">
            오늘 밤 열리는 콘텐츠
          </Link>
          에서 하트를 눌러 보세요.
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
            지난 콘텐츠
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
