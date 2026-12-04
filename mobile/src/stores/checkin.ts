// 방문 확인(QR)의 기기 토큰. 슬롯의 방문 확인 코드마다 무작위 값을 하나 만들어 기기에 두고,
// 같은 기기가 같은 슬롯에 두 번 응답하지 못하게 서버로 함께 보낸다. 사람을 식별하는 값이 아니다.
import * as Crypto from 'expo-crypto';
import { createDeviceStore } from './createStore';

export interface CheckinRecord {
  token: string;
  /** 이 기기에서 이미 방문 확인을 마쳤는지 */
  done?: boolean;
}

type CheckinMap = Record<string, CheckinRecord>;

export const checkinStore = createDeviceStore<CheckinMap>('bamjari:checkin', {}, (raw) => {
  const out: CheckinMap = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const [code, v] of Object.entries(raw as Record<string, unknown>)) {
    const r = v as Partial<CheckinRecord> | null;
    if (r && typeof r.token === 'string') out[code] = { token: r.token, done: r.done === true };
  }
  return out;
});

/** 그 코드의 토큰을 돌려준다. 없으면 새로 만들어 저장한다. */
export function checkinTokenFor(code: string): string {
  const cur = checkinStore.get()[code];
  if (cur) return cur.token;
  const token = Crypto.randomUUID();
  checkinStore.update((m) => ({ ...m, [code]: { token } }));
  return token;
}

/** 제출이 성공한 뒤에 부른다. */
export function markCheckinDone(code: string) {
  const token = checkinTokenFor(code);
  checkinStore.update((m) => ({ ...m, [code]: { token, done: true } }));
}

export function useCheckin(code: string): CheckinRecord | null {
  return checkinStore.useValue()[code] ?? null;
}
