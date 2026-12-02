'use client';

import { useState } from 'react';
import { loginAction, signupAction } from '@/app/actions/auth';
import { ActionForm, Field, FieldGroup, SubmitButton } from './ActionForm';

export function LoginForm({ next }: { next?: string }) {
  return (
    <ActionForm action={loginAction} className="grid gap-4" aria-label="로그인">
      {next ? <input type="hidden" name="next" value={next} /> : null}
      <Field name="email" label="이메일" required>
        {(p) => <input {...p} type="email" autoComplete="email" inputMode="email" className="input" />}
      </Field>
      <Field name="password" label="비밀번호" required>
        {(p) => <input {...p} type="password" autoComplete="current-password" className="input" />}
      </Field>
      <SubmitButton pendingText="로그인 중…">로그인</SubmitButton>
    </ActionForm>
  );
}

/** 시연용 예시 계정으로 한 번에 들어가기. 예시 계정이 시드돼 있을 때만 화면에 나온다(비밀번호는 공개된 시연용 값). */
export function DemoLogin({ accounts, password }: { accounts: { label: string; email: string }[]; password: string }) {
  return (
    <ul className="grid gap-2">
      {accounts.map((a) => (
        <li key={a.email}>
          <ActionForm action={loginAction} aria-label={`${a.label} 예시 계정으로 로그인`}>
            <input type="hidden" name="email" value={a.email} />
            <input type="hidden" name="password" value={password} />
            <SubmitButton className="btn btn-secondary w-full justify-between" pendingText="들어가는 중…">
              <span>{a.label}로 체험</span>
              <span aria-hidden className="text-ink-300">›</span>
            </SubmitButton>
          </ActionForm>
        </li>
      ))}
    </ul>
  );
}

const ROLES = [
  { key: 'OPERATOR', label: '운영자', desc: '공연·클래스·전시·판매·체험을 열어요.' },
  { key: 'VENUE_MANAGER', label: '거점 관리자', desc: '상인회·자치구 담당자. 승인 후 이용해요.' },
  { key: 'SPACE_PROVIDER', label: '공간 제공자', desc: '가게의 밤 시간을 내어 줘요.' },
] as const;

export function SignupForm({ privateSpaces }: { privateSpaces: boolean }) {
  const [role, setRole] = useState<(typeof ROLES)[number]['key']>('OPERATOR');
  return (
    <ActionForm action={signupAction} className="grid gap-4" aria-label="가입">
      <FieldGroup name="role" legend="어떤 역할로 쓰시나요?">
        <div className="grid gap-2">
          {ROLES.map((r) => {
            const disabled = r.key === 'SPACE_PROVIDER' && !privateSpaces;
            return (
              <label key={r.key} className={`flex items-start gap-3 rounded-xl border p-3 ${role === r.key ? 'border-ink-900 bg-lamp-200' : 'border-tint/12 bg-tint/4'} ${disabled ? 'opacity-55' : 'cursor-pointer'}`}>
                <input type="radio" name="role" value={r.key} checked={role === r.key} disabled={disabled} onChange={() => setRole(r.key)} className="mt-1 h-4 w-4 accent-accent" />
                <span>
                  <span className="block text-base font-semibold text-ink-900">
                    {r.label}
                    {disabled ? <span className="ml-2 rounded bg-tint/15 px-1.5 py-0.5 text-[11px] font-bold text-ink-800">준비 중</span> : null}
                  </span>
                  <span className="block text-[13px] leading-relaxed text-ink-600">{r.desc}</span>
                </span>
              </label>
            );
          })}
        </div>
      </FieldGroup>
      <Field name="name" label="이름" required>
        {(p) => <input {...p} type="text" autoComplete="name" className="input" maxLength={30} />}
      </Field>
      {role !== 'OPERATOR' ? (
        <Field name="organization" label={role === 'VENUE_MANAGER' ? '상인회·기관 이름' : '가게 이름'} required={role === 'VENUE_MANAGER'} hint="승인 심사에 쓰여요.">
          {(p) => <input {...p} type="text" autoComplete="organization" className="input" maxLength={60} />}
        </Field>
      ) : null}
      <Field name="email" label="이메일" required>
        {(p) => <input {...p} type="email" autoComplete="email" inputMode="email" className="input" />}
      </Field>
      <Field name="password" label="비밀번호" hint="8자 이상, 영문자와 숫자 포함" required>
        {(p) => <input {...p} type="password" autoComplete="new-password" className="input" minLength={8} />}
      </Field>
      <SubmitButton sticky pendingText="가입 중…">가입하기</SubmitButton>
    </ActionForm>
  );
}
