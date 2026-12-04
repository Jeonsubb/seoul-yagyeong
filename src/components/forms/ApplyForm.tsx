'use client';

import { useState } from 'react';
import { CONTENT_TYPE_LABEL, type ContentTypeKey } from '@/lib/domain/content-types';
import type { ActionState } from '@/lib/validation';
import { ActionForm, Field, SubmitButton, useFormState } from './ActionForm';
import { AGE_BANDS } from '@/lib/domain/fees';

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

/** 유형별로 실제 운영에 필요한 준비 사항 */
const READINESS: Record<ContentTypeKey, string[]> = {
  GOODS: ['계속 판매하려면 사업자등록이 필요해요', '카드·간편결제 수단'],
  FOOD: ['영업신고증 또는 공유주방 사용계약', '건강진단결과서(보건증)'],
  CLASS: ['재료와 정원', '화기·칼 등 도구의 안전 수칙'],
  EXPERIENCE: ['대기 줄 안내 방법', '전기가 필요하면 자리의 설비 확인'],
  TOUR: ['정원과 안전 책임자', '코스와 해산 장소'],
  PERFORMANCE: ['거점의 소음 규칙에 맞는 음량', '앰프·전기 사용 여부'],
  EXHIBITION: ['설치물 고정 방법', '설치와 철수 시간'],
};

export function ApplyForm({ action, allowedTypes, rules, extraTerms, defaults }: Props) {
  const [ctype, setCtype] = useState<ContentTypeKey | ''>(allowedTypes.length === 1 ? allowedTypes[0] : '');
  return (
    <ActionForm action={action} className="grid gap-4" aria-label="지원서">
      <Field name="contentType" label="콘텐츠 유형" required>
        {(p) => (
          <select {...p} className="input" value={ctype} onChange={(e) => setCtype(e.target.value as ContentTypeKey | '')}>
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
      {ctype ? (
        // 유형마다 실제로 갖춰야 하는 것. 플랫폼이 서류를 확인하지는 않고, 준비할 것을 미리 알려 준다.
        <div className="well px-3.5 py-3">
          <p className="text-[13px] font-bold text-ink-900">준비할 것</p>
          <ul className="mt-1 list-disc space-y-0.5 pl-5 text-[13px] text-ink-700">
            {READINESS[ctype].map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </div>
      ) : null}
      <Field name="title" label="콘텐츠 이름" hint="시민 화면에 보여요." required>
        {(p) => <input {...p} type="text" className="input" maxLength={40} placeholder="예: 어쿠스틱 듀오 라이브" />}
      </Field>
      <Field name="intro" label="소개" hint="시민에게 보여요. 10자 이상" required>
        {(p) => <textarea {...p} className="input" rows={3} maxLength={500} />}
      </Field>
      <Field name="plan" label="운영 계획" hint="회차·설비·설치 방법. 호스트만 봐요." required>
        {(p) => <textarea {...p} className="input" rows={4} maxLength={1000} />}
      </Field>
      <fieldset>
        <legend className="label">추천 연령대</legend>
        <div className="flex flex-wrap gap-x-4 gap-y-1">
          {AGE_BANDS.map((a) => (
            <label key={a.key} className="inline-flex min-h-11 cursor-pointer items-center gap-2 text-[15px] text-ink-800">
              <input type="checkbox" name="targetAges" value={a.key} className="h-4 w-4 accent-accent" />
              {a.label}
            </label>
          ))}
        </div>
        <p className="hint">고르지 않으면 전 연령</p>
      </fieldset>
      <Field name="portfolioUrl" label="포트폴리오 링크" hint="선택">
        {(p) => <input {...p} type="url" inputMode="url" className="input" defaultValue={defaults.portfolioUrl ?? ''} placeholder="https://" />}
      </Field>
      <AgreeBox rules={rules} extraTerms={extraTerms} />
      <SubmitButton sticky>지원서 보내기</SubmitButton>
    </ActionForm>
  );
}
