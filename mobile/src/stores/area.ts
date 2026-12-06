// 고른 동네(자치구): 시민 첫 화면을 이 동네로 거른다. 기기에만 저장한다. null이면 서울 전체다.
import { isDistrict } from '@shared/districts';
import { createDeviceStore } from './createStore';

export const areaStore = createDeviceStore<string | null>('bamjari:area', null, (raw) => (isDistrict(raw) ? raw : null));

export function useArea() {
  const area = areaStore.useValue();
  return { area, setArea: (next: string | null) => areaStore.set(next) };
}
