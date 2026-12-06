// 알림 탭. 셀러와 호스트의 탭(app/(seller)/notifications.tsx, app/(host)/notifications.tsx)이 함께 쓴다.
// 알림의 href는 웹 화면의 경로라서, type과 href로 앱의 화면을 고른다(docs/api.md의 표). 안 읽은 수는 탭 바의 배지에도 나온다.
import { useQuery } from '@tanstack/react-query';
import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { Pressable, RefreshControl, StyleSheet, View } from 'react-native';
import { formatKstDateTime } from '@shared/time';
import { ROLE_HOME, useAppRole } from '@/auth/roles';
import { Button, Card, Icon, Screen, Text, YachiNote, NIGHT, useNight } from '@/components';
import { markAllNotificationsRead, notificationsQuery, type NotificationItem } from '@/features/manage/api';
import { announce, errorText } from '@/features/manage/format';
import { ErrorBlock, LoadingBlock, ResultLine } from '@/features/manage/ui';
import { colors, tint } from '@/theme';

/**
 * 알림을 누르면 갈 앱 화면. 갈 곳이 없으면 null.
 *   /manage/slots/{id}         → 슬롯 심사 (APPLICATION_RECEIVED, RECRUITING_CLOSED, SLOT_CONFIRMED, SALES_REPORTED, 호스트의 SLOT_COMPLETED·REVIEW_RECEIVED)
 *   /manage/places/{id}/edit   → 거점 정보·서류의 서류 칸 (호스트의 VERIFICATION_REVIEWED)
 *   /operator/profile          → 셀러 프로필 (셀러의 VERIFICATION_REVIEWED)
 *   /slots                     → 셀러의 자리 찾기 탭 (APPLICATION_REJECTED)
 *   /operator, /me, /manage    → 그 역할의 홈 탭 (셀러의 나머지 알림, ACCOUNT_APPROVED, ACCOUNT_SUSPENDED)
 */
export function notificationTarget(n: Pick<NotificationItem, 'type' | 'href'>, role: 'seller' | 'host'): Href | null {
  const href = n.href ?? '';
  const slot = /^\/manage\/slots\/([^/?#]+)/.exec(href);
  if (slot) return { pathname: '/manage/slots/[id]', params: { id: slot[1] } };
  const place = /^\/manage\/places\/([^/?#]+)(\/edit)?/.exec(href);
  if (place) return place[2] ? { pathname: '/manage/places/[id]/edit', params: { id: place[1], tab: 'docs' } } : { pathname: '/manage/places/[id]', params: { id: place[1] } };
  if (href.startsWith('/operator/profile')) return '/operator/profile';
  if (n.type === 'APPLICATION_REJECTED' || href === '/slots') return role === 'seller' ? '/(seller)/slots' : null;
  if (href.startsWith('/operator') || href === '/me' || href.startsWith('/manage') || n.type === 'ACCOUNT_APPROVED' || n.type === 'ACCOUNT_SUSPENDED') return ROLE_HOME[role];
  return null;
}

export function NotificationsScreen() {
  const router = useRouter();
  const appRole = useAppRole();
  const role = appRole === 'host' ? 'host' : 'seller';
  const { data, error, isPending, refetch, isRefetching } = useQuery(notificationsQuery());
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);

  const readAll = async () => {
    setBusy(true);
    setFailed(null);
    try {
      await markAllNotificationsRead();
      announce('모두 읽음으로 바꿨어요.');
    } catch (e) {
      const text = errorText(e, '읽음으로 바꾸지 못했어요.');
      setFailed(text);
      announce(text);
    } finally {
      setBusy(false);
    }
  };

  const unread = data?.unread ?? 0;
  return (
    <Screen
      title="알림"
      subtitle={data ? (unread ? `안 읽은 알림 ${unread}개` : '모두 읽었어요.') : undefined}
      scrollProps={{ refreshControl: <RefreshControl refreshing={isRefetching} onRefresh={() => void refetch()} tintColor={colors.night700} /> }}
    >
      {isPending ? (
        <LoadingBlock />
      ) : error || !data ? (
        <ErrorBlock error={error} onRetry={() => void refetch()} />
      ) : data.items.length === 0 ? (
        <Card>
          <YachiNote expression="sleepy" title="아직 알림이 없어요" body="지원·확정·리뷰 소식이 생기면 여기로 알려 드려요." />
        </Card>
      ) : (
        <View style={styles.list}>
          {unread > 0 ? <Button small variant="secondary" title="모두 읽음" loading={busy} onPress={() => void readAll()} /> : null}
          {failed ? <ResultLine ok={false} text={failed} /> : null}
          {data.items.map((n) => {
            const target = notificationTarget(n, role);
            // 탭(홈, 자리 찾기)이면 그 탭으로 옮기고, 상세 화면이면 탭 위에 쌓는다
            return <NotificationRow key={n.id} item={n} onPress={target ? () => router.navigate(target) : undefined} />;
          })}
        </View>
      )}
    </Screen>
  );
}

function NotificationRow({ item: n, onPress }: { item: NotificationItem; onPress?: () => void }) {
  const night = useNight();
  const isUnread = !n.readAt;
  const when = formatKstDateTime(new Date(n.createdAt));
  const body = (
    <>
      <View style={styles.head}>
        {isUnread ? <View style={styles.dot} /> : null}
        <Text variant="body" weight={isUnread ? 'bold' : 'semibold'} color={isUnread ? 'ink900' : 'ink700'} style={styles.title}>
          {n.title}
        </Text>
        {onPress ? <Icon name="chevron" size={16} color="ink500" /> : null}
      </View>
      <Text variant="body" color={isUnread ? 'ink800' : 'ink600'} style={styles.text}>
        {n.body}
      </Text>
      <Text variant="caption" color="ink500" tabular style={styles.time}>
        {when}
      </Text>
    </>
  );
  const label = `${isUnread ? '안 읽음, ' : ''}${n.title}. ${n.body} ${when}`;
  if (!onPress) {
    return (
      <View accessible accessibilityLabel={label} style={[styles.row, night && styles.rowNight, isUnread && styles.rowUnread]}>
        {body}
      </View>
    );
  }
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityHint="누르면 관련 화면으로 가요" onPress={onPress} style={({ pressed }) => [styles.row, night && styles.rowNight, isUnread && styles.rowUnread, pressed && styles.pressed]}>
      {body}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  list: { gap: 10 },
  pressed: { opacity: 0.75 },
  rowNight: { backgroundColor: NIGHT.surface, borderColor: NIGHT.line },
  row: { borderRadius: 18, borderWidth: 1, borderColor: tint(0.09), backgroundColor: colors.surface, paddingHorizontal: 18, paddingVertical: 14 },
  // 안 읽은 알림은 옅은 남색 면으로 띄우고, 점과 굵은 제목을 함께 쓴다(색만으로 구분하지 않는다)
  rowUnread: { backgroundColor: tint(0.06), borderColor: 'transparent' },
  head: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.lamp500 },
  title: { flex: 1 },
  text: { marginTop: 4 },
  time: { marginTop: 6 },
});
