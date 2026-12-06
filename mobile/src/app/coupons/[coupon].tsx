// 쿠폰 한 장(/coupons/{쿠폰 코드}): 가게에서 보여 주는 화면. 가게 직원이 가게 번호 4자리를 입력하면 사용 처리된다.
// 쿠폰은 그 밤이 끝날 때까지(다음 날 6시) 쓸 수 있고 한 번만 쓸 수 있다.
import { formatKstShort } from '@shared/time';
import { useQueryClient } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { isApiError } from '@/api/client';
import { Button, Card, Day, Notice, SampleBadge, Screen, Text, TextField, YachiNote } from '@/components';
import { useCoupon } from '@/features/citizen/api';
import { redeemCoupon } from '@/features/citizen/checkin';
import { ErrorNote, Loading, errorText } from '@/features/citizen/ui';
import { useLocale, useT } from '@/i18n';
import { colors, radius } from '@/theme';

export default function CouponScreen() {
  const { coupon: code } = useLocalSearchParams<{ coupon: string }>();
  const t = useT();
  const locale = useLocale();
  const qc = useQueryClient();
  const { data: c, error, isPending, refetch } = useCoupon(code);
  const [staff, setStaff] = useState(false);
  const [pin, setPin] = useState('');
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);

  const use = async () => {
    if (busy || pin.length !== 4) return;
    setBusy(true);
    setFailure(null);
    try {
      const next = await redeemCoupon(code, pin);
      qc.setQueryData(['coupon', code], next);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
    } catch (e) {
      setFailure(errorText(e, t));
      // 이미 썼거나 기한이 지났을 수 있으니 상태를 다시 받는다
      if (isApiError(e) && e.status === 409) void refetch();
    } finally {
      setBusy(false);
    }
  };

  if (!c) {
    const notFound = isApiError(error) && error.isNotFound;
    return (
      <Screen title={t('m.coupon.title')} backLabel={t('stamps.title')}>
        {isPending ? (
          <Loading />
        ) : notFound ? (
          <Card>
            <YachiNote expression="surprised" title={t('m.coupon.notFound')} label={t('pamini.surprised')} />
          </Card>
        ) : (
          <Card>
            <ErrorNote error={error} onRetry={() => void refetch()} />
          </Card>
        )}
      </Screen>
    );
  }

  const active = c.state === 'ACTIVE';
  return (
    <Screen title={t('m.coupon.title')} backLabel={t('stamps.title')}>
      {/* 쿠폰 겉면: 밝은 화면과 밤 화면에서 같은 노란 면이다 */}
      <View style={[styles.ticket, !active && styles.ticketOff]} accessible accessibilityLabel={`${c.shop.name}, ${c.benefit}, ${t(`m.coupon.state.${c.state}`)}`}>
        <Day>
          <View style={styles.top}>
            <Text variant="label" weight="bold" color="ink700" style={styles.shrink} numberOfLines={1}>
              {c.placeName} · {t(`shop.cat.${c.shop.category}`)}
            </Text>
            {c.sample ? <SampleBadge label={t('sample.short')} /> : null}
          </View>
          <Text variant="title" style={styles.shop}>
            {c.shop.name}
          </Text>
          <Text variant="lead" weight="bold" color="ink800">
            {c.benefit}
          </Text>
          {c.shop.address ? (
            <Text variant="label" color="ink700" style={styles.address}>
              {c.shop.address}
            </Text>
          ) : null}
          <View style={styles.cut} />
          <View style={styles.bottom}>
            <Text weight="heavy" tabular style={styles.code} selectable>
              {c.code}
            </Text>
            <View style={styles.state}>
              <Text variant="label" weight="bold" color={active ? 'ink900' : 'ink700'}>
                {t(`m.coupon.state.${c.state}`)}
              </Text>
              <Text variant="caption" color="ink700" tabular>
                {c.redeemedAt ? t('m.coupon.usedAt', { time: formatKstShort(new Date(c.redeemedAt), locale) }) : t('m.coupon.until', { time: formatKstShort(new Date(c.expiresAt), locale) })}
              </Text>
            </View>
          </View>
        </Day>
      </View>

      {active ? (
        staff ? (
          <Card style={styles.staff}>
            <TextField
              label={t('m.coupon.pin')}
              value={pin}
              onChangeText={(v) => {
                setPin(v.replace(/\D/g, '').slice(0, 4));
                setFailure(null);
              }}
              keyboardType="number-pad"
              maxLength={4}
              secureTextEntry
              autoFocus
              error={failure}
            />
            <Button title={t('m.coupon.use')} loading={busy} disabled={pin.length !== 4} onPress={() => void use()} style={styles.useButton} />
          </Card>
        ) : (
          <>
            <Notice style={styles.staff}>{t('m.coupon.show')}</Notice>
            <Button title={t('m.coupon.staff')} onPress={() => setStaff(true)} style={styles.useButton} />
          </>
        )
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  shrink: { flexShrink: 1 },
  ticket: { borderRadius: 26, backgroundColor: colors.lamp300, paddingHorizontal: 20, paddingTop: 18, paddingBottom: 16 },
  ticketOff: { backgroundColor: colors.night100 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  shop: { marginTop: 6, marginBottom: 4 },
  address: { marginTop: 4 },
  cut: { height: 0, marginVertical: 16, borderTopWidth: 2, borderStyle: 'dashed', borderColor: 'rgba(21, 23, 59, 0.28)' },
  bottom: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  code: { fontSize: 30, lineHeight: 36, letterSpacing: 4 },
  state: { alignItems: 'flex-end', gap: 1 },
  staff: { marginTop: 16 },
  useButton: { marginTop: 12, borderRadius: radius.lg },
});
