'use client';

import { useState } from 'react';
import type { ActionState } from '@/lib/validation';
import { ActionForm, Field, FieldGroup, SubmitButton } from './ActionForm';

/** 별점(1~5)과 한 줄 리뷰. 별점은 라디오 버튼이라 키보드 방향키로 고를 수 있다. */
export function ReviewForm({ action, targetLabel }: { action: (prev: ActionState, fd: FormData) => Promise<ActionState>; targetLabel: string }) {
  const [rating, setRating] = useState(0);
  return (
    <ActionForm action={action} className="grid gap-3" aria-label={`${targetLabel} 리뷰 작성`}>
      <FieldGroup name="rating" legend={`${targetLabel}은(는) 어땠나요?`}>
        <div className="flex gap-1">
          {[1, 2, 3, 4, 5].map((v) => (
            <label key={v} className="cursor-pointer rounded-lg p-1 has-[:focus-visible]:outline has-[:focus-visible]:outline-[3px] has-[:focus-visible]:outline-accent">
              <input type="radio" name="rating" value={v} checked={rating === v} onChange={() => setRating(v)} className="sr-only" />
              <span className="sr-only">{v}점</span>
              <svg width="34" height="34" viewBox="0 0 20 20" aria-hidden className={v <= rating ? 'text-lamp-500' : 'text-ink-200'}>
                <path fill="currentColor" d="m10 1.8 2.5 5.3 5.7.7-4.2 4 1.1 5.7L10 14.7l-5.1 2.8L6 11.8 1.8 7.8l5.7-.7z" />
              </svg>
            </label>
          ))}
        </div>
      </FieldGroup>
      <Field name="comment" label="리뷰" hint="5~500자. 다음 사람에게 도움이 될 내용을 적어 주세요." required>
        {(p) => <textarea {...p} className="input" rows={3} maxLength={500} />}
      </Field>
      <SubmitButton className="btn btn-primary">리뷰 남기기</SubmitButton>
    </ActionForm>
  );
}
