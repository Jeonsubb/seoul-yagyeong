// 수익 배분 내역: 신고 매출과 거점·플랫폼·운영자 몫. 정산 기록에 남은 값(신고 시점의 비율)을 그대로 보여 준다.
import { won } from '@/components/ui';

interface Props {
  salesAmount: number;
  placeSharePct: number;
  platformFeePct: number;
  placeShareAmount: number;
  platformFeeAmount: number;
  /** 보는 사람: 강조할 줄이 달라진다 */
  viewer: 'operator' | 'manager';
}

export function RevenueSplitView({ salesAmount, placeSharePct, platformFeePct, placeShareAmount, platformFeeAmount, viewer }: Props) {
  const rows: [string, number, boolean][] = [
    ['신고 매출', salesAmount, false],
    [`거점 몫 (${placeSharePct}%)`, placeShareAmount, viewer === 'manager'],
    [`플랫폼 수수료 (${platformFeePct}%)`, platformFeeAmount, false],
    ['운영자 몫', salesAmount - placeShareAmount - platformFeeAmount, viewer === 'operator'],
  ];
  return (
    <dl className="well grid grid-cols-[1fr_auto] gap-x-4 gap-y-1.5 p-3.5 text-sm">
      {rows.map(([label, amount, strong]) => (
        <div key={label} className="contents">
          <dt className={strong ? 'font-bold text-ink-900' : 'text-ink-700'}>{label}</dt>
          <dd className={`text-right tabular-nums ${strong ? 'font-bold text-ink-900' : 'text-ink-900'}`}>{won(amount)}</dd>
        </div>
      ))}
    </dl>
  );
}
