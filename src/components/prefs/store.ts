'use client';

// 시민의 맞춤 설정: 연령대와 큰 글씨. 찜·도장과 마찬가지로 기기(localStorage)에만 저장하고 서버로 보내지 않는다.
import { useCallback, useSyncExternalStore } from 'react';
import type { AgeBandKey } from '@/lib/domain/fees';

export interface Prefs {
  /** 고른 연령대. 고르지 않았으면 null */
  age: AgeBandKey | null;
  /** 큰 글씨 */
  bigText: boolean;
}

const KEY = 'bamjari:prefs';
const DEFAULT: Prefs = { age: null, bigText: false };
const AGES: readonly string[] = ['A10', 'A20', 'A30', 'A40', 'A50'];
const listeners = new Set<() => void>();
let cache: Prefs | null = null;

function read(): Prefs {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Prefs>;
    return { age: typeof v.age === 'string' && AGES.includes(v.age) ? (v.age as AgeBandKey) : null, bigText: v.bigText === true };
  } catch {
    return DEFAULT;
  }
}

const getSnapshot = () => (cache ??= read());
const getServerSnapshot = () => DEFAULT;

/** 큰 글씨는 문서 전체의 기준 글자 크기를 키운다(globals.css의 html.bigtext). */
export function applyPrefs(p: Prefs) {
  document.documentElement.classList.toggle('bigtext', p.bigText);
}

function write(p: Prefs) {
  cache = p;
  try {
    localStorage.setItem(KEY, JSON.stringify(p));
  } catch {
    // 저장소를 쓸 수 없으면 이 화면에서만 유지된다.
  }
  applyPrefs(p);
  listeners.forEach((l) => l());
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY) {
      cache = read();
      applyPrefs(cache);
      cb();
    }
  };
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(cb);
    window.removeEventListener('storage', onStorage);
  };
}

export function usePrefs() {
  const prefs = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const setAge = useCallback((age: AgeBandKey | null) => write({ ...getSnapshot(), age }), []);
  const setBigText = useCallback((bigText: boolean) => write({ ...getSnapshot(), bigText }), []);
  return { prefs, setAge, setBigText };
}

/** 저장된 설정을 읽어 문서에 적용한다(앱이 뜰 때 한 번). */
export function loadAndApplyPrefs() {
  applyPrefs(getSnapshot());
}
