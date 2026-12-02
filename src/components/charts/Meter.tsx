// 미터 목록: 이름·막대·수치를 한 줄씩, 막대는 같은 기준선에 맞춘다.
// 막대는 한 가지 색(불빛 노랑)만 쓰고, 값은 항상 글자로도 적는다.
import type { ReactNode } from 'react';

export function MeterRow({ label, value, max = 100, figure, children }: { label: string; value: number; max?: number; figure: string; children?: ReactNode }) {
  const pct = Math.max(0, Math.min(100, (value / max) * 100));
  return (
    <div className="grid gap-1.5 py-3 first:pt-0 last:pb-0">
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-base font-semibold text-ink-900">{label}</span>
        <span className="shrink-0 text-base font-bold tabular-nums text-ink-900">{figure}</span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-tint/8" role="meter" aria-valuemin={0} aria-valuemax={max} aria-valuenow={Math.round(value)} aria-label={`${label} ${figure}`}>
        <div className="h-full rounded-full bg-night-900" style={{ width: `${pct}%` }} />
      </div>
      {children ? <div className="print-muted text-[13px] leading-relaxed text-ink-600">{children}</div> : null}
    </div>
  );
}

export function StatTile({ label, value, sub }: { label: string; value: string; sub?: ReactNode }) {
  return (
    <div className="card">
      <p className="print-muted text-xs font-medium text-ink-600">{label}</p>
      <p className="print-dark-text mt-1 text-2xl font-extrabold tabular-nums tracking-tight text-ink-900">{value}</p>
      {sub ? <p className="print-muted mt-1 text-xs leading-relaxed text-ink-600">{sub}</p> : null}
    </div>
  );
}
