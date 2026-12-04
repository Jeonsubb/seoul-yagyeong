// 지난 운영의 누적 성과. 등급이나 순위를 붙이지 않고 원수치와 표본 수, 범위만 보여 준다(웹의 CumulativeSummaryView와 같다).
// 비율은 응답이 충분할 때만 보이고(rate가 있을 때), 아니면 건수를 그대로 적는다.
import type { CumulativeSummary, Share } from '@shared/domain/outcome';
import { StyleSheet, View } from 'react-native';
import { Text } from '@/components';
import { StatTile, TileGrid, count } from './ui';

function shareValue(s: Share): string {
  if (s.n === 0) return '응답 없음';
  return s.rate ? `${s.rate.pct}%` : `${s.k}/${s.n}건`;
}
function shareSub(s: Share): string | undefined {
  if (s.n === 0) return undefined;
  return s.rate ? `범위 ${s.rate.low}~${s.rate.high}% · 응답 ${count(s.n)}건` : undefined;
}

export function OutcomeSummary({ summary: s }: { summary: CumulativeSummary }) {
  const reactionTotal = s.reactions.HELPED + s.reactions.NEUTRAL + s.reactions.HURT;
  const reactions = reactionTotal === 0 ? '기록 없음' : `도움 ${s.reactions.HELPED} · 영향 없음 ${s.reactions.NEUTRAL} · 방해 ${s.reactions.HURT}`;
  const complaints = s.complaintRuns === 0 ? '기록 없음' : `${s.complaints}건 (기록 ${s.complaintRuns}/${s.runs}회)`;
  return (
    <View style={styles.root}>
      <TileGrid>
        <StatTile label="운영" value={`${count(s.runs)}회`} sub={`현장 기록 ${s.recordedRuns}/${s.runs}회`} />
        <StatTile label="운영당 현장 인원" value={s.headcountMedian == null ? '기록 없음' : `${count(s.headcountMedian)}명`} sub={s.headcountMedian == null ? undefined : '중앙값'} />
        <StatTile label="이 콘텐츠 때문에 왔어요" value={shareValue(s.forContent)} sub={shareSub(s.forContent)} />
        <StatTile label="그중 근처에서 더 쓸 예정" value={shareValue(s.forContentSpend)} sub={shareSub(s.forContentSpend)} />
      </TileGrid>
      {reactionTotal > 0 || s.complaintRuns > 0 ? (
        <Text variant="label" color="ink700">
          상인 반응 {reactions} · 민원 {complaints}
        </Text>
      ) : null}
      <Text variant="caption" color="ink600">
        방문 확인은 자가 응답이에요.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: 10 },
});
