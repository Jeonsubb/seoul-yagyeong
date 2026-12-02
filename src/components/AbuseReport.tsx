'use client';

import { abuseAction } from '@/app/actions/misc';
import { abuseReasonText } from '@/lib/i18n/labels';
import { useT } from '@/lib/i18n/LocaleProvider';
import { ABUSE_REASONS } from '@/lib/validation';
import { ActionForm, Field, SubmitButton } from './forms/ActionForm';
import { IconFlag } from './ui/icons';

/**
 * 신고 접수. 로그인 없이도 보낼 수 있다.
 * 라벨만 화면 언어를 따른다. 사유의 value는 한국어 그대로 보내고(저장·검증에 쓰는 값), 서버가 돌려주는 메시지도 한국어다.
 */
export function AbuseReport({ targetType, targetId }: { targetType: 'SLOT' | 'PLACE' | 'USER' | 'REVIEW'; targetId: string }) {
  const t = useT();
  return (
    <details className="no-print rounded-xl border border-tint/10 bg-tint/5 px-3.5 py-2.5 text-sm">
      <summary className="flex min-h-11 cursor-pointer items-center gap-1.5 text-ink-600 hover:text-ink-900">
        <IconFlag width={16} height={16} /> {t('report.summary')}
      </summary>
      <ActionForm action={abuseAction} className="mt-3 grid gap-3" aria-label={t('report.formAria')}>
        <input type="hidden" name="targetType" value={targetType} />
        <input type="hidden" name="targetId" value={targetId} />
        <Field name="reason" label={t('report.reason')} required requiredText={t('common.required')}>
          {(p) => (
            <select {...p} className="input" defaultValue="">
              <option value="" disabled>
                {t('report.choose')}
              </option>
              {ABUSE_REASONS.map((r) => (
                <option key={r} value={r}>
                  {abuseReasonText(r, t)}
                </option>
              ))}
            </select>
          )}
        </Field>
        <Field name="detail" label={t('report.detail')} hint={t('report.detailHint')}>
          {(p) => <textarea {...p} className="input" rows={3} maxLength={500} />}
        </Field>
        <SubmitButton className="btn btn-secondary btn-sm" pendingText={t('common.processing')}>
          {t('report.submit')}
        </SubmitButton>
      </ActionForm>
    </details>
  );
}
