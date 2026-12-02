// 성과 요약 표시. 등급이나 순위를 붙이지 않고 원수치와 표본 수, 범위만 보여 준다.
import { StatTile } from '@/components/charts/Meter';
import { Notice } from '@/components/ui';
import { MERCHANT_REACTION_LABEL, type CumulativeSummary, type RunSummary, type Share } from '@/lib/domain/outcome';

/** 비율은 표본이 충분할 때만 보여 주고, 아니면 건수를 그대로 적는다. */
function shareValue(s: Share): string {
  if (s.n === 0) return '응답 없음';
  return s.rate ? `${s.rate.pct}%` : `${s.k}/${s.n}건`;
}
function shareSub(s: Share): string | undefined {
  if (s.n === 0) return undefined;
  // 응답이 적어 비율을 보여 주지 않을 때는 건수만 적혀 있으므로 설명을 붙이지 않는다
  return s.rate ? `범위 ${s.rate.low}~${s.rate.high}% · 응답 ${s.n}건` : undefined;
}
function shareLine(s: Share): string {
  if (s.n === 0) return '응답 없음';
  return s.rate ? `${s.rate.pct}% (범위 ${s.rate.low}~${s.rate.high}%, 응답 ${s.n}건)` : `${s.k}/${s.n}건`;
}

const SELF_REPORT = <p className="print-muted text-xs text-ink-600">방문 확인은 자가 응답이에요.</p>;

/** 한 번의 운영 */
export function RunSummaryView({ summary: s }: { summary: RunSummary }) {
  return (
    <div className="grid gap-3">
      {s.needsCheck ? (
        <Notice tone="warn">
          <strong>확인 필요</strong> · 방문 확인이 현장 인원보다 많아요.
        </Notice>
      ) : null}
      <div className="grid grid-cols-2 gap-3">
        <StatTile label="현장 인원" value={s.headcount == null ? '기록 없음' : `${s.headcount.toLocaleString('ko-KR')}명`} />
        <StatTile label="방문 확인" value={`${s.checkins.toLocaleString('ko-KR')}건`} sub={s.participationPct != null ? `현장 인원의 ${s.participationPct}%` : undefined} />
        <StatTile label="이 콘텐츠 때문에 왔어요" value={shareValue(s.forContent)} sub={shareSub(s.forContent)} />
        <StatTile label="그중 근처에서 더 쓸 예정" value={shareValue(s.forContentSpend)} sub={shareSub(s.forContentSpend)} />
        <StatTile label="주변 상인 반응" value={s.merchantReaction ? MERCHANT_REACTION_LABEL[s.merchantReaction] : '기록 없음'} />
        <StatTile label="민원" value={s.complaintCount == null ? '기록 없음' : `${s.complaintCount}건`} />
      </div>
      {SELF_REPORT}
    </div>
  );
}

/** 여러 운영의 누적(운영자, 콘텐츠 유형). compact는 지원자 카드 안에 넣는 짧은 형태다. */
export function CumulativeSummaryView({ summary: s, compact = false }: { summary: CumulativeSummary; compact?: boolean }) {
  if (s.runs === 0) return <p className="text-sm text-ink-600">신규 · 아직 운영 기록이 없어요</p>;
  const reactionTotal = s.reactions.HELPED + s.reactions.NEUTRAL + s.reactions.HURT;
  const reactions = reactionTotal === 0 ? '기록 없음' : `도움 ${s.reactions.HELPED} · 영향 없음 ${s.reactions.NEUTRAL} · 방해 ${s.reactions.HURT}`;
  const complaints = s.complaintRuns === 0 ? '기록 없음' : `${s.complaints}건 (기록 ${s.complaintRuns}/${s.runs}회)`;
  const headcount = s.headcountMedian == null ? '기록 없음' : `${s.headcountMedian.toLocaleString('ko-KR')}명`;

  if (compact) {
    const rows: [string, string][] = [
      ['운영', `${s.runs}회 (현장 기록 ${s.recordedRuns}/${s.runs}회)`],
      ['운영당 현장 인원', s.headcountMedian == null ? headcount : `${headcount} (중앙값)`],
      ['콘텐츠 때문에 옴', shareLine(s.forContent)],
      ['그중 근처 소비 예정', shareLine(s.forContentSpend)],
      ['상인 반응', reactions],
      ['민원', complaints],
    ];
    return (
      <div className="well p-3 text-[13px]">
        <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
          {rows.map(([k, v]) => (
            <div key={k} className="contents">
              <dt className="text-ink-600">{k}</dt>
              <dd className="font-semibold tabular-nums text-ink-900">{v}</dd>
            </div>
          ))}
        </dl>
        <p className="print-muted mt-1.5 text-xs text-ink-600">방문 확인은 자가 응답이에요.</p>
      </div>
    );
  }

  return (
    <div className="grid gap-3">
      <div className="grid grid-cols-2 gap-3">
        <StatTile label="운영" value={`${s.runs}회`} sub={`현장 기록 ${s.recordedRuns}/${s.runs}회`} />
        <StatTile label="운영당 현장 인원" value={headcount} sub={s.headcountMedian == null ? undefined : '중앙값'} />
        <StatTile label="이 콘텐츠 때문에 왔어요" value={shareValue(s.forContent)} sub={shareSub(s.forContent)} />
        <StatTile label="그중 근처에서 더 쓸 예정" value={shareValue(s.forContentSpend)} sub={shareSub(s.forContentSpend)} />
      </div>
      {reactionTotal > 0 || s.complaintRuns > 0 ? (
        <p className="text-[13px] text-ink-700">
          상인 반응 {reactions} · 민원 {complaints}
        </p>
      ) : null}
      {SELF_REPORT}
    </div>
  );
}
