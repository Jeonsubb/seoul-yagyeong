'use client';

import { useState } from 'react';
import { CONTENT_TYPES } from '@/lib/domain/content-types';
import { DEFAULT_PLACE_SHARE_PCT, MAX_PLACE_SHARE_PCT, PLATFORM_FEE_PCT } from '@/lib/domain/fees';
import type { ActionState } from '@/lib/validation';
import { ActionForm, Field, FieldGroup, SubmitButton } from './ActionForm';
import { DayPicker, timeOptions } from './DayPicker';

interface Props {
  action: (prev: ActionState, fd: FormData) => Promise<ActionState>;
  foodEnabled: boolean;
  /** 음식 유형을 고를 수 없을 때 붙이는 말: 준비 중(기능이 꺼짐) 또는 조리 설비 필요 */
  foodBlockedLabel?: string;
  privateSpace: boolean;
  /** 날짜 입력 기본값·최솟값 (KST YYYY-MM-DD) */
  today: string;
  defaultDate: string;
  defaultDeadline: string;
}

export function SlotForm({ action, foodEnabled, foodBlockedLabel = '준비 중', privateSpace, today, defaultDate, defaultDeadline }: Props) {
  const [feeType, setFeeType] = useState<'FREE' | 'FEE' | 'SUBSIDY' | 'REVENUE_SHARE'>('FREE');
  const [sharePct, setSharePct] = useState(String(DEFAULT_PLACE_SHARE_PCT));
  const shareNum = Number(sharePct);
  const shareOk = sharePct !== '' && Number.isInteger(shareNum) && shareNum >= 0 && shareNum <= MAX_PLACE_SHARE_PCT;
  return (
    <ActionForm action={action} className="grid gap-5" aria-label="슬롯 등록">
      <input type="hidden" name="__has_allowedTypes" value="1" />
      <Field name="title" label="자리 이름" hint="예: 금요일 중앙 광장 자리" required>
        {(p) => <input {...p} type="text" className="input" maxLength={40} />}
      </Field>
      {/* 날짜와 시각: 브라우저의 달력·시계 창을 띄우지 않고, 날짜 칩과 30분 단위 목록에서 고른다 */}
      <DayPicker name="date" legend="날짜" from={today} count={28} defaultValue={defaultDate} required />
      <div className="grid grid-cols-2 gap-3">
        <Field name="startTime" label="시작" required>
          {(p) => (
            <select {...p} className="input" defaultValue="19:00">
              {timeOptions().map((v) => (
                <option key={v} value={v}>
                  {v}
                </option>
              ))}
            </select>
          )}
        </Field>
        <Field name="endTime" label="종료" hint="시작보다 이르면 다음 날" required>
          {(p) => (
            <select {...p} className="input" defaultValue="22:00">
              {timeOptions().map((v) => (
                <option key={v} value={v}>
                  {v}
                </option>
              ))}
            </select>
          )}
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
                  {disabled ? <span className="ml-1.5 rounded bg-tint/15 px-1.5 py-0.5 text-[11px] font-bold text-ink-800">{foodBlockedLabel}</span> : null}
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
        <div className="grid grid-cols-2 gap-2">
          {(
            [
              ['FREE', '무료'],
              ['REVENUE_SHARE', '수익 배분'],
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
      {feeType === 'REVENUE_SHARE' ? (
        <>
          <input type="hidden" name="amount" value="0" />
          <Field name="sharePct" label="거점이 받는 비율(%)" hint={`0~${MAX_PLACE_SHARE_PCT}%`} required>
            {(p) => <input {...p} type="number" inputMode="numeric" min={0} max={MAX_PLACE_SHARE_PCT} step={1} className="input" value={sharePct} onChange={(e) => setSharePct(e.target.value)} />}
          </Field>
          <p className="well -mt-1 px-3.5 py-3 text-[13px] leading-relaxed text-ink-800" role="status">
            {shareOk ? (
              <>
                셀러는 매출의 <strong>{shareNum + PLATFORM_FEE_PCT}%</strong>를 내요. 10만 원이면 거점 {(1000 * shareNum).toLocaleString('ko-KR')} · 플랫폼 {(1000 * PLATFORM_FEE_PCT).toLocaleString('ko-KR')} · 셀러 {(1000 * (100 - shareNum - PLATFORM_FEE_PCT)).toLocaleString('ko-KR')}원
              </>
            ) : (
              <>비율을 0~{MAX_PLACE_SHARE_PCT} 사이의 정수로 적어 주세요.</>
            )}
          </p>
        </>
      ) : feeType !== 'FREE' ? (
        <Field name="amount" label={feeType === 'SUBSIDY' ? '셀러에게 주는 지원금(원)' : '셀러가 내는 이용료(원)'} required>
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

      <DayPicker name="deadlineDate" legend="모집 마감일" from={today} count={28} defaultValue={defaultDeadline} required />
      <Field name="deadlineTime" label="마감 시각" required>
        {(p) => (
          <select {...p} className="input" defaultValue="23:59">
            {timeOptions('23:59').map((v) => (
              <option key={v} value={v}>
                {v}
              </option>
            ))}
          </select>
        )}
      </Field>
      {/* 비·눈이 올 때의 계획: 셀러와 시민이 미리 알 수 있게 등록할 때 정한다 */}
      <FieldGroup name="rainPlan" legend="비·눈이 올 때" required>
        <div className="grid grid-cols-3 gap-2">
          {(
            [
              ['PROCEED', '그대로 열어요'],
              ['POSTPONE', '다른 날로 미뤄요'],
              ['CANCEL', '취소해요'],
            ] as const
          ).map(([k, label]) => (
            <label key={k} className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-tint/12 bg-tint/4 px-2 py-2.5 text-sm font-semibold text-ink-800 has-[:checked]:border-ink-900 has-[:checked]:bg-lamp-200 has-[:checked]:text-ink-900">
              <input type="radio" name="rainPlan" value={k} required className="h-4 w-4 accent-accent" />
              {label}
            </label>
          ))}
        </div>
      </FieldGroup>
      <Field name="note" label="안내 사항" hint="설치 시간 등">
        {(p) => <textarea {...p} className="input" rows={3} maxLength={500} />}
      </Field>
      <SubmitButton sticky>슬롯 올리기</SubmitButton>
    </ActionForm>
  );
}
