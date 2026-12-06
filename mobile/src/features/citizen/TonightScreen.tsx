// 오늘 밤: 서울 야경 카드, 한 줄 밤 시간표, 오늘 밤 콘텐츠(유형 칩, 지금 열린 곳 큰 카드, 서울의 다른 밤, 이번 주 목록), 데이터 기준.
// 셀러·호스트로 시작하기와 앱 가이드는 더보기 탭에 있어서 여기에는 두지 않는다.
// 두 곳에서 쓴다.
//   - 시민의 첫 탭(app/(citizen)/index.tsx)
//   - 셀러·호스트·운영자의 "오늘 밤 둘러보기"(app/tonight.tsx, browse): 뒤로 가기 바로 띄우고, 시민에게만 뜻이 있는
//     처음 안내와 QR 버튼은 뺀다. 시민에게 보이는 콘텐츠 부분은 같다.
// 상단 바 오른쪽에는 QR 찍기만 둔다(맞춤 설정은 더보기 탭에 있다).
// 화면 끝에는 "서울시 공식 서비스가 아니며…" 고지가 붙는다.
import { homeHeadline, splitMark, weatherText } from '@shared/i18n/labels';
import { formatWeekday, kstTimeStr } from '@shared/time';
import { useRouter } from 'expo-router';
import { RefreshControl, StyleSheet, View } from 'react-native';
import { BarButton, Card, Day, Screen, Skyline, Text, useNight, useNightTheme } from '@/components';
import { useEvents, useMeta } from '@/features/citizen/api';
import { NightTimeline } from '@/features/citizen/NightTimeline';
import { Onboarding } from '@/features/citizen/Onboarding';
import { SearchEntry } from '@/features/citizen/Search';
import { TonightView } from '@/features/citizen/TonightView';
import { DataStampLine, ErrorNote, Loading, useNow } from '@/features/citizen/ui';
import { useLocale, useT } from '@/i18n';
import { useArea } from '@/stores';
import { colors, radius } from '@/theme';

/** 낱말 단위로 나눈다(뒤 공백 포함). 공백이 없는 글(일본어)은 글자 단위로 나눠 줄이 자연스럽게 넘어가게 한다 */
function tokens(s: string): string[] {
  return /\s/.test(s) ? (s.match(/\S+\s*/g) ?? []) : [...s];
}

/**
 * 첫 화면 제목. 강조할 부분(mark) 아래쪽에 형광펜처럼 등불 노랑을 깐다.
 * 글자 안의 Text에는 아래쪽만 칠할 수 없어서, 낱말을 한 줄에 늘어놓고 강조 낱말 뒤에 노란 띠를 깐다.
 * 강조 낱말과 바로 붙는 조사("4곳" + "이")는 한 덩어리로 묶어 줄이 그 사이에서 넘어가지 않게 한다.
 */
function MarkedHeadline({ before, mark, after }: { before: string; mark: string; after: string }) {
  const night = useNight();
  const rest = tokens(after);
  const glued = mark && after && !/^\s/.test(after) ? rest.shift() : undefined;
  return (
    <View accessible accessibilityRole="header" accessibilityLabel={before + mark + after} style={styles.heroTitle}>
      {tokens(before).map((w, i) => (
        <Text key={`b${i}`} variant="hero" style={styles.heroWord}>
          {w}
        </Text>
      ))}
      {mark ? (
        <View style={styles.markGroup}>
          <View>
            <View style={[styles.highlight, night && styles.highlightNight]} />
            <Text variant="hero" style={styles.heroWord}>
              {mark}
            </Text>
          </View>
          {glued ? (
            <Text variant="hero" style={styles.heroWord}>
              {glued}
            </Text>
          ) : null}
        </View>
      ) : null}
      {rest.map((w, i) => (
        <Text key={`a${i}`} variant="hero" style={styles.heroWord}>
          {w}
        </Text>
      ))}
    </View>
  );
}

export function TonightScreen({ browse = false }: { browse?: boolean }) {
  const t = useT();
  const locale = useLocale();
  const router = useRouter();
  const clock = useNow();
  const { data, error, isPending, isRefetching, refetch } = useEvents();
  const meta = useMeta();
  // 밤 테마 시간(18시~다음 날 6시)에는 야경 카드도 밤하늘로 그린다. 화면 바탕과 글자색은 화면 틀(Screen)이 바꾼다
  const night = useNightTheme();

  // 검색에서 고른 동네(자치구)의 콘텐츠만 보여 준다. 둘러보기(셀러·호스트)에서는 고를 곳이 없으므로 거르지 않는다
  const { area: pickedArea, setArea } = useArea();
  const area = browse ? null : pickedArea;
  const allEvents = data?.events ?? [];
  const events = area ? allEvents.filter((e) => e.place.district === area) : allEvents;
  const counts = area || !data ? { NOW: events.filter((e) => e.bucket === 'NOW').length, SOON: events.filter((e) => e.bucket === 'SOON').length, WEEK: events.filter((e) => e.bucket === 'WEEK').length } : data.counts;
  const weather = data?.weather ? weatherText(data.weather, t) : '';
  const weatherStale = data?.weather ? data.weather.source === 'SAMPLE' || data.weather.stale : false;
  // 헤드라인: 묻는 말 대신 지금의 상태. 곧 시작이면 가장 이른 시작 시각을 적는다
  const firstSoon = events.filter((e) => e.bucket === 'SOON').sort((a, b) => Date.parse(a.startAt) - Date.parse(b.startAt))[0];
  const [headA, headMark, headB] = splitMark(homeHeadline(counts, firstSoon ? kstTimeStr(new Date(firstSoon.startAt)) : null, t));
  // 지붕 위의 야치: 진행 중이면 초롱이 가장 밝고, 곧 시작이면 중간, 조용하면 졸고 있다
  const perch = counts.NOW > 0 ? ({ expression: 'excited', glow: 3 } as const) : counts.SOON > 0 ? ({ expression: 'default', glow: 2 } as const) : ({ expression: 'sleepy', glow: 0 } as const);

  return (
    <Screen
      backLabel={browse ? t('m.common.back') : undefined}
      barLeft={browse ? undefined : <SearchEntry />}
      disclaimer
      barRight={
        browse ? null : (
          <BarButton icon="qr" label={t('m.scan.title')} onPress={() => router.push('/scan')} />
        )
      }
      scrollProps={{
        refreshControl: (
          <RefreshControl
            refreshing={isRefetching}
            tintColor={colors.night700}
            onRefresh={() => {
              void refetch();
              void meta.refetch();
            }}
          />
        ),
      }}
    >
      {browse ? null : (
        <Day>
          <Onboarding />
        </Day>
      )}

      {/* 서울 야경 카드: 해 질 무렵의 하늘 아래에 직접 그린 서울 풍경을 깐다. 하늘의 색 변화는 이 카드에만 쓴다 */}
      <View style={[styles.hero, night && styles.heroNight]}>
        <View style={styles.heroBody}>
          <Text variant="label" weight="medium" color="ink700" style={styles.weekday}>
            {formatWeekday(clock, locale)}
            {weather ? ` · ${weather}` : ''}
            {weather && weatherStale ? t('live.notRealtimeParen') : ''}
          </Text>
          <MarkedHeadline before={headA} mark={headMark} after={headB} />
        </View>
        <View style={styles.skyline}>
          <Skyline height={120} night={night} perch={data ? perch : undefined} />
        </View>
      </View>

      {data ? <NightTimeline events={events} now={clock} compact /> : null}

      {data ? (
        <TonightView events={events} now={clock} area={area} onClearArea={() => setArea(null)} />
      ) : isPending ? (
        <Loading />
      ) : (
        <Card style={styles.error}>
          <ErrorNote error={error} onRetry={() => void refetch()} />
        </Card>
      )}

      {/* 데이터 기준과 출처. 샘플 스냅샷이면 "샘플, 실시간 아님"이 붙는다. 글을 줄일 때도 빼지 않는다 */}
      <DataStampLine stamp={meta.data?.dataStamp} show={['realtime']} style={styles.stamp} />

    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: {
    borderRadius: radius.xxl,
    overflow: 'hidden',
    backgroundImage: 'linear-gradient(180deg, #E3E8FF 0%, #EFE6F6 52%, #FFE4BD 100%)',
  },
  heroNight: { backgroundImage: 'linear-gradient(180deg, #232762 0%, #3A3180 55%, #A4607F 100%)' },
  // 밤 화면에서는 반투명 노랑이 탁해 보여서 얇은 노란 밑줄로 그린다
  highlightNight: { height: 5, bottom: 2, backgroundColor: colors.lamp400 },
  heroBody: { paddingHorizontal: 20, paddingTop: 20, paddingBottom: 132 },
  weekday: { fontSize: 14 },
  heroTitle: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end', marginTop: 6 },
  heroWord: { fontSize: 30, lineHeight: 38 },
  markGroup: { flexDirection: 'row', alignItems: 'flex-end' },
  // 형광펜 밑줄: 글자 아래쪽 38%에 등불 노랑을 깐다
  highlight: { position: 'absolute', left: -2, right: -2, bottom: 4, height: '38%', borderRadius: 3, backgroundColor: colors.lamp300 },
  skyline: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  error: { marginTop: 12 },
  stamp: { marginTop: 16 },
});
