'use client';

import type { ActionState } from '@/lib/validation';
import { ActionForm, Field, SubmitButton } from './ActionForm';

/** 매출 신고(수익 배분 슬롯). 정산 전까지는 다시 신고할 수 있다. */
export function SalesForm({ action, defaultAmount }: { action: (prev: ActionState, fd: FormData) => Promise<ActionState>; defaultAmount: number | null }) {
  return (
    <ActionForm action={action} className="grid gap-3" aria-label="매출 신고">
      <Field name="salesAmount" label="이번 운영의 매출(원)" hint="없었으면 0" required>
        {(p) => <input {...p} type="number" inputMode="numeric" min={0} step={1000} className="input" defaultValue={defaultAmount ?? ''} />}
      </Field>
      <SubmitButton className="btn btn-primary">{defaultAmount == null ? '매출 신고' : '매출 다시 신고'}</SubmitButton>
    </ActionForm>
  );
}
