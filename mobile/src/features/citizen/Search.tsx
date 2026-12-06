// 검색: 시민 첫 화면의 상단 바를 검색창으로 쓴다(SearchEntry). 누르면 검색 화면(/search)이 열린다.
// - 검색어가 없으면 동네(자치구) 칩을 보여 준다. 동네를 고르면 첫 화면이 그 동네의 밤만 보여 준다(기기에 저장).
// - 검색어를 넣으면 동네, 이번 주에 열리는 콘텐츠, 서울의 다른 밤(공공데이터)을 함께 찾는다.
//   이미 받아 둔 목록 안에서 찾으므로 서버에 따로 묻지 않는다.
import { DISTRICTS } from '@shared/districts';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { useGoHome } from '@/auth/roles';
import { Day, Icon, NIGHT, Screen, Text, useNight, useTextScale } from '@/components';
import { useEvents, useOutside } from '@/features/citizen/api';
import { EventRow } from '@/features/citizen/EventCard';
import { OutsideRow, periodText } from '@/features/citizen/outside';
import { HomeSection } from '@/features/home/parts';
import { useLocale, useT } from '@/i18n';
import { useArea } from '@/stores';
import { colors, fontSize, radius, tint } from '@/theme';

/** 자치구 이름의 로마자 표기. 화면에는 적지 않고, 영어 자판으로 찾을 때만 쓴다 */
const ROMAN: Record<string, string> = {
  강남구: 'gangnam', 강동구: 'gangdong', 강북구: 'gangbuk', 강서구: 'gangseo', 관악구: 'gwanak',
  광진구: 'gwangjin', 구로구: 'guro', 금천구: 'geumcheon', 노원구: 'nowon', 도봉구: 'dobong',
  동대문구: 'dongdaemun', 동작구: 'dongjak', 마포구: 'mapo', 서대문구: 'seodaemun', 서초구: 'seocho',
  성동구: 'seongdong', 성북구: 'seongbuk', 송파구: 'songpa', 양천구: 'yangcheon', 영등포구: 'yeongdeungpo',
  용산구: 'yongsan', 은평구: 'eunpyeong', 종로구: 'jongno', 중구: 'jung', 중랑구: 'jungnang',
};

/** 견주기 쉽게: 소문자로 바꾸고 빈칸을 뺀다 */
const norm = (s: string) => s.toLowerCase().replace(/\s+/g, '');

const OUTSIDE_MAX = 30;

/** 첫 화면 상단 바의 검색창. 동네를 골라 두었으면 그 이름과 지우기 버튼을 보인다 */
export function SearchEntry() {
  const t = useT();
  const night = useNight();
  const router = useRouter();
  const { area, setArea } = useArea();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={area ? `${t('m.search.placeholder')}, ${area}` : t('m.search.placeholder')}
      onPress={() => router.push('/search')}
      style={({ pressed }) => [styles.entry, night && styles.fieldNight, pressed && styles.pressed]}
    >
      <Icon name="search" size={19} strokeWidth={2.2} color="ink600" />
      <Text fixed weight={area ? 'bold' : 'medium'} color={area ? 'ink900' : 'ink500'} numberOfLines={1} style={styles.entryText}>
        {area ?? t('m.search.placeholder')}
      </Text>
      {area ? (
        <Pressable accessibilityRole="button" accessibilityLabel={t('m.search.clearArea', { area })} hitSlop={10} onPress={() => setArea(null)} style={[styles.clear, night && styles.clearNight]}>
          <Icon name="close" size={12} strokeWidth={2.8} color="ink700" />
        </Pressable>
      ) : null}
    </Pressable>
  );
}

/** 검색 화면의 상단 바: 뒤로 가기와 입력 칸 */
function SearchField({ value, onChange, onBack }: { value: string; onChange: (v: string) => void; onBack: () => void }) {
  const t = useT();
  const night = useNight();
  const scale = useTextScale();
  return (
    <View style={styles.bar}>
      <Pressable accessibilityRole="button" accessibilityLabel={t('m.common.back')} hitSlop={6} onPress={onBack} style={({ pressed }) => [styles.back, pressed && styles.pressed]}>
        <Icon name="back" size={22} strokeWidth={2.4} color="ink800" />
      </Pressable>
      <View style={[styles.field, night && styles.fieldNight]}>
        <Icon name="search" size={19} strokeWidth={2.2} color="ink600" />
        <TextInput
          value={value}
          onChangeText={onChange}
          placeholder={t('m.search.placeholder')}
          placeholderTextColor={night ? '#9197CC' : colors.ink500}
          selectionColor={night ? colors.lamp400 : colors.night700}
          cursorColor={night ? colors.lamp400 : colors.night700}
          keyboardAppearance={night ? 'dark' : 'light'}
          autoFocus
          autoCorrect={false}
          autoCapitalize="none"
          returnKeyType="search"
          accessibilityLabel={t('m.search.placeholder')}
          style={[styles.input, { fontSize: fontSize.lg * scale, color: night ? '#FFFFFF' : colors.ink900 }]}
        />
        {value ? (
          <Pressable accessibilityRole="button" accessibilityLabel={t('m.search.clear')} hitSlop={10} onPress={() => onChange('')} style={[styles.clear, night && styles.clearNight]}>
            <Icon name="close" size={12} strokeWidth={2.8} color="ink700" />
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

/** 동네 칩. 이번 주에 열리는 콘텐츠가 있으면 그 수를 옆에 적는다 */
function AreaChip({ label, count, on, onPress }: { label: string; count?: number; on: boolean; onPress: () => void }) {
  const night = useNight();
  const fg = on ? (night ? 'ink900' : 'surface') : 'ink700';
  const inner = (
    <>
      <Text variant="label" weight="bold" color={fg} numberOfLines={1} style={styles.chipText}>
        {label}
      </Text>
      {count ? (
        <Text variant="label" weight="bold" color={on ? fg : 'night700'} tabular style={styles.chipText}>
          {count}
        </Text>
      ) : null}
    </>
  );
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      accessibilityLabel={count ? `${label}, ${count}` : label}
      onPress={onPress}
      style={({ pressed }) => [styles.chip, night && styles.fieldNight, on && (night ? styles.chipOnNight : styles.chipOn), pressed && styles.pressed]}
    >
      {on && night ? <Day>{inner}</Day> : inner}
    </Pressable>
  );
}

export function SearchScreen() {
  const t = useT();
  const locale = useLocale();
  const router = useRouter();
  const goHome = useGoHome();
  const { area, setArea } = useArea();
  const [q, setQ] = useState('');
  const feed = useEvents().data;
  const outside = useOutside().data;
  const key = norm(q);

  const back = () => (router.canGoBack() ? router.back() : goHome());
  const pick = (next: string | null) => {
    setArea(next);
    back();
  };

  const events = (feed?.events ?? []).filter((e) => e.bucket);
  const counts: Record<string, number> = {};
  for (const e of events) counts[e.place.district] = (counts[e.place.district] ?? 0) + 1;
  // 동네: 콘텐츠가 많은 동네를 먼저, 그다음은 가나다순
  const districts = DISTRICTS.filter((d) => !key || norm(d).includes(key) || ROMAN[d].includes(key)).sort((a, b) => (counts[b] ?? 0) - (counts[a] ?? 0) || a.localeCompare(b, 'ko'));
  const foundEvents = key ? events.filter((e) => norm([e.title, e.place.name, e.place.district, e.operatorName, t(`contentType.${e.typeKey}`)].join('|')).includes(key)) : [];
  const foundOutside = key ? [...(outside?.events ?? []), ...(outside?.spots ?? [])].filter((o) => norm([o.title, o.placeName, o.district ?? '', o.category].join('|')).includes(key)) : [];
  const nothing = !!key && !districts.length && !foundEvents.length && !foundOutside.length;
  const now = new Date(feed?.now ?? 0);

  return (
    <Screen disclaimer={false} barRight={null} barLeft={<SearchField value={q} onChange={setQ} onBack={back} />}>
      {districts.length ? (
        <>
          <HomeSection title={t('m.search.areas')} style={styles.first} />
          <View style={styles.chips}>
            {key ? null : <AreaChip label={t('m.area.all')} on={area === null} onPress={() => pick(null)} />}
            {districts.map((d) => (
              <AreaChip key={d} label={d} count={counts[d]} on={area === d} onPress={() => pick(d)} />
            ))}
          </View>
        </>
      ) : null}

      {foundEvents.length ? (
        <>
          <HomeSection title={t('m.search.events')} count={foundEvents.length} style={districts.length ? undefined : styles.first} />
          {foundEvents.map((e) => (
            <EventRow key={e.id} event={e} now={now} />
          ))}
        </>
      ) : null}

      {foundOutside.length ? (
        <>
          <HomeSection title={t('m.outside.title')} count={foundOutside.length} style={districts.length || foundEvents.length ? undefined : styles.first} />
          {foundOutside.slice(0, OUTSIDE_MAX).map((o) => (
            <OutsideRow key={o.id} item={o} sub={[o.placeName !== o.title ? o.placeName : null, o.district, periodText(o, outside?.day ?? '', locale, t)].filter(Boolean).join(' · ')} />
          ))}
        </>
      ) : null}

      {nothing ? (
        <Text variant="body" color="ink600" style={styles.none}>
          {t('m.search.none')}
        </Text>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  pressed: { opacity: 0.6 },
  // 첫 화면 상단 바의 검색창: 오른쪽 버튼 앞까지 가로를 채운다
  entry: { flex: 1, height: 44, flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: radius.pill, backgroundColor: tint(0.07), paddingLeft: 14, paddingRight: 10, marginRight: 6 },
  entryText: { flex: 1, fontSize: 16, lineHeight: 21 },
  fieldNight: { backgroundColor: NIGHT.fill },
  clear: { width: 22, height: 22, alignItems: 'center', justifyContent: 'center', borderRadius: 11, backgroundColor: tint(0.14) },
  clearNight: { backgroundColor: 'rgba(255, 255, 255, 0.16)' },
  // 검색 화면의 상단 바: 화살표의 왼쪽 끝과 입력 칸의 오른쪽 끝을 본문 좌우 선에 맞춘다
  bar: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 4, marginLeft: -7, marginRight: 11 },
  back: { width: 36, height: 44, alignItems: 'center', justifyContent: 'center' },
  field: { flex: 1, height: 44, flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: radius.pill, backgroundColor: tint(0.07), paddingLeft: 14, paddingRight: 10 },
  input: { flex: 1, height: 44, paddingVertical: 0 },
  first: { marginTop: 4 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { height: 38, flexDirection: 'row', alignItems: 'center', gap: 5, borderRadius: 19, backgroundColor: tint(0.08), paddingHorizontal: 14 },
  chipOn: { backgroundColor: colors.night900 },
  chipOnNight: { backgroundColor: colors.lamp400 },
  chipText: { fontSize: 14 },
  none: { paddingVertical: 32, textAlign: 'center' },
});
