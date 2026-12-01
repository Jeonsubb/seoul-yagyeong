'use client';

import { abuseAction } from '@/app/actions/misc';
import { ABUSE_REASONS } from '@/lib/validation';
import { ActionForm, Field, SubmitButton } from './forms/ActionForm';
import { IconFlag } from './ui/icons';

/** 신고 접수. 로그인 없이도 보낼 수 있다. */
export function AbuseReport({ targetType, targetId }: { targetType: 'SLOT' | 'PLACE' | 'USER' | 'REVIEW'; targetId: string }) {
  return (
    <details className="no-print rounded-xl border border-tint/10 bg-tint/5 px-3.5 py-2.5 text-sm">
      <summary className="flex min-h-11 cursor-pointer items-center gap-1.5 text-ink-600 hover:text-ink-900">
        <IconFlag width={16} height={16} /> 문제가 있나요? 신고하기
      </summary>
      <ActionForm action={abuseAction} className="mt-3 grid gap-3" aria-label="신고">
        <input type="hidden" name="targetType" value={targetType} />
        <input type="hidden" name="targetId" value={targetId} />
        <Field name="reason" label="신고 사유" required>
          {(p) => (
            <select {...p} className="input" defaultValue="">
              <option value="" disabled>
                골라 주세요
              </option>
              {ABUSE_REASONS.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          )}
        </Field>
        <Field name="detail" label="상세 내용" hint="500자까지 적을 수 있어요.">
          {(p) => <textarea {...p} className="input" rows={3} maxLength={500} />}
        </Field>
        <SubmitButton className="btn btn-secondary btn-sm">신고 보내기</SubmitButton>
      </ActionForm>
    </details>
  );
}
