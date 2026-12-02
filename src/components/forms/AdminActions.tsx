'use client';

import { handleAbuseAction, setUserStatusAction, reviewVerificationAction } from '@/app/actions/misc';
import { ActionForm, Field, SubmitButton } from './ActionForm';

export function UserStatusButton({ userId, to, label, name }: { userId: string; to: 'ACTIVE' | 'SUSPENDED'; label: string; name: string }) {
  return (
    <ActionForm action={setUserStatusAction.bind(null, userId, to)} showSuccess={false}>
      <SubmitButton className={`btn btn-sm ${to === 'ACTIVE' ? 'btn-primary' : 'btn-danger'}`}>
        {label}
        <span className="sr-only">: {name}</span>
      </SubmitButton>
    </ActionForm>
  );
}

export function AbuseHandleForm({ reportId, canHide }: { reportId: string; canHide: boolean }) {
  return (
    <div className="grid gap-2">
      <ActionForm action={handleAbuseAction.bind(null, reportId, 'RESOLVED')} className="grid gap-2 rounded-xl border border-tint/12 p-3" aria-label="신고 처리">
        <Field name="note" label="처리 메모">
          {(p) => <input {...p} type="text" className="input" maxLength={300} />}
        </Field>
        {canHide ? (
          <label className="flex items-center gap-2 text-sm text-ink-900">
            <input type="checkbox" name="hideTarget" className="h-4 w-4 accent-accent" /> 해당 자리를 숨김 처리
          </label>
        ) : null}
        <SubmitButton className="btn btn-primary btn-sm">처리 완료</SubmitButton>
      </ActionForm>
      <ActionForm action={handleAbuseAction.bind(null, reportId, 'DISMISSED')} className="grid content-start gap-2 rounded-xl border border-tint/12 p-3" aria-label="신고 기각">
        <Field name="note" label="기각 사유">
          {(p) => <input {...p} type="text" className="input" maxLength={300} />}
        </Field>
        <SubmitButton className="btn btn-secondary btn-sm">기각</SubmitButton>
      </ActionForm>
    </div>
  );
}

/** 확인용 서류의 승인과 반려. 반려에는 사유가 필요하다. */
export function VerificationReview({ id, subject }: { id: string; subject: string }) {
  return (
    <div className="grid gap-2">
      <ActionForm action={reviewVerificationAction.bind(null, id, 'APPROVED')} aria-label={`${subject} 승인`}>
        <SubmitButton className="btn btn-primary btn-sm w-full">확인(승인)</SubmitButton>
      </ActionForm>
      <details>
        <summary className="cursor-pointer py-2 text-sm font-semibold text-danger">반려하기</summary>
        <ActionForm action={reviewVerificationAction.bind(null, id, 'REJECTED')} className="grid gap-2" aria-label={`${subject} 반려`}>
          <Field name="reviewNote" label="반려 사유" required>
            {(p) => <input {...p} type="text" className="input" maxLength={200} />}
          </Field>
          <SubmitButton className="btn btn-danger btn-sm">반려</SubmitButton>
        </ActionForm>
      </details>
    </div>
  );
}
