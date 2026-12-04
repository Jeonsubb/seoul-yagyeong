// 기기에만 두는 값(찜, 도장, 맞춤 설정, 언어, 방문 확인 토큰)을 담는 작은 저장소.
// AsyncStorage는 비동기라서, 앱이 뜰 때 한 번 읽어 메모리에 올려 두고(hydrate) 그 뒤로는 동기로 읽는다.
// 쓰기는 메모리에 먼저 반영하고 저장은 뒤에서 한다. 저장에 실패하면 이번 실행에서만 유지된다.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';

export interface DeviceStore<T> {
  /** 지금 값(동기). hydrate 전에는 기본값이다 */
  get(): T;
  set(next: T): void;
  update(fn: (prev: T) => T): void;
  subscribe(listener: () => void): () => void;
  /** 저장된 값을 읽어 온다. 루트 레이아웃이 화면을 그리기 전에 한 번 부른다 */
  hydrate(): Promise<void>;
  /** 값이 바뀌면 다시 그리는 훅 */
  useValue(): T;
}

const registry: DeviceStore<unknown>[] = [];

/**
 * @param key AsyncStorage 키
 * @param initial 저장된 값이 없거나 읽지 못했을 때의 값
 * @param parse 저장된 JSON을 검증해 값으로 바꾼다. 형식이 달라져도 앱이 죽지 않게 여기서 거른다
 */
export function createDeviceStore<T>(key: string, initial: T, parse: (raw: unknown) => T): DeviceStore<T> {
  let value = initial;
  const listeners = new Set<() => void>();

  const store: DeviceStore<T> = {
    get: () => value,
    set(next) {
      value = next;
      listeners.forEach((l) => l());
      AsyncStorage.setItem(key, JSON.stringify(next)).catch(() => undefined);
    },
    update(fn) {
      store.set(fn(value));
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    async hydrate() {
      try {
        const raw = await AsyncStorage.getItem(key);
        if (raw != null) value = parse(JSON.parse(raw));
      } catch {
        value = initial;
      }
      listeners.forEach((l) => l());
    },
    useValue: () => useSyncExternalStore(store.subscribe, store.get, store.get),
  };
  registry.push(store as DeviceStore<unknown>);
  return store;
}

/** 만들어진 저장소를 모두 읽어 온다. */
export async function hydrateDeviceStores(): Promise<void> {
  await Promise.all(registry.map((s) => s.hydrate()));
}
