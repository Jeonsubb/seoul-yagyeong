'use client';

// 세로 막대 차트 (SVG 직접 그리기, 외부 차트 라이브러리 없음).
// - 축은 하나만 쓴다. 단위가 다른 지표는 차트를 나눠 그린다.
// - 막대는 최대 24px 두께, 위쪽만 4px 둥글게, 막대 사이 2px 간격.
// - 2계열 이상이면 범례를 항상 표시하고, 모든 값은 "표로 보기"에서도 확인할 수 있다.
// - 막대에 마우스를 올리거나 키보드 초점을 주면 그 구간의 모든 계열 값을 보여 준다.

import { useEffect, useId, useRef, useState } from 'react';

export interface ChartSeries {
  name: string;
  /** CSS 색상 값 또는 변수 (예: var(--chart-a)) */
  color: string;
  values: (number | null)[];
}

interface Props {
  title: string;
  /** 차트가 무엇을 보여 주는지 한 문장 (스크린 리더용 요약 겸 부제) */
  summary: string;
  categories: string[];
  series: ChartSeries[];
  /** grouped: 구간마다 계열을 나란히, single: 구간마다 값이 있는 계열 하나만 가운데에 */
  layout?: 'grouped' | 'single';
  /** 값 표기 방식. 서버 컴포넌트에서 함수를 넘길 수 없어서 이름으로 고른다. compact: 1.2만, decimal: 소수 1자리 */
  valueFormat?: 'compact' | 'decimal';
  unit?: string;
  height?: number;
  /** x축 라벨을 몇 개마다 하나씩 표시할지 (자동 계산을 덮어쓸 때) */
  labelEvery?: number;
}

function niceMax(v: number): number {
  if (v <= 0) return 1;
  const exp = Math.pow(10, Math.floor(Math.log10(v)));
  const f = v / exp;
  const nice = f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10;
  return nice * exp;
}

function compact(v: number): string {
  if (v >= 100_000_000) return `${+(v / 100_000_000).toFixed(1)}억`;
  if (v >= 10_000) return `${+(v / 10_000).toFixed(v >= 100_000 ? 0 : 1)}만`;
  return v.toLocaleString('ko-KR');
}

export function ColumnChart({ title, summary, categories, series, layout = 'grouped', valueFormat = 'compact', unit = '', height = 210, labelEvery }: Props) {
  const format = valueFormat === 'decimal' ? (v: number) => `${+v.toFixed(1)}` : compact;
  const wrap = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(340);
  const [active, setActive] = useState<number | null>(null);
  const id = useId();

  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setWidth(Math.max(260, Math.round(entry.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const m = { top: 14, right: 6, bottom: 26, left: 40 };
  const plotW = width - m.left - m.right;
  const plotH = height - m.top - m.bottom;
  const all = series.flatMap((s) => s.values.filter((v): v is number => v != null));
  const max = niceMax(Math.max(0, ...all));
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => t * max);
  const band = plotW / Math.max(1, categories.length);
  const perBand = layout === 'grouped' ? series.length : 1;
  const gap = 2;
  const barW = Math.max(2, Math.min(24, (band - 6 - gap * (perBand - 1)) / perBand));
  const groupW = barW * perBand + gap * (perBand - 1);
  const y = (v: number) => m.top + plotH - (v / max) * plotH;
  const every = labelEvery ?? Math.max(1, Math.ceil((categories.length * 44) / plotW));

  const bar = (x: number, v: number) => {
    const top = y(v);
    const h = m.top + plotH - top;
    const r = Math.min(4, barW / 2, h);
    return `M${x} ${m.top + plotH}V${top + r}Q${x} ${top} ${x + r} ${top}H${x + barW - r}Q${x + barW} ${top} ${x + barW} ${top + r}V${m.top + plotH}Z`;
  };

  const tipLeft = active == null ? 0 : Math.min(Math.max(m.left + band * active + band / 2, 78), width - 78);

  return (
    <figure className="card print-dark-text" aria-labelledby={`${id}-t`}>
      <figcaption>
        <p id={`${id}-t`} className="text-base font-bold text-ink-900">
          {title}
        </p>
        <p className="print-muted mt-0.5 text-xs leading-relaxed text-ink-600">{summary}</p>
      </figcaption>

      {series.length >= 2 ? (
        <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-800" aria-label="범례">
          {series.map((s) => (
            <li key={s.name} className="flex items-center gap-1.5">
              <span aria-hidden className="inline-block h-2.5 w-2.5 rounded-[3px]" style={{ background: s.color }} />
              {s.name}
            </li>
          ))}
        </ul>
      ) : null}

      <div ref={wrap} className="relative mt-2" onPointerLeave={() => setActive(null)}>
        <svg width={width} height={height} role="img" aria-label={`${title}. ${summary}`} className="block max-w-full">
          {ticks.map((t) => (
            <g key={t}>
              <line x1={m.left} x2={width - m.right} y1={y(t)} y2={y(t)} stroke="var(--chart-grid)" strokeWidth={1} />
              <text x={m.left - 6} y={y(t) + 3.5} textAnchor="end" fontSize={10.5} fill="var(--chart-axis)">
                {format(t)}
              </text>
            </g>
          ))}
          {categories.map((c, i) => {
            const x0 = m.left + band * i + (band - groupW) / 2;
            const present = series.map((s, si) => ({ s, si, v: s.values[i] })).filter((p) => p.v != null);
            const label = `${c}: ${present.map((p) => `${p.s.name} ${format(p.v as number)}${unit}`).join(', ') || '값 없음'}`;
            return (
              <g
                key={c + i}
                tabIndex={0}
                role="img"
                aria-label={label}
                onPointerEnter={() => setActive(i)}
                onPointerDown={() => setActive(i)}
                onFocus={() => setActive(i)}
                onBlur={() => setActive(null)}
                style={{ outline: 'none' }}
              >
                {/* 막대보다 넓은 투명 영역으로 가리키기 쉽게 한다 */}
                <rect x={m.left + band * i} y={m.top} width={band} height={plotH + m.bottom} fill={active === i ? 'rgb(28 26 23 / 0.05)' : 'transparent'} />
                {present.map((p, k) => {
                  const slot = layout === 'grouped' ? p.si : 0;
                  const x = layout === 'grouped' ? x0 + slot * (barW + gap) : m.left + band * i + (band - barW) / 2 + k * 0;
                  return <path key={p.s.name} d={bar(x, p.v as number)} fill={p.s.color} opacity={active == null || active === i ? 1 : 0.55} />;
                })}
                {i % every === 0 ? (
                  <text x={m.left + band * i + band / 2} y={height - 8} textAnchor="middle" fontSize={10.5} fill="var(--chart-axis)">
                    {c}
                  </text>
                ) : null}
              </g>
            );
          })}
          <line x1={m.left} x2={width - m.right} y1={m.top + plotH} y2={m.top + plotH} stroke="var(--chart-axis)" strokeWidth={1} opacity={0.6} />
        </svg>
        {active != null ? (
          <div
            className="no-print pointer-events-none absolute top-0 z-10 glass-sheet w-[150px] -translate-x-1/2 rounded-lg px-3 py-2 text-xs"
            style={{ left: tipLeft }}
            role="status"
          >
            <p className="mb-1 text-ink-600">{categories[active]}</p>
            {series.map((s) =>
              s.values[active] == null ? null : (
                <p key={s.name} className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5 text-ink-700">
                    <span aria-hidden className="inline-block h-0.5 w-3 rounded" style={{ background: s.color }} />
                    {s.name}
                  </span>
                  <strong className="font-bold tabular-nums text-ink-900">
                    {format(s.values[active] as number)}
                    {unit}
                  </strong>
                </p>
              ),
            )}
          </div>
        ) : null}
      </div>

      <details className="mt-2 text-xs">
        <summary className="cursor-pointer py-3 text-ink-600 hover:text-ink-900">표로 보기</summary>
        <div className="mt-2 max-h-64 overflow-auto">
          <table className="table-plain">
            <caption className="sr-only">{title}</caption>
            <thead>
              <tr>
                <th scope="col">구분</th>
                {series.map((s) => (
                  <th key={s.name} scope="col" className="text-right">
                    {s.name}
                    {unit ? ` (${unit})` : ''}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {categories.map((c, i) => (
                <tr key={c + i}>
                  <th scope="row" className="!border-tint/8 font-normal text-ink-800">
                    {c}
                  </th>
                  {series.map((s) => (
                    <td key={s.name} className="text-right tabular-nums">
                      {s.values[i] == null ? '–' : (s.values[i] as number).toLocaleString('ko-KR', { maximumFractionDigits: 1 })}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </figure>
  );
}
