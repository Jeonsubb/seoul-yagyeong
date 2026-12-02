'use client';

// 밤 도장: 찜과 마찬가지로 기기(localStorage)에만 저장한다. 서버로 보내지 않는다.
import { useCallback, useSyncExternalStore } from 'react';
import { addStamp, parseStamps, type Stamp } from '@/lib/domain/trail';

const KEY = 'bamjari:stamps';
const EMPTY: Stamp[] = [];
const listeners = new Set<() => void>();
let cache: Stamp[] | null = null;

function read(): Stamp[] {
  try {
    return parseStamps(JSON.parse(localStorage.getItem(KEY) ?? '[]'));
  } catch {
    return [];
  }
}

const getSnapshot = () => (cache ??= read());
const getServerSnapshot = () => EMPTY;

function write(list: Stamp[]) {
  cache = list;
  try {
    localStorage.setItem(KEY, JSON.stringify(list));
  } catch {
    // 저장소를 쓸 수 없으면 이 화면에서만 유지된다.
  }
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

/** 도장을 찍는다. 훅 밖(폼 제출 뒤의 effect)에서도 쓴다. */
export function recordStamp(stamp: Stamp) {
  write(addStamp(getSnapshot(), stamp));
}

export function useStamps() {
  const stamps = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const clear = useCallback(() => write([]), []);
  return { stamps, clear };
}
