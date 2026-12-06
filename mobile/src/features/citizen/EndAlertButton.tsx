// "끝나면 알려 주기": 문화행사가 끝나는 시각에 근처 골목의 열린 자리를 알려 주는 알림을 켜고 끈다.
// 끝나는 시각은 원문 시간 표기에서 읽는다. 읽을 수 없으면 시각을 고르게 한다. 오늘 열리고 아직 끝나지 않은 행사에만 보인다.
import { MAX_HOP_M } from '@shared/domain/course';
import { endMinuteOf } from '@shared/domain/outside';
import { walkMinutes } from '@shared/domain/trail';
import { haversineM } from '@shared/geo';
import { addDaysKst, fromKst, kstDateStr, kstTimeStr } from '@shared/time';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Day, Icon, NIGHT, Notice, Text, useNight } from '@/components';
import { useT } from '@/i18n';
import { colors, radius, tint } from '@/theme';
import { useEvents, type OutsideItem } from './api';
import { cancelEndAlert, scheduleEndAlert, useEndAlert } from './endAlert';
import { useNow } from './ui';

/** 끝나는 시각을 읽지 못했을 때 고르는 시각(분) */
const PICKS = [20 * 60, 21 * 60, 22 * 60, 23 * 60];

const hhmm = (minute: number) => `${String(Math.floor(minute / 60) % 24).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}`;

export function EndAlertButton({ item }: { item: Pick<OutsideItem, 'id' | 'title' | 'lat' | 'lng' | 'startDate' | 'endDate' | 'timeText' | 'source'> }) {
  const t = useT();
  const night = useNight();
  const now = useNow();
  const events = useEvents().data?.events ?? [];
  const alert = useEndAlert(item.id, now);
  const [picking, setPicking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [denied, setDenied] = useState(false);

  const today = kstDateStr(now);
  const onToday = item.source === 'CULTURE_EVENT' && !!item.startDate && !!item.endDate && item.startDate <= today && today <= item.endDate;
  const parsed = endMinuteOf(item.timeText);
  /** 오늘의 그 시각(자정을 넘기면 다음 날) */
  const dateAt = (minute: number) => {
    const day = minute >= 24 * 60 ? addDaysKst(today, 1) : today;
    return fromKst(day, hhmm(minute))!;
  };
  const known = parsed != null && dateAt(parsed).getTime() > now.getTime() ? parsed : null;
  const picks = PICKS.filter((m) => dateAt(m).getTime() > now.getTime());
  if (!onToday || (!alert && known == null && picks.length === 0)) return null;

  const turnOn = async (minute: number) => {
    if (busy) return;
    setBusy(true);
    setDenied(false);
    try {
      // 알림 문구: 지금 기준으로, 걸어갈 수 있는 거리에서 오늘 밤 열리는 자리
      const near = events
        .filter((e) => e.bucket === 'NOW' || e.bucket === 'SOON')
        .map((e) => ({ e, m: haversineM(item.lat, item.lng, e.place.lat, e.place.lng) }))
        .filter((x) => x.m <= MAX_HOP_M)
        .sort((a, b) => a.m - b.m);
      const body = near.length ? t('m.alert.body', { place: near[0].e.place.name, min: walkMinutes(near[0].m), n: near.length }) : t('m.alert.bodyNone');
      const res = await scheduleEndAlert({ id: item.id, at: dateAt(minute), title: t('m.alert.title'), body });
      if (res === 'denied') setDenied(true);
      else setPicking(false);
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.wrap}>
      <Pressable
        accessibilityRole="switch"
        accessibilityState={{ checked: !!alert, busy }}
        accessibilityLabel={alert ? t('m.alert.on', { time: kstTimeStr(new Date(alert.at)) }) : t('m.alert.ask')}
        onPress={() => (alert ? void cancelEndAlert(item.id) : known != null ? void turnOn(known) : setPicking(!picking))}
        style={({ pressed }) => [styles.button, night && styles.buttonNight, alert && styles.buttonOn, pressed && styles.pressed]}
      >
        {alert ? (
          <Day>
            <Icon name="check" size={18} strokeWidth={2.6} color="ink900" />
            <Text variant="body" weight="bold" style={styles.label}>
              {t('m.alert.on', { time: kstTimeStr(new Date(alert.at)) })}
            </Text>
          </Day>
        ) : (
          <>
            <Icon name="bell" size={18} strokeWidth={2.1} color="night700" />
            <Text variant="body" weight="bold" style={styles.label}>
              {t('m.alert.ask')}
              {known != null ? ` · ${hhmm(known)}` : ''}
            </Text>
          </>
        )}
      </Pressable>
      {picking && !alert ? (
        <View style={styles.picks} accessibilityRole="radiogroup" accessibilityLabel={t('m.alert.pick')}>
          <Text variant="label" weight="semibold" color="ink600">
            {t('m.alert.pick')}
          </Text>
          <View style={styles.pickRow}>
            {picks.map((m) => (
              <Pressable key={m} accessibilityRole="radio" accessibilityLabel={hhmm(m)} onPress={() => void turnOn(m)} style={({ pressed }) => [styles.pick, night && styles.buttonNight, pressed && styles.pressed]}>
                <Text variant="label" weight="bold" tabular>
                  {hhmm(m)}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>
      ) : null}
      {denied ? <Notice tone="warn">{t('m.alert.denied')}</Notice> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  pressed: { opacity: 0.6 },
  wrap: { gap: 10, marginTop: 14 },
  button: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: radius.lg, backgroundColor: tint(0.07), paddingHorizontal: 16 },
  buttonNight: { backgroundColor: NIGHT.fill },
  buttonOn: { backgroundColor: colors.lamp300 },
  label: { flexShrink: 1 },
  picks: { gap: 8 },
  pickRow: { flexDirection: 'row', gap: 8 },
  pick: { height: 40, minWidth: 64, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill, backgroundColor: tint(0.07), paddingHorizontal: 14 },
});
