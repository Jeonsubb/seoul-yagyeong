'use client';

import { CONTENT_TYPE_LABEL, type ContentTypeKey } from '@/lib/domain/content-types';
import type { ActionState } from '@/lib/validation';
import { ActionForm, Field, SubmitButton, useFormState } from './ActionForm';

function AgreeBox({ rules, extraTerms }: { rules: string; extraTerms?: string | null }) {
  const { state } = useFormState();
  const error = state.fieldErrors?.agreeRules;
  return (
    <div className="rounded-xl border border-tint/10 bg-tint/5 p-3.5">
      <p className="mb-1.5 text-sm font-semibold text-ink-900">이 자리의 운영 규칙</p>
      <p className="whitespace-pre-line text-sm leading-relaxed text-ink-800">{rules}</p>
      {extraTerms ? (
        <>
          <p className="mb-1.5 mt-3 text-sm font-semibold text-ink-900">보증금·파손 책임 약관</p>
          <p className="whitespace-pre-line text-sm leading-relaxed text-ink-800">{extraTerms}</p>
        </>
      ) : null}
      <label className="mt-3 flex items-start gap-2.5 text-sm font-medium text-ink-900">
        <input type="checkbox" name="agreeRules" className="mt-0.5 h-5 w-5 shrink-0 accent-accent" aria-describedby={error ? 'agree-err' : undefined} aria-invalid={error ? true : undefined} />
        운영 규칙{extraTerms ? '과 약관' : ''}을 읽었고 지키겠습니다. (동의가 기록돼요)
      </label>
      {error ? (
        <p id="agree-err" className="field-error">
          {error}
        </p>
      ) : null}
    </div>
  );
}

interface Props {
  action: (prev: ActionState, fd: FormData) => Promise<ActionState>;
  allowedTypes: ContentTypeKey[];
  rules: string;
  /** 2단계(민간 공간): 보증금·파손 책임 약관 원문. 있으면 함께 보여 주고 동의를 받는다. */
  extraTerms?: string | null;
  defaults: { portfolioUrl: string | null };
}

export function ApplyForm({ action, allowedTypes, rules, extraTerms, defaults }: Props) {
  return (
    <ActionForm action={action} className="grid gap-4" aria-label="지원서">
      <Field name="contentType" label="콘텐츠 유형" required>
        {(p) => (
          <select {...p} className="input" defaultValue={allowedTypes.length === 1 ? allowedTypes[0] : ''}>
            <option value="" disabled>
              골라 주세요
            </option>
            {allowedTypes.map((t) => (
              <option key={t} value={t}>
                {CONTENT_TYPE_LABEL[t]}
              </option>
            ))}
          </select>
        )}
      </Field>
      <Field name="title" label="콘텐츠 이름" hint="시민 화면에 보여요." required>
        {(p) => <input {...p} type="text" className="input" maxLength={40} placeholder="예: 어쿠스틱 듀오 라이브" />}
      </Field>
      <Field name="intro" label="소개" hint="시민에게 보여요. 10자 이상" required>
        {(p) => <textarea {...p} className="input" rows={3} maxLength={500} />}
      </Field>
      <Field name="plan" label="운영 계획" hint="회차·설비·설치 방법. 관리자만 봐요." required>
        {(p) => <textarea {...p} className="input" rows={4} maxLength={1000} />}
      </Field>
      <Field name="portfolioUrl" label="포트폴리오 링크" hint="선택">
        {(p) => <input {...p} type="url" inputMode="url" className="input" defaultValue={defaults.portfolioUrl ?? ''} placeholder="https://" />}
      </Field>
      <AgreeBox rules={rules} extraTerms={extraTerms} />
      <SubmitButton>지원서 보내기</SubmitButton>
    </ActionForm>
  );
}
