// 행사 종료 알림: 문화행사가 끝나는 시각에 "근처 골목에 지금 열린 자리"를 기기 알림으로 알려 준다.
// 시민은 로그인하지 않으므로 서버가 보내는 푸시가 아니라 기기가 스스로 울리는 예약 알림이다(서버에 아무것도 남지 않는다).
// 알림 문구는 예약하는 순간의 정보로 만든다. 알림을 누르면 오늘 밤 화면이 열려 지금의 코스를 보여 준다.
import * as Notifications from 'expo-notifications';
import { createDeviceStore } from '@/stores/createStore';

export interface EndAlert {
  /** 예약한 알림의 id(취소할 때 쓴다) */
  notificationId: string;
  /** 울리는 시각(ISO) */
  at: string;
}

type AlertMap = Record<string, EndAlert>;

/** 행사 id → 예약한 알림 */
export const endAlertStore = createDeviceStore<AlertMap>('bamjari:endAlerts', {}, (raw) => {
  const out: AlertMap = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const [id, v] of Object.entries(raw as Record<string, unknown>)) {
    const r = v as Partial<EndAlert> | null;
    if (r && typeof r.notificationId === 'string' && typeof r.at === 'string') out[id] = { notificationId: r.notificationId, at: r.at };
  }
  return out;
});

// 앱을 보고 있을 때도 알림을 띄운다
Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
});

/** 아직 울리지 않은 예약. 지난 예약은 없는 것으로 본다 */
export function useEndAlert(id: string, now: Date): EndAlert | null {
  const a = endAlertStore.useValue()[id];
  return a && Date.parse(a.at) > now.getTime() ? a : null;
}

/**
 * 종료 시각에 알림을 예약한다. 알림 권한이 없으면 묻고, 거절하면 'denied'를 돌려준다.
 * 같은 행사에 예약이 있으면 바꾼다.
 */
export async function scheduleEndAlert(input: { id: string; at: Date; title: string; body: string }): Promise<'ok' | 'denied'> {
  let perm = await Notifications.getPermissionsAsync();
  if (!perm.granted && perm.canAskAgain) perm = await Notifications.requestPermissionsAsync();
  if (!perm.granted) return 'denied';
  await cancelEndAlert(input.id);
  const notificationId = await Notifications.scheduleNotificationAsync({
    content: { title: input.title, body: input.body, data: { kind: 'endAlert', id: input.id } },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: input.at },
  });
  endAlertStore.update((m) => ({ ...m, [input.id]: { notificationId, at: input.at.toISOString() } }));
  return 'ok';
}

export async function cancelEndAlert(id: string): Promise<void> {
  const cur = endAlertStore.get()[id];
  if (!cur) return;
  await Notifications.cancelScheduledNotificationAsync(cur.notificationId).catch(() => undefined);
  endAlertStore.update((m) => Object.fromEntries(Object.entries(m).filter(([k]) => k !== id)));
}

/** 종료 알림을 눌렀을 때 부를 함수를 건다. 돌려주는 함수로 해제한다 */
export function onEndAlertTap(fn: () => void): () => void {
  const sub = Notifications.addNotificationResponseReceivedListener((res) => {
    if ((res.notification.request.content.data as { kind?: string } | null)?.kind === 'endAlert') fn();
  });
  return () => sub.remove();
}
