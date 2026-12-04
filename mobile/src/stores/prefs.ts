// 시민의 맞춤 설정: 연령대와 큰 글씨. 기기에만 저장하고 서버로 보내지 않는다(웹의 src/components/prefs/store.ts와 같은 모양).
import { AGE_BANDS, type AgeBandKey } from '@shared/domain/fees';
import { createDeviceStore } from './createStore';

export interface Prefs {
  /** 고른 연령대. 고르지 않았으면 null */
  age: AgeBandKey | null;
  /** 큰 글씨: 모든 글자를 1.12배로 키운다(components/Text.tsx) */
  bigText: boolean;
}

const DEFAULT: Prefs = { age: null, bigText: false };
const isAge = (v: unknown): v is AgeBandKey => AGE_BANDS.some((a) => a.key === v);

export const prefsStore = createDeviceStore<Prefs>('bamjari:prefs', DEFAULT, (raw) => {
  const v = (raw && typeof raw === 'object' ? raw : {}) as Partial<Record<keyof Prefs, unknown>>;
  return { age: isAge(v.age) ? v.age : null, bigText: v.bigText === true };
});

export function usePrefs() {
  const prefs = prefsStore.useValue();
  return {
    prefs,
    setAge: (age: AgeBandKey | null) => prefsStore.update((p) => ({ ...p, age })),
    setBigText: (bigText: boolean) => prefsStore.update((p) => ({ ...p, bigText })),
  };
}
