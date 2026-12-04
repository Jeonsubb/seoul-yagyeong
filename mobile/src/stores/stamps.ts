// 밤 도장: 기기에만 저장한다. 서버로 보내지 않는다. 규칙(상한, 중복 처리)은 웹과 같은 src/lib/domain/trail.ts를 쓴다.
import { addStamp, parseStamps, type Stamp } from '@shared/domain/trail';
import { createDeviceStore } from './createStore';

export const stampsStore = createDeviceStore<Stamp[]>('bamjari:stamps', [], parseStamps);

/** 도장을 찍는다. 훅 밖(방문 확인 제출 뒤)에서도 쓴다. */
export function recordStamp(stamp: Stamp) {
  stampsStore.update((list) => addStamp(list, stamp));
}

export function useStamps() {
  const stamps = stampsStore.useValue();
  return { stamps, clear: () => stampsStore.set([]) };
}
