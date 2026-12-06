// 셀러의 탭: 자리 찾기. 모집 중인 슬롯을 유형·지역·날짜·비용·자리 종류로 찾는다(GET /slots).
// 웹의 /slots와 같이 주소의 조건(type, gu, from, to, fee, cat)으로 열 수 있다.
import { CONTENT_TYPES, isContentTypeKey, type ContentTypeKey } from '@shared/domain/content-types';
import type { FeeTypeKey } from '@shared/domain/fees';
import { PLACE_CATEGORIES, PLACE_CATEGORY_LABEL, type PlaceCategoryKey } from '@shared/domain/place-categories';
import { DISTRICTS } from '@shared/districts';
import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { Button, Card, Chip, Icon, Screen, Text, TypeIcon, YachiNote, type TypeIconKey, Day, NIGHT, useNight } from '@/components';
import { NO_FILTERS, fetchSlots, metaQuery, type SlotFilters } from '@/features/operator/api';
import { DayChips, SelectField } from '@/features/operator/pickers';
import { SlotCard } from '@/features/operator/SlotCard';
import { LoadError } from '@/features/operator/ui';
import { colors, layout, tint } from '@/theme';

const FEE_OPTIONS: { key: FeeTypeKey; label: string; short: string }[] = [
  { key: 'SUBSIDY', label: '지원금 있음', short: '지원금' },
  { key: 'FREE', label: '무료', short: '무료' },
  { key: 'REVENUE_SHARE', label: '수익 배분', short: '수익 배분' },
  { key: 'FEE', label: '이용료 있음', short: '이용료' },
];
const DISTRICT_OPTIONS = [{ value: '', label: '서울 전체' }, ...DISTRICTS.map((d) => ({ value: d as string, label: d as string }))];

const one = (v: string | string[] | undefined): string => (Array.isArray(v) ? (v[0] ?? '') : (v ?? ''));
const shortDay = (v: string) => `${Number(v.slice(5, 7))}.${Number(v.slice(8, 10))}`;

/** 주소로 받은 조건 중 아는 값만 쓴다(모르는 값은 서버도 무시한다) */
function initialFilters(p: Record<string, string | string[] | undefined>): SlotFilters {
  const type = one(p.type);
  const fee = one(p.fee);
  const cat = one(p.cat);
  const gu = one(p.gu);
  const day = (v: string) => (/^\d{4}-\d{2}-\d{2}$/.test(v) ? v : '');
  return {
    type: isContentTypeKey(type) ? type : '',
    gu: (DISTRICTS as readonly string[]).includes(gu) ? gu : '',
    from: day(one(p.from)),
    to: day(one(p.to)),
    fee: FEE_OPTIONS.some((f) => f.key === fee) ? (fee as FeeTypeKey) : '',
    cat: PLACE_CATEGORIES.some((c) => c.key === cat) ? (cat as PlaceCategoryKey) : '',
  };
}

export default function SlotsTab() {
  const router = useRouter();
  const params = useLocalSearchParams();
  const [filters, setFilters] = useState<SlotFilters>(() => initialFilters(params));
  const moreFiltered = !!(filters.gu || filters.fee || filters.from || filters.to || filters.cat);
  const [open, setOpen] = useState(moreFiltered);
  const [pulling, setPulling] = useState(false);

  // 탭이 이미 열려 있는데 주소의 조건이 바뀌면(상권 상세의 "모집 중인 자리 보기") 그 조건으로 다시 찾는다
  const paramKey = (['type', 'gu', 'from', 'to', 'fee', 'cat'] as const).map((k) => one(params[k])).join('|');
  const [seenParamKey, setSeenParamKey] = useState(paramKey);
  if (paramKey !== seenParamKey) {
    setSeenParamKey(paramKey);
    const next = initialFilters(params);
    setFilters(next);
    setOpen(!!(next.gu || next.fee || next.from || next.to || next.cat));
  }

  const meta = useQuery(metaQuery);
  const list = useQuery({ queryKey: ['slots', filters], queryFn: ({ signal }) => fetchSlots(filters, signal), placeholderData: (prev) => prev });

  const set = (patch: Partial<SlotFilters>) =>
    setFilters((f) => {
      const next = { ...f, ...patch };
      // 끝 날짜가 시작 날짜보다 이르면 끝 날짜를 푼다
      if (next.from && next.to && next.to < next.from) next.to = '';
      return next;
    });

  const typeEnabled = (key: ContentTypeKey) => meta.data?.contentTypes.find((c) => c.key === key)?.enabled ?? true;
  const categories = PLACE_CATEGORIES.filter((c) => meta.data?.placeCategories.find((m) => m.key === c.key)?.enabled ?? c.key !== 'CLOSED_SHOP');
  const summary = [
    filters.gu,
    filters.from || filters.to ? `${filters.from ? shortDay(filters.from) : ''}~${filters.to ? shortDay(filters.to) : ''}` : '',
    FEE_OPTIONS.find((f) => f.key === filters.fee)?.short ?? '',
    filters.cat ? PLACE_CATEGORY_LABEL[filters.cat] : '',
  ]
    .filter(Boolean)
    .join(' · ');
  const filtered = moreFiltered || !!filters.type;
  const slots = list.data?.slots ?? [];

  const refresh = async () => {
    setPulling(true);
    await list.refetch();
    setPulling(false);
  };

  return (
    <Screen title="자리 찾기" scrollProps={{ refreshControl: <RefreshControl refreshing={pulling} onRefresh={refresh} tintColor={colors.night700} /> }}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        accessibilityRole="tablist"
        accessibilityLabel="콘텐츠 유형"
        style={styles.typeScroll}
        contentContainerStyle={styles.typeRow}
      >
        <TypeItem type="ALL" label="전체" selected={filters.type === ''} onPress={() => set({ type: '' })} />
        {CONTENT_TYPES.map((c) => (
          <TypeItem key={c.key} type={c.key} label={c.label} selected={filters.type === c.key} disabled={!typeEnabled(c.key)} onPress={() => set({ type: c.key })} />
        ))}
      </ScrollView>

      <Card flush style={styles.filterCard}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`지역 · 날짜 · 비용, ${summary || '전체'}`}
          accessibilityState={{ expanded: open }}
          onPress={() => setOpen((v) => !v)}
          style={({ pressed }) => [styles.filterHead, pressed && styles.pressed]}
        >
          <Text weight="semibold" color="ink800">
            지역 · 날짜 · 비용
          </Text>
          <Text variant="label" weight="medium" color="ink600" numberOfLines={1} style={styles.filterSummary}>
            {summary || '전체'}
          </Text>
          <View style={open ? styles.chevronUp : styles.chevronDown}>
            <Icon name="chevron" size={16} color="ink600" />
          </View>
        </Pressable>
        {open ? (
          <View style={styles.filterBody}>
            <SelectField label="지역" value={filters.gu} options={DISTRICT_OPTIONS} onChange={(gu) => set({ gu })} />

            <FilterLabel>자리 종류</FilterLabel>
            <View style={styles.chipWrap} accessibilityRole="radiogroup" accessibilityLabel="자리 종류">
              <Chip label="전체" selected={filters.cat === ''} onPress={() => set({ cat: '' })} />
              {categories.map((c) => (
                <Chip key={c.key} label={c.label} selected={filters.cat === c.key} onPress={() => set({ cat: filters.cat === c.key ? '' : c.key })} />
              ))}
            </View>

            <FilterLabel>비용</FilterLabel>
            <View style={styles.chipWrap} accessibilityRole="radiogroup" accessibilityLabel="비용">
              <Chip label="전체" selected={filters.fee === ''} onPress={() => set({ fee: '' })} />
              {FEE_OPTIONS.map((f) => (
                <Chip key={f.key} label={f.label} selected={filters.fee === f.key} onPress={() => set({ fee: filters.fee === f.key ? '' : f.key })} />
              ))}
            </View>

            <FilterLabel>날짜(부터)</FilterLabel>
            <DayChips label="날짜(부터)" value={filters.from} onChange={(from) => set({ from })} style={styles.dayBleed} />

            <FilterLabel>날짜(까지)</FilterLabel>
            <DayChips label="날짜(까지)" value={filters.to} min={filters.from || undefined} onChange={(to) => set({ to })} style={styles.dayBleed} />

            {filtered ? <Button small variant="secondary" title="조건 초기화" onPress={() => setFilters(NO_FILTERS)} style={styles.reset} /> : null}
          </View>
        ) : null}
      </Card>

      {list.isPending ? (
        <View style={styles.loading} accessibilityLabel="불러오는 중">
          <ActivityIndicator color={colors.night700} />
        </View>
      ) : list.isError && !list.data ? (
        <Card>
          <LoadError error={list.error} onRetry={() => void list.refetch()} />
        </Card>
      ) : (
        <>
          <View style={styles.countRow} accessibilityLiveRegion="polite">
            <Text variant="label" color="ink600">
              모집 중{' '}
              <Text variant="label" weight="bold" tabular>
                {slots.length}곳
              </Text>
            </Text>
            {list.isFetching ? <ActivityIndicator size="small" color={colors.ink300} /> : null}
          </View>
          {slots.length === 0 ? (
            <Card>
              <YachiNote
                expression="sleepy"
                label="졸린 야치"
                title={filtered ? '조건에 맞는 자리가 없어요' : '지금 모집 중인 자리가 없어요'}
                body={filtered ? '조건을 넓혀 보세요.' : '새 자리가 올라오면 불이 켜져요.'}
              />
            </Card>
          ) : (
            <View style={styles.list}>
              {slots.map((s) => (
                <SlotCard key={s.id} slot={s} onPress={() => router.push({ pathname: '/slots/[id]', params: { id: s.id } })} />
              ))}
            </View>
          )}
        </>
      )}
    </Screen>
  );
}

function FilterLabel({ children }: { children: string }) {
  return (
    <Text variant="label" weight="semibold" color="ink700" style={styles.filterLabel}>
      {children}
    </Text>
  );
}

/** 유형 칩: 시민의 오늘 밤과 같은 알약 모양. 고른 칩은 남색 면에 흰 글자다. */
function TypeItem({ type, label, selected, disabled, onPress }: { type: TypeIconKey; label: string; selected: boolean; disabled?: boolean; onPress: () => void }) {
  const night = useNight();
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityLabel={disabled ? `${label}, 준비 중` : label}
      accessibilityState={{ selected, disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      hitSlop={{ top: 4, bottom: 4 }}
      style={({ pressed }) => [styles.typeItem, night && styles.typeItemNight, selected && (night ? styles.typeItemOnNight : styles.typeItemOn), disabled && styles.typeDisabled, pressed && styles.pressed]}
    >
      {selected && night ? (
        <Day>
          {type === 'ALL' ? null : <TypeIcon type={type} size={16} color="ink900" />}
          <Text variant="label" weight="bold" numberOfLines={1} style={styles.typeText}>
            {label}
          </Text>
        </Day>
      ) : (
        <>
          {type === 'ALL' ? null : <TypeIcon type={type} size={16} color={selected ? 'surface' : 'ink700'} />}
          <Text variant="label" weight="bold" color={selected ? 'surface' : 'ink700'} numberOfLines={1} style={styles.typeText}>
            {label}
          </Text>
        </>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  typeScroll: { marginHorizontal: -layout.gutter, marginTop: -4, flexGrow: 0 },
  typeRow: { paddingHorizontal: layout.gutter, gap: 8, alignItems: 'center' },
  typeItem: { height: 38, flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 19, backgroundColor: tint(0.08), paddingHorizontal: 14 },
  typeItemOn: { backgroundColor: colors.night900 },
  typeItemNight: { backgroundColor: NIGHT.fill },
  typeItemOnNight: { backgroundColor: colors.lamp400 },
  typeText: { fontSize: 14 },
  typeDisabled: { opacity: 0.4 },
  pressed: { opacity: 0.7 },

  filterCard: { marginTop: 14 },
  filterHead: { minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 20 },
  filterSummary: { flex: 1, textAlign: 'right' },
  chevronDown: { transform: [{ rotate: '90deg' }] },
  chevronUp: { transform: [{ rotate: '-90deg' }] },
  filterBody: { paddingHorizontal: 20, paddingBottom: 20, paddingTop: 16, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: tint(0.14) },
  filterLabel: { marginTop: 18, marginBottom: 8 },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  dayBleed: { marginHorizontal: -20 },
  reset: { marginTop: 20 },

  loading: { paddingVertical: 48, alignItems: 'center' },
  countRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 18, marginBottom: 8, minHeight: 20 },
  list: { gap: 12 },
});
