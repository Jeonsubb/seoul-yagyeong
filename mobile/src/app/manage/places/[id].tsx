// 거점 상세: 이름, 종류, 주소, 연결된 공공데이터, 할 수 있는 일(슬롯 올리기, 효과 리포트, 정보·서류), 상태별 슬롯 목록.
// 슬롯은 진행 중인 상태는 3개, 끝난 상태는 2개만 먼저 보이고 취소는 접어 둔다.
import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { RefreshControl, StyleSheet, View } from 'react-native';
import { PLACE_CATEGORY_LABEL } from '@shared/domain/place-categories';
import { SLOT_STATUS_LABEL, type SlotStatusKey } from '@shared/domain/slot-status';
import { Button, Card, Notice, SampleBadge, Screen, Text, YachiNote } from '@/components';
import { placeQuery, type SlotWithCount } from '@/features/manage/api';
import { SlotRow } from '@/features/manage/SlotRow';
import { PartnerShops } from '@/features/manage/Shops';
import { ErrorBlock, LoadingBlock, ManageGate, SectionTitle } from '@/features/manage/ui';
import { colors } from '@/theme';

const ORDER: SlotStatusKey[] = ['REVIEWING', 'RECRUITING', 'CONFIRMED', 'COMPLETED', 'SETTLED', 'CANCELLED'];
/** 먼저 보여 주는 수 */
const shownOf = (st: SlotStatusKey) => (st === 'CANCELLED' ? 0 : st === 'COMPLETED' || st === 'SETTLED' ? 2 : 3);
/** 펼쳐도 상태마다 이만큼까지만 보인다 */
const MAX_PER_GROUP = 30;

export default function ManagePlaceScreen() {
  return (
    <ManageGate title="거점">
      <PlaceDetail />
    </ManageGate>
  );
}

function PlaceDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { data, error, isPending, refetch, isRefetching } = useQuery(placeQuery(id));
  const [expanded, setExpanded] = useState<Partial<Record<SlotStatusKey, boolean>>>({});

  const place = data?.place;
  const groups = data
    ? ORDER.map((st) => {
        const list = data.slots.filter((s) => s.status === st);
        // 서버는 최근 일정부터 준다. 끝나지 않은 상태는 다가오는 일정이 먼저 보이게 뒤집는다
        return { st, list: st === 'RECRUITING' || st === 'REVIEWING' || st === 'CONFIRMED' ? [...list].reverse() : list };
      }).filter((g) => g.list.length)
    : [];

  return (
    <Screen
      title={place?.name ?? '거점'}
      subtitle={place ? `${PLACE_CATEGORY_LABEL[place.category] ?? ''} · ${place.district}` : undefined}
      backLabel="내 거점"
      titleAccessory={place?.isSample ? <SampleBadge /> : undefined}
      scrollProps={{ refreshControl: <RefreshControl refreshing={isRefetching} onRefresh={() => void refetch()} tintColor={colors.night700} /> }}
    >
      {isPending ? (
        <LoadingBlock />
      ) : error || !data || !place ? (
        <ErrorBlock error={error} onRetry={() => void refetch()} />
      ) : (
        <>
          <Text variant="body" color="ink700">
            {place.address}
          </Text>
          <Text variant="label" color="ink500" style={styles.dataLine}>
            공공데이터 · 상권 {place.trdarCd ?? '없음'} · 실시간 {place.hotspotCd ?? '없음'}
          </Text>

          {place.status === 'HIDDEN' ? (
            <Notice tone="warn" style={styles.notice}>
              신고 처리로 숨김 상태예요. 시민·셀러 화면에 나오지 않아요.
            </Notice>
          ) : null}

          <View style={styles.actions}>
            <Button title="슬롯 올리기" onPress={() => router.push({ pathname: '/manage/places/[id]/slots/new', params: { id } })} />
            <View style={styles.actionRow}>
              <Button small variant="secondary" title="효과 리포트" onPress={() => router.push({ pathname: '/manage/places/[id]/report', params: { id } })} style={styles.half} />
              <Button small variant="secondary" title="정보·서류" onPress={() => router.push({ pathname: '/manage/places/[id]/edit', params: { id } })} style={styles.half} />
            </View>
          </View>

          <PartnerShops placeId={id} shops={data.shops} />

          {groups.length === 0 ? (
            <Card style={styles.empty}>
              <YachiNote expression="sleepy" title="아직 올린 슬롯이 없어요" body="첫 슬롯을 올려 셀러를 모집해 보세요." />
            </Card>
          ) : (
            groups.map(({ st, list }) => (
              <SlotGroup key={st} status={st} list={list} expanded={!!expanded[st]} onExpand={() => setExpanded((prev) => ({ ...prev, [st]: true }))} />
            ))
          )}
        </>
      )}
    </Screen>
  );
}

function SlotGroup({ status, list, expanded, onExpand }: { status: SlotStatusKey; list: SlotWithCount[]; expanded: boolean; onExpand: () => void }) {
  const first = shownOf(status);
  const capped = Math.min(list.length, MAX_PER_GROUP);
  const visible = expanded ? list.slice(0, MAX_PER_GROUP) : list.slice(0, first);
  return (
    <View>
      <SectionTitle title={SLOT_STATUS_LABEL[status]} count={list.length} />
      <View style={styles.list}>
        {visible.map((s) => (
          <SlotRow key={s.id} slot={s} />
        ))}
      </View>
      {!expanded && capped > first ? <Button small variant="ghost" title={`${capped - first}개 ${first === 0 ? '보기' : '더 보기'}`} onPress={onExpand} style={first === 0 ? undefined : styles.more} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  dataLine: { marginTop: 4 },
  notice: { marginTop: 16 },
  actions: { marginTop: 20, gap: 10 },
  actionRow: { flexDirection: 'row', gap: 10 },
  half: { flex: 1, alignSelf: 'auto' },
  empty: { marginTop: 28 },
  list: { gap: 12 },
  more: { marginTop: 4 },
});
