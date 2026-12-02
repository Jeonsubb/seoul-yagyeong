'use client';

// 날짜 고르기: 브라우저의 달력 창 대신, 가로로 넘기는 날짜 칩에서 고른다.
// 칩은 라디오 버튼이라 키보드 방향키로 옮길 수 있고, 고른 값은 폼의 name 그대로(YYYY-MM-DD) 전송된다.
import { useEffect, useRef } from 'react';
import { dayOptions } from '@/lib/time';
import { useFormState } from './ActionForm';

interface Props {
  name: string;
  legend: string;
  /** 첫 날짜(KST YYYY-MM-DD)와 보여 줄 날 수 */
  from: string;
  count: number;
  defaultValue: string;
  required?: boolean;
  className?: string;
}

export function DayPicker({ name, legend, from, count, defaultValue, required, className = '' }: Props) {
  const { state } = useFormState();
  const error = state.fieldErrors?.[name];
  const days = dayOptions(from, count);
  const box = useRef<HTMLDivElement>(null);

  // 처음 고른 날짜가 보이는 위치로 넘겨 둔다(화면 전체는 움직이지 않는다)
  useEffect(() => {
    const el = box.current;
    const checked = el?.querySelector<HTMLElement>('label:has(input:checked)');
    if (el && checked) el.scrollLeft = Math.max(0, checked.offsetLeft - el.clientWidth / 2 + checked.offsetWidth / 2);
  }, []);

  return (
    // fieldset은 기본적으로 내용 폭보다 줄어들지 않는다. min-w-0을 줘야 안쪽 칩 목록이 가로로 넘겨진다.
    <fieldset className={`min-w-0 ${className}`} data-picker={name}>
      <legend className="label">
        {legend}
        {required ? <span className="ml-0.5 text-danger" aria-hidden>*</span> : null}
        {required ? <span className="sr-only"> (필수)</span> : null}
      </legend>
      <div ref={box} className="no-scrollbar -mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1">
        {days.map((d, i) => (
          <label
            key={d.value}
            data-date={d.value}
            className="flex min-h-[64px] w-[52px] shrink-0 cursor-pointer flex-col items-center justify-center rounded-[14px] bg-tint/6 text-ink-800 has-[:checked]:bg-night-900 has-[:checked]:text-surface has-[:focus-visible]:outline has-[:focus-visible]:outline-[3px] has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-night-700"
          >
            <input type="radio" name={name} value={d.value} defaultChecked={d.value === defaultValue} className="sr-only" />
            <span className="text-[11px] font-semibold opacity-80">{i === 0 || d.day === 1 ? `${d.month}월` : d.dow}</span>
            <span className="mt-0.5 text-lg font-bold tabular-nums leading-none">{d.day}</span>
            <span className="sr-only">
              {d.month}월 {d.day}일 {d.dow}요일
            </span>
            {i === 0 || d.day === 1 ? <span className="mt-0.5 text-[10px] font-medium opacity-80" aria-hidden>{d.dow}</span> : null}
          </label>
        ))}
      </div>
      {error ? (
        <p className="field-error" role="alert">
          {error}
        </p>
      ) : null}
    </fieldset>
  );
}

/** 30분 단위 시각 목록. extra는 목록에 없는 기본값(예: 23:59)을 끼워 넣는다. */
export function timeOptions(extra?: string): string[] {
  const out: string[] = [];
  for (let h = 0; h < 24; h++) for (const m of ['00', '30']) out.push(`${String(h).padStart(2, '0')}:${m}`);
  if (extra && !out.includes(extra)) out.push(extra);
  return out.sort();
}
