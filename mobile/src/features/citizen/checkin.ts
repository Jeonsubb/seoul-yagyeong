// 방문 확인의 규칙: QR(또는 손으로 적은 값)에서 코드를 꺼내고, 기기 토큰과 함께 서버에 남긴 뒤 이 기기에 도장을 찍는다.
// 도장은 서버로 보내지 않는다. 서버에는 슬롯 id와 섞은 토큰의 해시만 남는다(docs/api.md).
import type { Stamp } from '@shared/domain/trail';
import { api } from '@/api/client';
import { checkinTokenFor, markCheckinDone, recordStamp } from '@/stores';
import type { CheckinAnswers, CheckinTarget } from './api';

const CODE = /^[A-Za-z0-9_-]{6,64}$/;

/**
 * QR의 내용이나 손으로 적은 값에서 방문 확인 코드를 꺼낸다. 알아볼 수 없으면 null.
 * 받는 형식: 웹의 방문 확인 주소({서버}/c/{코드}), 앱 링크(seoulyagyeong://c/{코드}, exp://…/--/c/{코드}), 코드만.
 */
export function parseCheckinInput(raw: string): string | null {
  const text = raw.trim();
  if (!text) return null;
  if (CODE.test(text)) return text;
  // 주소: 경로의 마지막이 /c/{코드}인 것만 받는다(뒤의 ?… #… 는 버린다)
  const m = /^[a-z][a-z0-9+.-]*:\/\/(?:[^?#]*\/)?c\/([A-Za-z0-9_-]{6,64})\/?(?:[?#].*)?$/i.exec(text);
  return m ? m[1] : null;
}

/**
 * 방문 확인을 남긴다. 성공하면(이미 남긴 기기라는 답도 포함) 이 기기에 "확인 완료"와 도장을 남긴다.
 * 받는 시간이 아니면 서버가 409와 화면 언어의 문장을 돌려주고, 그 오류를 그대로 던진다.
 */
export async function submitCheckin(code: string, target: CheckinTarget, answers: CheckinAnswers): Promise<{ slotId: string; already: boolean }> {
  const token = checkinTokenFor(code);
  const res = await api.post<{ slotId: string; already: boolean }>(`/checkins/${encodeURIComponent(code)}`, { token, reason: answers.reason, nextAction: answers.nextAction }, { auth: false });
  markCheckinDone(code);
  const stamp: Stamp = {
    slotId: target.slotId,
    title: target.title,
    placeName: target.place.name,
    district: target.place.district,
    lat: target.place.lat,
    lng: target.place.lng,
    at: new Date().toISOString(),
    sample: target.sample,
  };
  recordStamp(stamp);
  return res;
}
