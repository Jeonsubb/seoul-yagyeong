// 첫 방문 안내(시민)를 봤는지. 기기에만 저장한다(웹의 localStorage 키 bamjari:onboarded:citizen과 같은 뜻).
import { useEffect, useState } from 'react';
import { createDeviceStore } from '@/stores';

const store = createDeviceStore<boolean>('bamjari:onboarded:citizen', false, (raw) => raw === true);

// 뿌리 레이아웃도 저장소를 모두 읽지만, 이 파일이 그보다 늦게 불려도 안내가 잘못 뜨지 않게 여기서도 읽고 끝났는지를 따로 기억한다
let hydrated = false;
const ready = store.hydrate().then(() => {
  hydrated = true;
});

/** seen이 null이면 아직 저장된 값을 읽는 중이다(그동안은 안내를 띄우지 않는다). */
export function useOnboarding(): { seen: boolean | null; markSeen: () => void } {
  const value = store.useValue();
  const [isReady, setReady] = useState(hydrated);
  useEffect(() => {
    if (isReady) return;
    let alive = true;
    void ready.then(() => {
      if (alive) setReady(true);
    });
    return () => {
      alive = false;
    };
  }, [isReady]);
  return { seen: isReady ? value : null, markSeen: () => store.set(true) };
}

/** 처음 안내 다시 보기(앱 가이드) */
export function replayOnboarding() {
  store.set(false);
}
