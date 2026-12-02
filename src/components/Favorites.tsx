'use client';

import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { useT } from '@/lib/i18n/LocaleProvider';
import { IconHeart, IconShare } from './ui/icons';

// 찜: 로그인 없이 쓰도록 기기(localStorage)에만 저장한다. 서버로 보내지 않는다.
const KEY = 'bamjari:favorites';
const listeners = new Set<() => void>();

function read(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(v) ? v.filter((x) => typeof x === 'string').slice(0, 200) : [];
  } catch {
    return [];
  }
}

let cache: string[] | null = null;
const getSnapshot = () => (cache ??= read());
const getServerSnapshot = () => EMPTY;
const EMPTY: string[] = [];

function write(ids: string[]) {
  cache = ids;
  try {
    localStorage.setItem(KEY, JSON.stringify(ids));
  } catch {}
  listeners.forEach((l) => l());
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY) {
      cache = read();
      cb();
    }
  };
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(cb);
    window.removeEventListener('storage', onStorage);
  };
}

export function useFavorites() {
  const ids = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const toggle = useCallback((id: string) => {
    const cur = getSnapshot();
    write(cur.includes(id) ? cur.filter((x) => x !== id) : [id, ...cur]);
  }, []);
  return { ids, toggle };
}

export function FavoriteButton({ id, title, compact = false }: { id: string; title: string; compact?: boolean }) {
  const { ids, toggle } = useFavorites();
  const t = useT();
  const on = ids.includes(id);
  return (
    <button
      type="button"
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        toggle(id);
      }}
      aria-pressed={on}
      aria-label={on ? t('fav.removeAria', { title }) : t('fav.addAria', { title })}
      className={`btn btn-sm ${compact ? 'btn-ghost !px-2' : 'btn-secondary'} ${on ? '!text-coral-500' : ''}`}
    >
      <IconHeart fill={on ? 'currentColor' : 'none'} />
      {compact ? null : on ? t('fav.saved') : t('fav.save')}
    </button>
  );
}

export function ShareButton({ title, text }: { title: string; text: string }) {
  const t = useT();
  const [msg, setMsg] = useState('');
  useEffect(() => {
    if (!msg) return;
    const t = setTimeout(() => setMsg(''), 2500);
    return () => clearTimeout(t);
  }, [msg]);
  const share = async () => {
    const url = window.location.href;
    try {
      if (navigator.share) {
        await navigator.share({ title, text, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setMsg(t('share.copied'));
    } catch (e) {
      if ((e as Error)?.name !== 'AbortError') setMsg(t('share.failed'));
    }
  };
  return (
    <span className="inline-flex items-center gap-2">
      <button type="button" onClick={share} className="btn btn-secondary btn-sm">
        <IconShare />
        {t('share.button')}
      </button>
      <span role="status" aria-live="polite" className="text-xs text-mint-600">
        {msg}
      </span>
    </span>
  );
}
