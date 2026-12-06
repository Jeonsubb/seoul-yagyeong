'use client';

import { useRouter } from 'next/navigation';
import { createContext, startTransition, useActionState, useContext, useEffect, useId, useRef, type FormEvent, type ReactNode } from 'react';
import { Pamini } from '@/components/pamini/Pamini';
import { useT } from '@/lib/i18n/LocaleProvider';
import { initialState, type ActionState } from '@/lib/validation';

type Action = (prev: ActionState, fd: FormData) => Promise<ActionState>;

const FormCtx = createContext<{ state: ActionState; pending: boolean }>({ state: initialState, pending: false });

export const useFormState = () => useContext(FormCtx);

const CELEBRATE_TEXT: Record<NonNullable<ActionState['celebrate']>, { title: string; body: string }> = {
  applied: { title: '지원 완료!', body: '좋은 소식이 오면 바로 알려 줄게.' },
  confirmed: { title: '확정했어!', body: '오늘 밤 자리가 채워졌어. 양쪽에 알림을 보냈어.' },
  reviewed: { title: '리뷰 고마워!', body: '다음 밤을 준비하는 데 큰 도움이 돼.' },
  saved: { title: '저장했어!', body: '바뀐 내용이 바로 반영됐어.' },
  signedUp: { title: '반가워!', body: '이제 서울야경을 같이 채워 보자.' },
  checkedIn: { title: '다녀갔구나!', body: '알려 줘서 고마워.' },
};

/** 성공 순간: 축하하는 야치와 짧은 애니메이션. 자동으로 사라지지 않고 확인 버튼으로 닫는다. */
export function Celebrate({ kind, goto, onClose }: { kind: NonNullable<ActionState['celebrate']>; goto?: string; onClose?: () => void }) {
  const router = useRouter();
  const btn = useRef<HTMLButtonElement>(null);
  const t = useT();
  // 시민이 보는 방문 확인만 화면 언어를 따른다. 나머지(셀러·호스트 화면)는 한국어 전용이다.
  const citizen = kind === 'checkedIn';
  const text = citizen ? { title: t('celebrate.checkedIn.title'), body: t('celebrate.checkedIn.body') } : CELEBRATE_TEXT[kind];
  useEffect(() => {
    btn.current?.focus();
  }, []);
  const close = () => {
    onClose?.();
    if (goto) router.push(goto);
    router.refresh();
  };
  return (
    <div className="sheet-backdrop fixed inset-0 z-[1500] flex items-end justify-center bg-night-900/35 px-3 pb-[max(env(safe-area-inset-bottom),0.75rem)] sm:items-center" role="dialog" aria-modal="true" aria-labelledby="celebrate-title">
      <div className="celebrate-pop glass-sheet w-full max-w-[496px] rounded-3xl p-6 pt-3 text-center">
        <div aria-hidden className="mx-auto mb-2 h-1 w-9 rounded-full bg-tint/15" />
        <Pamini expression="celebrate" size={124} motion="cheer" label={citizen ? t('pamini.celebrating') : '축하하는 야치'} />
        <p id="celebrate-title" className="mt-1 text-2xl font-extrabold text-ink-900">
          {text.title}
        </p>
        <p className="mt-1 text-base text-ink-700">{text.body}</p>
        <button ref={btn} type="button" className="btn btn-primary mt-5 w-full" onClick={close}>
          {citizen ? t('common.ok') : '확인'}
        </button>
      </div>
    </div>
  );
}

interface Props {
  action: Action;
  children: ReactNode;
  className?: string;
  /** 성공 메시지를 폼 아래에 보여 줄지 */
  showSuccess?: boolean;
  'aria-label'?: string;
}

/**
 * 서버 액션 폼. onSubmit에서 직접 액션을 호출해, 검증 오류가 나도 입력값이 지워지지 않게 한다.
 * 오류 메시지는 role="alert"로 읽히고, 각 필드 오류는 <Field>가 aria-describedby로 연결한다.
 */
export function ActionForm({ action, children, className = '', showSuccess = true, ...rest }: Props) {
  const [state, dispatch, pending] = useActionState(action, initialState);
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);

  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (pending) return;
    const fd = new FormData(e.currentTarget);
    startTransition(() => dispatch(fd));
  };

  useEffect(() => {
    if (state.ok && !state.celebrate) {
      if (state.goto) router.push(state.goto);
      else router.refresh();
    }
    if (!state.ok && state.fieldErrors) {
      const first = Object.keys(state.fieldErrors)[0];
      const el = formRef.current?.querySelector<HTMLElement>(`[name="${first}"]`);
      el?.focus();
    }
  }, [state, router]);

  return (
    <FormCtx.Provider value={{ state, pending }}>
      <form ref={formRef} onSubmit={onSubmit} noValidate className={className} aria-label={rest['aria-label']}>
        {children}
        {state.message && (!state.ok || showSuccess) ? (
          <p role={state.ok ? 'status' : 'alert'} className={`mt-3 rounded-lg px-3.5 py-2.5 text-sm font-medium ${state.ok ? 'bg-mint-400/25 text-mint-600' : 'bg-danger/8 text-danger'}`}>
            {state.message}
          </p>
        ) : null}
      </form>
      {state.ok && state.celebrate ? <Celebrate kind={state.celebrate} goto={state.goto} /> : null}
    </FormCtx.Provider>
  );
}

export function SubmitButton({
  children,
  className = 'btn btn-primary w-full',
  pendingText = '처리 중…',
  sticky = false,
}: {
  children: ReactNode;
  className?: string;
  pendingText?: string;
  /** 화면 아래에 붙인다(작업 화면의 주요 버튼) */
  sticky?: boolean;
}) {
  const { pending } = useFormState();
  const button = (
    <button type="submit" className={className} disabled={pending} aria-busy={pending}>
      {pending ? pendingText : children}
    </button>
  );
  return sticky ? <div className="cta-sticky">{button}</div> : button;
}

interface FieldProps {
  name: string;
  label: string;
  hint?: string;
  required?: boolean;
  /** 필수 표시(*) 옆에 화면 낭독기로만 읽히는 말. 시민 화면에서 화면 언어로 바꿀 때만 넘긴다. */
  requiredText?: string;
  children: (props: { id: string; name: string; 'aria-describedby'?: string; 'aria-invalid'?: boolean; required?: boolean }) => ReactNode;
  className?: string;
}

/** 라벨·도움말·오류를 입력 요소와 연결한다. */
export function Field({ name, label, hint, required, requiredText = ' (필수)', children, className = '' }: FieldProps) {
  const id = useId();
  const { state } = useFormState();
  const error = state.fieldErrors?.[name];
  const describedBy = [hint ? `${id}-hint` : null, error ? `${id}-err` : null].filter(Boolean).join(' ') || undefined;
  return (
    <div className={className}>
      <label htmlFor={id} className="label">
        {label}
        {required ? <span className="ml-0.5 text-danger" aria-hidden>*</span> : null}
        {required ? <span className="sr-only">{requiredText}</span> : null}
      </label>
      {children({ id, name, 'aria-describedby': describedBy, 'aria-invalid': error ? true : undefined, required })}
      {hint ? <p id={`${id}-hint`} className="hint">{hint}</p> : null}
      {error ? <p id={`${id}-err`} className="field-error">{error}</p> : null}
    </div>
  );
}

/** 체크박스 묶음 등 여러 입력을 하나의 질문으로 묶는다. */
export function FieldGroup({ name, legend, hint, required, children, className = '' }: { name: string; legend: string; hint?: string; required?: boolean; children: ReactNode; className?: string }) {
  const { state } = useFormState();
  const error = state.fieldErrors?.[name];
  return (
    <fieldset className={className}>
      <legend className="label">
        {legend}
        {required ? <span className="ml-0.5 text-danger" aria-hidden>*</span> : null}
        {required ? <span className="sr-only"> (필수)</span> : null}
      </legend>
      {children}
      {hint ? <p className="hint">{hint}</p> : null}
      {error ? <p className="field-error" role="alert">{error}</p> : null}
    </fieldset>
  );
}
