// 성과 요약. 등급이나 순위를 붙이지 않고 원수치와 표본 수, 범위만 보여 준다(웹의 OutcomeSummaryView와 같은 내용).
// 비율은 서버가 준 rate가 있을 때만 적는다(응답 20건 이상). 없으면 건수(k/n)만 적는다.
import { StyleSheet, View } from 'react-native';
import { MERCHANT_REACTION_LABEL, type CumulativeSummary, type RunSummary } from '@shared/domain/outcome';
import { Notice, Text } from '@/components';
import { num, shareLine, shareSub, shareValue } from './format';
import { Rows, StatGrid, StatTile } from './ui';

const SELF_REPORT = '방문 확인은 자가 응답이에요.';

/** 한 번의 운영 */
export function RunSummaryView({ summary: s }: { summary: RunSummary }) {
  return (
    <View style={styles.gap}>
      {s.needsCheck ? (
        <Notice tone="warn">
          <Text variant="body" color="danger">
            <Text variant="body" color="danger" weight="bold">
              확인 필요
            </Text>
            {' · 방문 확인이 현장 인원보다 많아요.'}
          </Text>
        </Notice>
      ) : null}
      <StatGrid>
        <StatTile label="현장 인원" value={s.headcount == null ? '기록 없음' : `${num(s.headcount)}명`} />
        <StatTile label="방문 확인" value={`${num(s.checkins)}건`} sub={s.participationPct != null ? `현장 인원의 ${s.participationPct}%` : undefined} />
        <StatTile label="이 콘텐츠 때문에 왔어요" value={shareValue(s.forContent)} sub={shareSub(s.forContent)} />
        <StatTile label="그중 근처에서 더 쓸 예정" value={shareValue(s.forContentSpend)} sub={shareSub(s.forContentSpend)} />
        <StatTile label="주변 상인 반응" value={s.merchantReaction ? MERCHANT_REACTION_LABEL[s.merchantReaction] : '기록 없음'} />
        <StatTile label="민원" value={s.complaintCount == null ? '기록 없음' : `${s.complaintCount}건`} />
      </StatGrid>
      <Text variant="caption" color="ink600">
        {SELF_REPORT}
      </Text>
    </View>
  );
}

/** 여러 운영의 누적(셀러, 콘텐츠 유형)을 줄 목록으로 적는다. 지원자 카드와 유형별 카드에 넣는다. */
export function CumulativeSummaryView({ summary: s }: { summary: CumulativeSummary }) {
  if (s.runs === 0) {
    return (
      <Text variant="body" color="ink600">
        신규 · 아직 운영 기록이 없어요
      </Text>
    );
  }
  const reactionTotal = s.reactions.HELPED + s.reactions.NEUTRAL + s.reactions.HURT;
  const reactions = reactionTotal === 0 ? '기록 없음' : `도움 ${s.reactions.HELPED} · 영향 없음 ${s.reactions.NEUTRAL} · 방해 ${s.reactions.HURT}`;
  const complaints = s.complaintRuns === 0 ? '기록 없음' : `${s.complaints}건 (기록 ${s.complaintRuns}/${s.runs}회)`;
  const headcount = s.headcountMedian == null ? '기록 없음' : `${num(s.headcountMedian)}명 (중앙값)`;
  return (
    <Rows
      rows={[
        { label: '운영', value: `${s.runs}회 (현장 기록 ${s.recordedRuns}/${s.runs}회)` },
        { label: '운영당 현장 인원', value: headcount },
        { label: '콘텐츠 때문에 옴', value: shareLine(s.forContent) },
        { label: '그중 근처 소비 예정', value: shareLine(s.forContentSpend) },
        { label: '상인 반응', value: reactions },
        { label: '민원', value: complaints },
      ]}
      footer={SELF_REPORT}
    />
  );
}

const styles = StyleSheet.create({
  gap: { gap: 10 },
});
