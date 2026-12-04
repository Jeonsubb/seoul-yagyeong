// 찜: 로그인 없이 쓰도록 기기에만 저장한다. 서버로 보내지 않는다. 값은 콘텐츠(슬롯) id의 목록이고 최근에 찜한 것이 앞이다.
import { createDeviceStore } from './createStore';

const MAX = 200;

export const favoritesStore = createDeviceStore<string[]>('bamjari:favorites', [], (raw) =>
  Array.isArray(raw) ? raw.filter((x): x is string => typeof x === 'string').slice(0, MAX) : [],
);

export function useFavorites() {
  const ids = favoritesStore.useValue();
  return {
    ids,
    has: (id: string) => ids.includes(id),
    toggle: (id: string) =>
      favoritesStore.update((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : [id, ...cur].slice(0, MAX))),
  };
}
