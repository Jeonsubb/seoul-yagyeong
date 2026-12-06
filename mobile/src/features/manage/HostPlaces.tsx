// 호스트의 탭: 내 거점. 등록한 거점(2단계의 민간 공간은 "공간")과 슬롯 수, 거점 등록 버튼(GET /manage/home의 places).
// 누르면 거점 화면(/manage/places/[id])이 탭 위에 쌓인다. 지금 할 일은 홈 탭(HostHome.tsx)에 있다.
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { RefreshControl, StyleSheet, View } from 'react-native';
import { PLACE_CATEGORY_LABEL } from '@shared/domain/place-categories';
import { Button, Card, Chip, Icon, SampleBadge, Screen, Text, YachiNote } from '@/components';
import { colors } from '@/theme';
import { homeQuery, type PlaceSummary } from './api';
import { ErrorBlock, LoadingBlock, PendingNotice } from './ui';

export function HostPlaces() {
  const router = useRouter();
  const { data, error, isPending, refetch, isRefetching } = useQuery(homeQuery());
  const label = data?.kind === 'PRIVATE_SPACE' ? '공간' : '거점';
  const [showHidden, setShowHidden] = useState(false);
  // 공개 중인 곳을 슬롯이 많은 순으로 먼저 보이고, 숨김 처리된 곳은 따로 모은다
  const shown = (data?.places ?? []).filter((p) => p.status !== 'HIDDEN').sort((a, b) => b.slotCount - a.slotCount);
  const hidden = (data?.places ?? []).filter((p) => p.status === 'HIDDEN');

  return (
    <Screen
      title={`내 ${label}`}
      titleAccessory={
        shown.length ? (
          <Text variant="section" color="ink600" tabular>
            {shown.length}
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
          {data.places.length === 0 ? (
            <Card>
              <YachiNote expression="sleepy" title={`아직 등록한 ${label}이 없어요`} body={data.canCreatePlace ? `첫 ${label}을 등록해 보세요.` : '승인이 끝나면 등록할 수 있어요.'} />
            </Card>
          ) : (
            <View style={styles.places}>
              {shown.map((p) => (
                <PlaceCard key={p.id} place={p} onPress={() => router.push({ pathname: '/manage/places/[id]', params: { id: p.id } })} />
              ))}
              {/* 숨김 처리된 곳은 목록을 차지하지 않게 접어 둔다 */}
              {hidden.length ? (
                <Button small variant="secondary" title={showHidden ? '숨김 처리된 곳 접기' : `숨김 처리된 ${label} ${hidden.length}곳 보기`} onPress={() => setShowHidden(!showHidden)} />
              ) : null}
              {showHidden
                ? hidden.map((p) => <PlaceCard key={p.id} place={p} onPress={() => router.push({ pathname: '/manage/places/[id]', params: { id: p.id } })} />)
                : null}
            </View>
          )}
          {data.canCreatePlace ? <Button title={`${label} 등록`} onPress={() => router.push('/manage/places/new')} style={styles.create} /> : null}
        </>
      )}
    </Screen>
  );
}

function PlaceCard({ place: p, onPress }: { place: PlaceSummary; onPress: () => void }) {
  const c = p.slotCounts;
  const counts = `모집중 ${c.RECRUITING ?? 0} · 심사중 ${c.REVIEWING ?? 0} · 확정 ${c.CONFIRMED ?? 0} · 완료 ${(c.COMPLETED ?? 0) + (c.SETTLED ?? 0)}`;
  return (
    <Card onPress={onPress} accessibilityLabel={`${p.name}, ${p.district}, ${counts}`} style={styles.placeCard}>
      <View style={styles.placeMain}>
        <View style={styles.tags}>
          <Text variant="lead" weight="bold" style={styles.shrink}>
            {p.name}
          </Text>
          {p.isSample ? <SampleBadge /> : null}
          {p.status === 'HIDDEN' ? <Chip label="숨김 처리됨" tone="danger" /> : null}
        </View>
        <Text variant="label" color="ink600" style={styles.placeSub}>
          {PLACE_CATEGORY_LABEL[p.category] ?? ''} · {p.district}
        </Text>
        <Text variant="body" color="ink800" tabular style={styles.placeCounts}>
          {counts}
        </Text>
      </View>
      <Icon name="chevron" size={18} color="ink500" />
    </Card>
  );
}

const styles = StyleSheet.create({
  shrink: { flexShrink: 1 },
  pending: { marginBottom: 24 },
  tags: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 },
  places: { gap: 12 },
  placeCard: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  placeMain: { flex: 1 },
  placeSub: { marginTop: 2 },
  placeCounts: { marginTop: 8 },
  create: { marginTop: 16 },
});
