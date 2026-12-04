'use client';

import { MERCHANT_REACTION_LABEL, type MerchantReactionKey } from '@/lib/domain/outcome';
import type { ActionState } from '@/lib/validation';
import { ActionForm, Field, FieldGroup, SubmitButton } from './ActionForm';

type Action = (prev: ActionState, fd: FormData) => Promise<ActionState>;

interface Defaults {
  headcount: number | null;
  merchantReaction: MerchantReactionKey | null;
  complaintCount: number | null;
}

const REACTIONS: [string, string][] = [...Object.entries(MERCHANT_REACTION_LABEL), ['', '모름']];

/** 현장 기록: 호스트가 운영이 끝난 뒤 적는다. 세 값 모두 비울 수 있다. */
export function OutcomeForm({ action, defaults }: { action: Action; defaults: Defaults | null }) {
  return (
    <ActionForm action={action} className="grid gap-4" aria-label="현장 기록">
      <Field name="headcount" label="현장 인원" hint="가장 붐빌 때 대략">
        {(p) => <input {...p} type="number" inputMode="numeric" min={0} max={100000} defaultValue={defaults?.headcount ?? ''} className="input" />}
      </Field>
      <FieldGroup name="merchantReaction" legend="주변 상인 반응">
        <div className="flex flex-wrap gap-x-4 gap-y-2">
          {REACTIONS.map(([value, label]) => (
            <label key={value || 'none'} className="inline-flex min-h-11 cursor-pointer items-center gap-2 text-[15px] text-ink-800">
              <input type="radio" name="merchantReaction" value={value} defaultChecked={(defaults?.merchantReaction ?? '') === value} className="h-4 w-4 accent-accent" />
              {label}
            </label>
          ))}
        </div>
      </FieldGroup>
      <Field name="complaintCount" label="민원 건수" hint="모르면 비워 두세요">
        {(p) => <input {...p} type="number" inputMode="numeric" min={0} max={999} defaultValue={defaults?.complaintCount ?? ''} className="input" />}
      </Field>
      <SubmitButton className="btn btn-primary">현장 기록 저장</SubmitButton>
    </ActionForm>
  );
}
