'use client';

import { decideAction, settleAction, slotEventAction } from '@/app/actions/manage';
import { ActionForm, Field, SubmitButton, useFormState } from './ActionForm';

function AgreeCheck() {
  const { state } = useFormState();
  const error = state.fieldErrors?.agreeRules;
  return (
    <div>
      <label className="flex items-start gap-2.5 text-sm text-ink-900">
        <input type="checkbox" name="agreeRules" className="mt-0.5 h-5 w-5 shrink-0 accent-accent" aria-invalid={error ? true : undefined} />
        운영 규칙을 함께 지키기로 확인했어요. (양쪽 동의가 기록돼요)
      </label>
      {error ? <p className="field-error">{error}</p> : null}
    </div>
  );
}

/** 지원서 수락(확정)·거절 */
export function DecisionForms({ slotId, applicationId, canAccept, applicantName }: { slotId: string; applicationId: string; canAccept: boolean; applicantName: string }) {
  return (
    <div className="grid gap-2">
      {canAccept ? (
        <details className="rounded-xl border border-lamp-500 bg-lamp-200/50 p-3">
          <summary className="cursor-pointer py-3 text-sm font-bold text-accent">이 팀으로 확정하기</summary>
          <ActionForm action={decideAction.bind(null, slotId, applicationId, 'accept')} className="mt-3 grid gap-3" aria-label={`${applicantName} 수락`}>
            <AgreeCheck />
            <Field name="note" label="운영자에게 남길 메모" >
              {(p) => <input {...p} type="text" className="input" maxLength={300} placeholder="예: 18시 30분부터 설치할 수 있어요." />}
            </Field>
            <SubmitButton pendingText="확정하는 중…">수락하고 확정</SubmitButton>
          </ActionForm>
        </details>
      ) : null}
      <details className="rounded-xl border border-tint/12 p-3">
        <summary className="cursor-pointer py-3 text-sm font-semibold text-ink-700">거절하기</summary>
        <ActionForm action={decideAction.bind(null, slotId, applicationId, 'reject')} className="mt-3 grid gap-3" aria-label={`${applicantName} 거절`}>
          <Field name="note" label="거절 사유" hint="운영자에게 전달돼요.">
            {(p) => <input {...p} type="text" className="input" maxLength={300} />}
          </Field>
          <SubmitButton className="btn btn-danger">거절</SubmitButton>
        </ActionForm>
      </details>
    </div>
  );
}

export function SlotEventButton({ slotId, event, label, tone = 'secondary', withReason = false }: { slotId: string; event: 'CLOSE_RECRUITING' | 'REOPEN' | 'COMPLETE' | 'CANCEL'; label: string; tone?: 'primary' | 'secondary' | 'danger'; withReason?: boolean }) {
  const form = (
    <ActionForm action={slotEventAction.bind(null, slotId, event)} className={withReason ? 'mt-3 grid gap-3' : ''}>
      {withReason ? (
        <Field name="reason" label="취소 사유" hint="지원자에게 전달돼요.">
          {(p) => <input {...p} type="text" className="input" maxLength={200} />}
        </Field>
      ) : null}
      <SubmitButton className={`btn btn-${tone} ${withReason ? '' : 'w-full sm:w-auto'}`}>{label}</SubmitButton>
    </ActionForm>
  );
  if (!withReason) return form;
  return (
    <details className="rounded-xl border border-danger/30 p-3">
      <summary className="cursor-pointer py-3 text-sm font-semibold text-danger">{label}</summary>
      {form}
    </details>
  );
}

export function SettleForm({ slotId, free }: { slotId: string; free: boolean }) {
  return (
    <ActionForm action={settleAction.bind(null, slotId)} className="grid gap-3" aria-label="정산 완료 처리">
      <Field name="memo" label="정산 메모" hint={free ? '무료 슬롯이라 금액 정산은 없어요. 완료 기록만 남겨요.' : '입금일·방법 등을 적어 두세요. (선택)'}>
        {(p) => <input {...p} type="text" className="input" maxLength={200} />}
      </Field>
      <SubmitButton className="btn btn-primary">정산완료로 표시</SubmitButton>
    </ActionForm>
  );
}
