import { SCORE_BAND_LABEL, scoreBand, type ScoreBand } from '@/lib/domain/score';
import { Pamini } from './pamini/Pamini';
import { paminiForScore } from './pamini/svg';

export const SCORE_COLOR: Record<ScoreBand, string> = {
  low: 'var(--score-low)',
  mid: 'var(--score-mid)',
  high: 'var(--score-high)',
  top: 'var(--score-top)',
};

/** 지도 캔버스는 CSS 변수를 읽지 못하므로 같은 값을 상수로도 둔다(globals.css의 --score-*와 같아야 한다). */
export const SCORE_HEX: Record<ScoreBand, string> = { low: '#dfa826', mid: '#b98310', high: '#8a5b08', top: '#553400' };

/** 점수 구간에 따라 불빛 밝기가 달라지는 파민이. 점수와 구간 이름을 글자로 함께 적는다. */
export function ScoreLamp({ score, size = 44, showLabel = true }: { score: number; size?: number; showLabel?: boolean }) {
  const band = scoreBand(score);
  const { glow, expression } = paminiForScore(score);
  return (
    <span className="inline-flex items-center gap-1.5">
      <Pamini expression={expression} glow={glow} size={size} />
      {showLabel ? (
        <span className="leading-tight">
          <span className="block text-lg font-extrabold tabular-nums text-ink-900">{score.toFixed(0)}점</span>
          <span className="block text-[11px] font-semibold text-ink-600">{SCORE_BAND_LABEL[band]}</span>
        </span>
      ) : null}
    </span>
  );
}

export function ScoreLegend() {
  const bands: ScoreBand[] = ['low', 'mid', 'high', 'top'];
  const range: Record<ScoreBand, string> = { low: '0~39', mid: '40~59', high: '60~79', top: '80~100' };
  return (
    <ul className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-700" aria-label="점수 색상 범례 (진할수록 높은 점수)">
      {bands.map((b) => (
        <li key={b} className="flex items-center gap-1.5">
          <span aria-hidden className="inline-block h-3 w-3 rounded-full" style={{ background: SCORE_COLOR[b] }} />
          {range[b]} {SCORE_BAND_LABEL[b]}
        </li>
      ))}
    </ul>
  );
}
