'use client';

import { useState } from 'react';
import { CONTENT_TYPES } from '@/lib/domain/content-types';
import type { ActionState } from '@/lib/validation';
import { ActionForm, Field, FieldGroup, SubmitButton } from './ActionForm';

interface Props {
  action: (prev: ActionState, fd: FormData) => Promise<ActionState>;
  foodEnabled: boolean;
  privateSpace: boolean;
  /** 날짜 입력 기본값·최솟값 (KST YYYY-MM-DD) */
  today: string;
  defaultDate: string;
  defaultDeadline: string;
}

export function SlotForm({ action, foodEnabled, privateSpace, today, defaultDate, defaultDeadline }: Props) {
  const [feeType, setFeeType] = useState<'FREE' | 'FEE' | 'SUBSIDY'>('FREE');
  return (
    <ActionForm action={action} className="grid gap-5" aria-label="슬롯 등록">
      <input type="hidden" name="__has_allowedTypes" value="1" />
      <Field name="title" label="자리 이름" hint="예: 금요일 중앙 광장 자리" required>
        {(p) => <input {...p} type="text" className="input" maxLength={40} />}
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field name="date" label="날짜" required className="col-span-2">
          {(p) => <input {...p} type="date" className="input" min={today} defaultValue={defaultDate} />}
        </Field>
        <Field name="startTime" label="시작" required>
          {(p) => <input {...p} type="time" className="input" defaultValue="19:00" step={600} />}
        </Field>
        <Field name="endTime" label="종료" hint="시작보다 이르면 다음 날" required>
          {(p) => <input {...p} type="time" className="input" defaultValue="22:00" step={600} />}
        </Field>
      </div>

      <FieldGroup name="allowedTypes" legend="허용할 콘텐츠 유형" >
        <div className="grid grid-cols-2 gap-2">
          {CONTENT_TYPES.map((c) => {
            const disabled = c.key === 'FOOD' && !foodEnabled;
            return (
              <label key={c.key} className={`flex items-center gap-2.5 rounded-xl border border-tint/12 bg-tint/4 px-3 py-2.5 text-sm ${disabled ? 'opacity-55' : 'cursor-pointer'}`}>
                <input type="checkbox" name="allowedTypes" value={c.key} disabled={disabled} className="h-4 w-4 accent-accent" />
                <span className="font-semibold text-ink-900">
                  {c.label}
                  {disabled ? <span className="ml-1.5 rounded bg-tint/15 px-1.5 py-0.5 text-[11px] font-bold text-ink-800">준비 중</span> : null}
                </span>
              </label>
            );
          })}
        </div>
        {!foodEnabled ? <p className="hint">음식은 식품위생법 검토 중이라 받지 않아요.</p> : null}
      </FieldGroup>

      <div className="grid grid-cols-2 gap-3">
        <Field name="areaSqm" label="면적(㎡)" required>
          {(p) => <input {...p} type="number" inputMode="decimal" min={1} max={2000} step={0.5} className="input" defaultValue={15} />}
        </Field>
        <fieldset>
          <legend className="label">설비</legend>
          <div className="flex min-h-11 items-center gap-4">
            <label className="flex items-center gap-2 text-sm text-ink-900">
              <input type="checkbox" name="hasPower" className="h-4 w-4 accent-accent" /> 전기
            </label>
            <label className="flex items-center gap-2 text-sm text-ink-900">
              <input type="checkbox" name="hasWater" className="h-4 w-4 accent-accent" /> 수도
            </label>
          </div>
        </fieldset>
      </div>

      <FieldGroup name="feeType" legend="비용">
        <div className="grid grid-cols-3 gap-2">
          {(
            [
              ['FREE', '무료'],
              ['SUBSIDY', '지원금 지급'],
              ['FEE', '이용료 받음'],
            ] as const
          ).map(([k, label]) => (
            <label key={k} className={`flex cursor-pointer items-center justify-center gap-2 rounded-xl border px-2 py-2.5 text-sm font-semibold ${feeType === k ? 'border-ink-900 bg-lamp-200 text-ink-900' : 'border-tint/12 bg-tint/4 text-ink-800'}`}>
              <input type="radio" name="feeType" value={k} checked={feeType === k} onChange={() => setFeeType(k)} className="h-4 w-4 accent-accent" />
              {label}
            </label>
          ))}
        </div>
      </FieldGroup>
      {feeType !== 'FREE' ? (
        <Field name="amount" label={feeType === 'SUBSIDY' ? '운영자에게 주는 지원금(원)' : '운영자가 내는 이용료(원)'} required>
          {(p) => <input {...p} type="number" inputMode="numeric" min={1000} max={10000000} step={1000} className="input" defaultValue={50000} />}
        </Field>
      ) : (
        <input type="hidden" name="amount" value="0" />
      )}
      {privateSpace ? (
        <Field name="depositAmount" label="보증금(원)" hint="비워 두면 공간에 설정한 보증금을 써요.">
          {(p) => <input {...p} type="number" inputMode="numeric" min={0} step={1000} className="input" />}
        </Field>
      ) : null}

      <div className="grid grid-cols-2 gap-3">
        <Field name="deadlineDate" label="모집 마감일" required>
          {(p) => <input {...p} type="date" className="input" min={today} defaultValue={defaultDeadline} />}
        </Field>
        <Field name="deadlineTime" label="마감 시각" required>
          {(p) => <input {...p} type="time" className="input" defaultValue="23:59" />}
        </Field>
      </div>
      <Field name="note" label="안내 사항" hint="설치 시간, 우천 시 계획 등">
        {(p) => <textarea {...p} className="input" rows={3} maxLength={500} />}
      </Field>
      <SubmitButton>슬롯 올리기</SubmitButton>
    </ActionForm>
  );
}
