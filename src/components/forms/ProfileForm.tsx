'use client';

import { saveProfileAction } from '@/app/actions/operator';
import { DISTRICTS } from '@/lib/districts';
import { CONTENT_TYPES, type ContentTypeKey } from '@/lib/domain/content-types';
import { ActionForm, Field, FieldGroup, SubmitButton } from './ActionForm';

interface Props {
  foodEnabled: boolean;
  gotoSlots: boolean;
  defaults: { displayName: string; bio: string; contentTypes: ContentTypeKey[]; region: string | null; portfolioUrl: string | null } | null;
}

export function ProfileForm({ foodEnabled, gotoSlots, defaults }: Props) {
  return (
    <ActionForm action={saveProfileAction} className="grid gap-4" aria-label="운영자 프로필">
      {gotoSlots ? <input type="hidden" name="goto" value="slots" /> : null}
      <input type="hidden" name="__has_contentTypes" value="1" />
      <Field name="displayName" label="활동명" hint="시민 화면에 보여요." required>
        {(p) => <input {...p} type="text" className="input" maxLength={30} defaultValue={defaults?.displayName ?? ''} />}
      </Field>
      <Field name="bio" label="소개" hint="10자 이상" required>
        {(p) => <textarea {...p} className="input" rows={4} maxLength={500} defaultValue={defaults?.bio ?? ''} />}
      </Field>
      <FieldGroup name="contentTypes" legend="할 수 있는 콘텐츠 유형">
        <div className="grid grid-cols-2 gap-2">
          {CONTENT_TYPES.map((c) => {
            const disabled = c.key === 'FOOD' && !foodEnabled;
            return (
              <label key={c.key} className={`flex items-start gap-2.5 rounded-xl border border-tint/12 bg-tint/4 p-3 text-sm ${disabled ? 'opacity-55' : 'cursor-pointer'}`}>
                <input type="checkbox" name="contentTypes" value={c.key} disabled={disabled} defaultChecked={defaults?.contentTypes.includes(c.key)} className="mt-0.5 h-4 w-4 accent-accent" />
                <span>
                  <span className="block font-semibold text-ink-900">
                    {c.label}
                    {disabled ? <span className="ml-1.5 rounded bg-tint/15 px-1.5 py-0.5 text-[11px] font-bold text-ink-800">준비 중</span> : null}
                  </span>
                  <span className="block text-xs text-ink-600">{c.desc}</span>
                </span>
              </label>
            );
          })}
        </div>
      </FieldGroup>
      <Field name="region" label="주 활동 지역">
        {(p) => (
          <select {...p} className="input" defaultValue={defaults?.region ?? ''}>
            <option value="">정하지 않음</option>
            {DISTRICTS.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        )}
      </Field>
      <Field name="portfolioUrl" label="포트폴리오 링크" hint="선택">
        {(p) => <input {...p} type="url" inputMode="url" className="input" placeholder="https://" defaultValue={defaults?.portfolioUrl ?? ''} />}
      </Field>
      <SubmitButton sticky>프로필 저장</SubmitButton>
    </ActionForm>
  );
}
