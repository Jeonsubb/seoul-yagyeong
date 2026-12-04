// 호스트(VENUE_MANAGER)의 첫 탭: 지금 할 일. 심사할 슬롯 → 리뷰·정산이 남은 슬롯 순서다(GET /manage/home의 todo).
// 거점 목록과 등록은 내 거점 탭(HostPlaces.tsx)에 있다. 승인 전의 호스트에게는 승인 대기 안내를 먼저 보인다.
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { Pressable, RefreshControl, StyleSheet, View } from 'react-native';
import { formatKstRange } from '@shared/time';
import { Button, Card, Divider, Icon, SampleBadge, Screen, Text, YachiNote } from '@/components';
import { colors } from '@/theme';
import { homeQuery, type TodoItem } from './api';
import { ErrorBlock, LoadingBlock, PendingNotice, StatusBadge } from './ui';

function todoLabel(t: TodoItem): string {
  if (t.task === 'REVIEW_APPLICANTS') return `지원자 ${t.applicantCount}명 심사`;
  return t.task === 'SETTLE' ? '정산하기' : '리뷰·정산';
}

export function HostHome() {
  const router = useRouter();
  const { data, error, isPending, refetch, isRefetching } = useQuery(homeQuery());
  const label = data?.kind === 'PRIVATE_SPACE' ? '공간' : '거점';

  return (
    <Screen
      title="지금 할 일"
      titleAccessory={
        data?.todo.length ? (
          <Text variant="section" color="ink600" tabular>
            {data.todo.length}
          </Text>
        ) : null
      }
      scrollProps={{ refreshControl: <RefreshControl refreshing={isRefetching} onRefresh={() => void refetch()} tintColor={colors.night700} /> }}
    >
      {isPending ? (
        <LoadingBlock />
      ) : error || !data ? (
        <ErrorBlock error={error} onRetry={() => void refetch()} />
      ) : (
        <>
          {data.accountStatus === 'PENDING' ? <PendingNotice label={label} style={styles.pending} /> : null}

          {data.todo.length ? (
            <Card flush>
              {data.todo.map((t, i) => (
                <View key={t.slotId}>
                  {i > 0 ? <Divider inset={20} /> : null}
                  <TodoRow item={t} onPress={() => router.push({ pathname: '/manage/slots/[id]', params: { id: t.slotId } })} />
                </View>
              ))}
            </Card>
          ) : (
            <Card>
              <YachiNote expression="sleepy" title="지금 할 일이 없어요" body="새 지원이 오거나 운영이 끝나면 여기에 떠요.">
                {data.places.length === 0 && data.canCreatePlace ? (
                  <Button small block={false} title={`첫 ${label} 등록`} onPress={() => router.push('/manage/places/new')} style={styles.center} />
                ) : (
                  <Button small block={false} variant="secondary" title={`내 ${label} 보기`} onPress={() => router.navigate('/(host)/places')} style={styles.center} />
                )}
              </YachiNote>
            </Card>
          )}
        </>
      )}
    </Screen>
  );
}

function TodoRow({ item, onPress }: { item: TodoItem; onPress: () => void }) {
  const when = formatKstRange(new Date(item.startAt), new Date(item.endAt));
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${todoLabel(item)}, ${item.placeName} ${item.title}, ${when}`}
      onPress={onPress}
      style={({ pressed }) => [styles.todoRow, pressed && styles.pressed]}
    >
      <View style={styles.todoMain}>
        <View style={styles.tags}>
          <StatusBadge status={item.status} />
          {item.sample ? <SampleBadge /> : null}
        </View>
        <Text variant="lead" weight="semibold" numberOfLines={2} style={styles.todoTitle}>
          {item.placeName} · {item.title}
        </Text>
        <Text variant="label" color="ink600" tabular>
          {when}
        </Text>
        <Text variant="body" weight="bold" color="accent" style={styles.todoTask}>
          {todoLabel(item)}
        </Text>
      </View>
      <Icon name="chevron" size={18} color="ink500" />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pressed: { opacity: 0.7 },
  pending: { marginBottom: 24 },
  center: { alignSelf: 'center', marginTop: 8 },
  tags: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 },
  todoRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 20, paddingVertical: 16 },
  todoMain: { flex: 1 },
  todoTitle: { marginTop: 6 },
  todoTask: { marginTop: 6 },
});
