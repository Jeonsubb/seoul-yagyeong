// 효과 리포트: 콘텐츠를 운영한 날과 아닌 날의 야간(17~24시) 인구·결제를 비교하고, 운영 기록과 유형별 누적 성과, 분기 참고 지표를 보여 준다.
// 등급이나 순위를 붙이지 않는다. 예시(합성) 시계열로 볼 때는 실제 값이 아님을 화면 곳곳에 표시한다.
import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { CONTENT_TYPE_LABEL } from '@shared/domain/content-types';
import { formatKstDate, formatKstShort, formatKstStamp, quarterLabel } from '@shared/time';
import { Button, Card, Notice, SampleBadge, Screen, Segment, Text } from '@/components';
import { reportQuery, type DataStamp, type ReportData, type ReportDays } from '@/features/manage/api';
import { BarChart, type BarDatum } from '@/features/manage/BarChart';
import { num, numOrDash, signedPct, won } from '@/features/manage/format';
import { CumulativeSummaryView } from '@/features/manage/OutcomeViews';
import { ErrorBlock, LoadingBlock, ManageGate, SectionTitle, StatGrid, StatTile } from '@/features/manage/ui';
import { tint } from '@/theme';

const PERIODS = [
  { value: '14', label: '최근 14일' },
  { value: '28', label: '최근 28일' },
  { value: '56', label: '최근 56일' },
] as const;
const DOW = ['일', '월', '화', '수', '목', '금', '토'];
const RUNS_SHOWN = 3;

export default function ReportScreen() {
  return (
    <ManageGate title="효과 리포트">
      <Report />
    </ManageGate>
  );
}

function Report() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [days, setDays] = useState<ReportDays>(28);
  const [demo, setDemo] = useState(false);
  const { data, error, isPending, refetch } = useQuery(reportQuery(id, days, demo));

  return (
    <Screen
      title="효과 리포트"
      subtitle={data ? `${data.place.name} · ${formatKstDate(new Date(data.since))}~${formatKstDate(new Date(data.until))} · 야간 17~24시` : undefined}
      backLabel={data?.place.name ?? '거점'}
     
    >
      <Segment value={String(days) as (typeof PERIODS)[number]['value']} options={PERIODS} onChange={(v) => setDays(Number(v) as ReportDays)} accessibilityLabel="기간" />
      {isPending ? <LoadingBlock /> : error || !data ? <ErrorBlock error={error} onRetry={() => void refetch()} /> : <ReportBody data={data} onDemo={setDemo} />}
    </Screen>
  );
}

function ReportBody({ data, onDemo }: { data: ReportData; onDemo: (demo: boolean) => void }) {
  const { comparison: cmp, nightly, demo } = data;
  const [allRuns, setAllRuns] = useState(false);
  const runs = allRuns ? data.runs : data.runs.slice(0, RUNS_SHOWN);
  const sampleTag = demo ? <SampleBadge label="예시" /> : undefined;

  const bars = (pick: (d: ReportData['nightly'][number]) => number | null): BarDatum[] =>
    nightly.map((d) => ({ label: `${Number(d.date.slice(5, 7))}/${Number(d.date.slice(8, 10))}(${DOW[d.dow] ?? ''})`, value: pick(d), primary: d.operated }));
  const legend: [string, string] = ['콘텐츠 운영일', '비운영일'];
  const q = data.quarterly;
  const living = data.livingPop && data.livingPop.nightly.length > 0 ? data.livingPop : null;

  return (
    <View style={styles.body}>
      {demo ? (
        <Notice tone="sample">
          <Text variant="body" weight="bold">
            예시 시계열로 보는 중이에요. 아래 인구·결제 수치는 실제 수집값이 아니에요.
          </Text>
          <Text variant="body" color="ink700" style={styles.noticeBody}>
            화면 모양을 미리 보려고 무작위로 만든 값이에요. 운영일과 비운영일의 차이에는 의미가 없으니 판단에 쓰지 마세요.
          </Text>
          <Button small variant="secondary" title="실제 수집값으로 보기" onPress={() => onDemo(false)} style={styles.noticeButton} />
        </Notice>
      ) : null}

      {!data.hotspot ? (
        <Notice tone="warn">이 자리 가까이에 서울 실시간 도시데이터 장소가 없어서 운영일과 비운영일을 비교할 수 없어요. 운영 기록과 분기 참고 지표만 보여 드려요.</Notice>
      ) : (
        <>
          <Text variant="label" color="ink700">
            실시간 장소 “{data.hotspot.name}”의 기록을 날짜별 야간 평균으로 묶었어요.
            {!demo ? ` 이 기간의 실제 스냅샷 ${num(data.snapshotCounts.live)}개(야간 ${nightly.length}일).` : ''}
          </Text>

          {!demo && !data.enough ? (
            <Notice tone="warn">
              <Text variant="body" weight="bold" color="danger">
                아직 비교하기에는 수집 기간이 짧아요.
              </Text>
              <Text variant="body" color="danger" style={styles.noticeBody}>
                운영일 {cmp.op.days}일, 비운영일 {cmp.nonOp.days}일의 야간 기록이 있어요. 양쪽 모두 {data.minDaysForClaim}일 이상 쌓이면 비교할 수 있어요.
              </Text>
              {data.snapshotCounts.demo > 0 ? <Button small variant="secondary" title="예시 시계열로 미리 보기 (실제 값 아님)" onPress={() => onDemo(true)} style={styles.noticeButton} /> : null}
            </Notice>
          ) : null}

          {nightly.length > 0 ? (
            <>
              <View>
                <SectionTitle first title="운영일과 비운영일" accessory={sampleTag} note={`운영일 ${cmp.op.days}일 · 비운영일 ${cmp.nonOp.days}일`} />
                <StatGrid>
                  <StatTile wide label="야간 평균 인구 (운영일)" value={`${numOrDash(cmp.op.avgPop)}명`} sub={`비운영일 ${numOrDash(cmp.nonOp.avgPop)}명 대비 ${signedPct(cmp.diffPct.pop)}`} />
                  <StatTile wide label="야간 평균 결제 건수 (운영일)" value={`${numOrDash(cmp.op.avgPayCnt)}건`} sub={`비운영일 ${numOrDash(cmp.nonOp.avgPayCnt)}건 대비 ${signedPct(cmp.diffPct.payCnt)}`} />
                  <StatTile
                    wide
                    label="야간 평균 결제 금액 (운영일)"
                    value={cmp.op.avgPayAmt == null ? '–' : won(cmp.op.avgPayAmt)}
                    sub={`비운영일 ${cmp.nonOp.avgPayAmt == null ? '–' : won(cmp.nonOp.avgPayAmt)} 대비 ${signedPct(cmp.diffPct.payAmt)}`}
                  />
                </StatGrid>
                {cmp.sameDowPopDiffPct != null ? (
                  <Text variant="caption" color="ink600" style={styles.caption}>
                    같은 요일끼리만 비교하면 인구는 {signedPct(cmp.sameDowPopDiffPct)} ({cmp.sameDowPairs}일 기준).
                  </Text>
                ) : null}
              </View>

              <BarChart title={`날짜별 야간 평균 인구${demo ? ' (예시)' : ''}`} unit="명" legend={legend} data={bars((d) => Math.round(d.avgPop))} />
              <BarChart title={`날짜별 야간 평균 결제 건수${demo ? ' (예시)' : ''}`} unit="건" legend={legend} data={bars((d) => (d.avgPayCnt == null ? null : Math.round(d.avgPayCnt * 10) / 10))} />

              <View style={styles.caveats}>
                {[...cmp.caveats, '실시간 장소는 거점보다 넓은 구역이라, 거점 한 곳의 변화가 그대로 드러나지 않을 수 있어요.', '인구는 실시간 인구 추정 범위의 중간값, 결제는 신한카드 내국인 결제 집계예요.'].map((c) => (
                  <View key={c} style={styles.caveat}>
                    <Text variant="caption" color="ink600">
                      ·
                    </Text>
                    <Text variant="caption" color="ink600" style={styles.caveatText}>
                      {c}
                    </Text>
                  </View>
                ))}
              </View>
            </>
          ) : demo ? (
            <Notice>이 기간에는 예시 시계열이 없어요.</Notice>
          ) : null}
        </>
      )}

      {/* 서울 생활인구(행정동별): 실시간 장소가 없는 거점도 운영일과 비운영일을 비교할 수 있다 */}
      {living ? (
        <View>
          <SectionTitle
            first
            title="생활인구로 본 운영일과 비운영일"
            accessory={living.source === 'SAMPLE' ? <SampleBadge label="샘플" /> : undefined}
            note={`${living.dong.gu} ${living.dong.name} · 운영일 ${living.comparison.op.days}일 · 비운영일 ${living.comparison.nonOp.days}일`}
          />
          {!living.enough ? <Notice style={styles.livingNote}>{`운영일과 비운영일이 각각 ${data.minDaysForClaim}일 이상 쌓이면 의미 있는 비교가 돼요.`}</Notice> : null}
          <StatGrid>
            <StatTile wide label="야간 평균 생활인구 (운영일)" value={`${numOrDash(living.comparison.op.avgPop)}명`} sub={`비운영일 ${numOrDash(living.comparison.nonOp.avgPop)}명 대비 ${signedPct(living.comparison.diffPct.pop)}`} />
            <StatTile wide label="20~30대 비중 (운영일)" value={living.share2030.op == null ? '–' : `${living.share2030.op}%`} sub={`비운영일 ${living.share2030.nonOp == null ? '–' : `${living.share2030.nonOp}%`}`} />
          </StatGrid>
          {living.comparison.sameDowPopDiffPct != null ? (
            <Text variant="caption" color="ink600" style={styles.caption}>
              같은 요일끼리만 비교하면 {signedPct(living.comparison.sameDowPopDiffPct)} ({living.comparison.sameDowPairs}일 기준).
            </Text>
          ) : null}
          <View style={styles.livingChart}>
            <BarChart
              title="날짜별 야간 평균 생활인구"
              unit="명"
              legend={legend}
              data={living.nightly.map((d) => ({ label: `${Number(d.date.slice(5, 7))}/${Number(d.date.slice(8, 10))}(${DOW[d.dow] ?? ''})`, value: d.avgPop, primary: d.operated }))}
            />
          </View>
          <Text variant="caption" color="ink600" style={styles.caption}>
            행정동 단위, 17~24시{living.lastDate ? ` · ${living.lastDate.slice(5).replace('-', '.')}까지` : ''} · 출처: 서울특별시·KT, 서울시 통신데이터
          </Text>
        </View>
      ) : null}

      <View>
        <SectionTitle first title="콘텐츠 운영 기록" count={`${data.runs.length}회`} />
        {data.runs.length === 0 ? (
          <Text variant="body" color="ink600">
            이 기간에 운영한 콘텐츠가 없어요.
          </Text>
        ) : (
          <>
            <Card flush>
              <View style={[styles.tr, styles.th]}>
                <Text variant="caption" weight="semibold" color="ink600" style={styles.cDate}>
                  날짜
                </Text>
                <Text variant="caption" weight="semibold" color="ink600" style={styles.cMain}>
                  콘텐츠
                </Text>
                <Text variant="caption" weight="semibold" color="ink600" align="right" style={styles.cNum}>
                  현장 인원
                </Text>
                <Text variant="caption" weight="semibold" color="ink600" align="right" style={styles.cNum}>
                  방문 확인
                </Text>
              </View>
              {runs.map((r) => {
                const s = r.summary;
                const head = s?.headcount == null ? '–' : `${num(s.headcount)}명`;
                const chk = s ? `${num(s.checkins)}건` : '–';
                return (
                  <View
                    key={r.slotId}
                    accessible
                    accessibilityLabel={`${formatKstDate(new Date(r.startAt))}, ${r.title}${r.sample ? ', 예시' : ''}, 현장 인원 ${head}, 방문 확인 ${chk}${s?.needsCheck ? ', 확인 필요' : ''}`}
                    style={[styles.tr, styles.td]}
                  >
                    <Text variant="label" tabular style={styles.cDate}>
                      {formatKstDate(new Date(r.startAt))}
                    </Text>
                    <View style={styles.cMain}>
                      <Text variant="label" weight="semibold">
                        {r.title}
                      </Text>
                      {r.contentType ? (
                        <Text variant="caption" color="ink600">
                          {CONTENT_TYPE_LABEL[r.contentType] ?? r.contentType}
                          {r.operatorName ? ` · ${r.operatorName}` : ''}
                        </Text>
                      ) : null}
                      {r.sample ? <SampleBadge label="예시" style={styles.rowBadge} /> : null}
                    </View>
                    <Text variant="label" tabular align="right" style={styles.cNum}>
                      {head}
                    </Text>
                    <View style={styles.cNum}>
                      <Text variant="label" tabular align="right">
                        {chk}
                      </Text>
                      {s?.needsCheck ? (
                        <Text variant="caption" weight="semibold" color="danger" align="right">
                          확인 필요
                        </Text>
                      ) : null}
                    </View>
                  </View>
                );
              })}
            </Card>
            {data.runs.length > RUNS_SHOWN && !allRuns ? <Button small variant="ghost" title={`${data.runs.length - RUNS_SHOWN}개 더 보기`} onPress={() => setAllRuns(true)} /> : null}
          </>
        )}
      </View>

      {data.byType.length ? (
        <View>
          <SectionTitle first title="콘텐츠 유형별 성과" accessory={data.place.isSample ? <SampleBadge label="예시" /> : undefined} note="현장 기록이 있고 방문 확인이 현장 인원을 넘지 않는 운영만" />
          <View style={styles.cards}>
            {data.byType.map((t) => (
              <Card key={t.contentType} style={styles.typeCard}>
                <Text variant="lead" weight="bold">
                  {CONTENT_TYPE_LABEL[t.contentType] ?? t.contentType}
                </Text>
                <CumulativeSummaryView summary={t.summary} />
              </Card>
            ))}
          </View>
        </View>
      ) : null}

      {q ? (
        <View>
          <SectionTitle first title="분기 참고 지표" note={`${q.areaName} 상권 · ${quarterLabel(q.quarter)}`} />
          <StatGrid>
            <StatTile wide label="야간 유동인구" value={`${num(q.nightPop)}명`} sub={q.totalPop > 0 ? `전체의 ${((q.nightPop / q.totalPop) * 100).toFixed(1)}%` : undefined} />
            <StatTile wide label="야간 추정매출 (분기)" value={won(q.nightSales)} sub={q.totalSales > 0 ? `전체 매출의 ${((q.nightSales / q.totalSales) * 100).toFixed(1)}%` : undefined} />
            <StatTile wide label="상권 면적" value={`${num(q.areaSqm)}m²`} sub={`${q.gu} ${q.dong}`} />
          </StatGrid>
          <Text variant="caption" color="ink600" style={styles.caption}>
            분기 데이터는 날짜별로 나뉘지 않아 운영일과 비운영일을 구분할 수 없어요. 상권의 규모를 가늠하는 참고 지표예요.
          </Text>
        </View>
      ) : null}

      <DataStampLine stamp={data.dataStamp} generatedAt={data.until} />
    </View>
  );
}

/** 데이터 기준 시각과 출처. 샘플 스냅샷이면 "실시간 아님"을 함께 적는다. 글을 줄일 때도 빼지 않는다. */
function DataStampLine({ stamp, generatedAt }: { stamp: DataStamp; generatedAt: string }) {
  const parts = [
    stamp.quarterly ? `상권 ${quarterLabel(stamp.quarterly.quarter)}${stamp.quarterly.mode === 'SAMPLE' ? '(샘플)' : ''}` : '상권 데이터 수집 전',
    stamp.realtime ? `실시간 ${formatKstShort(new Date(stamp.realtime.lastSuccessAt))}${stamp.realtime.mode === 'SAMPLE' ? '(샘플, 실시간 아님)' : ''}` : '실시간 데이터 수집 전',
  ];
  const sample = stamp.quarterly?.mode === 'SAMPLE' || stamp.realtime?.mode === 'SAMPLE';
  return (
    <View style={styles.stamp}>
      {sample ? <SampleBadge label="샘플 스냅샷" /> : null}
      <Text variant="caption" color="ink500">
        <Text variant="caption" weight="semibold" color="ink600">
          데이터 기준{' '}
        </Text>
        {parts.join(' · ')} · 출처: 서울 열린데이터광장
      </Text>
      <Text variant="caption" color="ink500" tabular>
        리포트 생성 {formatKstStamp(new Date(generatedAt))} · 서울야경(서울시 공식 서비스 아님)
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  body: { marginTop: 20, gap: 28 },
  noticeBody: { marginTop: 4 },
  noticeButton: { marginTop: 12 },
  caption: { marginTop: 8 },
  livingNote: { marginBottom: 10 },
  livingChart: { marginTop: 12 },
  caveats: { gap: 4, marginTop: -8 },
  caveat: { flexDirection: 'row', gap: 6 },
  caveatText: { flex: 1 },
  tr: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, paddingHorizontal: 16 },
  th: { paddingTop: 14, paddingBottom: 8 },
  td: { paddingVertical: 12, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: tint(0.16) },
  cDate: { width: 58 },
  cMain: { flex: 1 },
  cNum: { width: 58 },
  rowBadge: { marginTop: 4 },
  cards: { gap: 12 },
  typeCard: { gap: 10 },
  stamp: { gap: 4 },
});
