// 쿠폰 받을 가게 고르기(/coupons/pick/{방문 확인 코드}): 방문 확인을 마친 뒤, 그 거점의 참여 상점 가운데 한 곳의 쿠폰을 받는다.
// 방문 확인 한 번에 한 장이다. 이미 받았으면 서버가 처음 받은 쿠폰을 돌려주므로 그 쿠폰 화면으로 간다.
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Card, Notice, Screen, YachiNote } from '@/components';
import { useCheckinTarget } from '@/features/citizen/api';
import { issueCoupon } from '@/features/citizen/checkin';
import { ShopRow } from '@/features/citizen/Shops';
import { ErrorNote, Loading, errorText } from '@/features/citizen/ui';
import { useT } from '@/i18n';

export default function CouponPickScreen() {
  const { code } = useLocalSearchParams<{ code: string }>();
  const t = useT();
  const router = useRouter();
  const { data: target, error, isPending, refetch } = useCheckinTarget(code);
  const [busy, setBusy] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);

  const pick = async (shopId: string) => {
    if (busy) return;
    setBusy(shopId);
    setFailure(null);
    try {
      const coupon = await issueCoupon(code, shopId);
      router.replace(`/coupons/${coupon.code}` as Href);
    } catch (e) {
      setFailure(errorText(e, t));
    } finally {
      setBusy(null);
    }
  };

  return (
    <Screen title={t('m.coupon.pickTitle')} subtitle={target ? target.place.name : undefined} backLabel={t('stamps.title')}>
      {!target ? (
        isPending ? (
          <Loading />
        ) : (
          <Card>
            <ErrorNote error={error} onRetry={() => void refetch()} />
          </Card>
        )
      ) : target.shops.length === 0 ? (
        <Card>
          <YachiNote expression="sleepy" title={t('m.coupon.none')} label={t('pamini.sleepy')} />
        </Card>
      ) : (
        <View style={styles.rows}>
          {failure ? <Notice tone="warn">{failure}</Notice> : null}
          {target.shops.map((s) => (
            <ShopRow key={s.id} shop={s} busy={busy !== null} onPress={() => void pick(s.id)} />
          ))}
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  rows: { gap: 8 },
});
