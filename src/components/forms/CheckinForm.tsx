'use client';

import { useEffect, useState } from 'react';
import { recordStamp } from '@/components/stamps/store';
import { NEXT_ACTION_LABEL, VISIT_REASON_LABEL, type NextActionKey, type VisitReasonKey } from '@/lib/domain/outcome';
import { useT } from '@/lib/i18n/LocaleProvider';
import type { Stamp } from '@/lib/domain/trail';
import type { ActionState } from '@/lib/validation';
import { ActionForm, FieldGroup, SubmitButton, useFormState } from './ActionForm';

type Action = (prev: ActionState, fd: FormData) => Promise<ActionState>;

interface Stored {
  token: string;
  done?: boolean;
}

const keyOf = (code: string) => `bamjari:checkin:${code}`;

function readStored(code: string): Stored | null {
  try {
    const raw = window.localStorage.getItem(keyOf(code));
    const v = raw ? (JSON.parse(raw) as Stored) : null;
    return v && typeof v.token === 'string' ? v : null;
  } catch {
    return null;
  }
}

function writeStored(code: string, v: Stored) {
  try {
    window.localStorage.setItem(keyOf(code), JSON.stringify(v));
  } catch {
    // 저장소를 쓸 수 없으면(사생활 보호 모드 등) 그때그때 새 값을 쓴다.
  }
}

/** 제출이 성공하면 이 기기에 "확인 완료"를 남기고 밤 도장판에 도장을 찍는다. 도장은 서버로 보내지 않는다. */
function MarkDone({ code, token, stamp }: { code: string; token: string; stamp: Omit<Stamp, 'at'> }) {
  const { state } = useFormState();
  useEffect(() => {
    if (!state.ok) return;
    writeStored(code, { token, done: true });
    recordStamp({ ...stamp, at: new Date().toISOString() });
  }, [state, code, token, stamp]);
  return null;
}

// 선택지의 값과 순서는 도메인 규칙(outcome.ts)에서 가져오고, 보이는 글자만 화면 언어의 문구로 쓴다.
const VISIT_REASONS = Object.keys(VISIT_REASON_LABEL) as VisitReasonKey[];
const NEXT_ACTIONS = Object.keys(NEXT_ACTION_LABEL) as NextActionKey[];

function Choices({ name, legend, options }: { name: string; legend: string; options: { value: string; label: string }[] }) {
  return (
    <FieldGroup name={name} legend={legend}>
      <div className="flex flex-wrap gap-2">
        {options.map(({ value, label }) => (
          <label
            key={value}
            className="inline-flex min-h-11 cursor-pointer items-center rounded-full border border-tint/18 bg-surface px-4 text-[15px] font-semibold text-ink-800 has-[:checked]:border-night-900 has-[:checked]:bg-night-900 has-[:checked]:text-surface has-[:focus-visible]:outline has-[:focus-visible]:outline-[3px] has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-accent"
          >
            <input type="radio" name={name} value={value} className="sr-only" />
            {label}
          </label>
        ))}
      </div>
    </FieldGroup>
  );
}

/**
 * 방문 확인 폼. 기기 값은 이 슬롯(코드)에만 쓰는 임의 값이고 브라우저에만 보관한다.
 * 화면을 여는 것만으로는 아무것도 보내지 않는다.
 */
export function CheckinForm({ code, action, eventHref, stamp }: { code: string; action: Action; eventHref: string; stamp: Omit<Stamp, 'at'> }) {
  const t = useT();
  const [stored, setStored] = useState<Stored | null>(null);

  useEffect(() => {
    const cur = readStored(code);
    if (cur) {
      setStored(cur);
      return;
    }
    const fresh = { token: crypto.randomUUID() };
    writeStored(code, fresh);
    setStored(fresh);
  }, [code]);

  if (stored?.done) {
    return (
      <div className="card text-center">
        <p className="text-lg font-bold text-ink-900">{t('checkin.done.title')}</p>
        <p className="mt-1 text-sm text-ink-600">{t('checkin.done.body')}</p>
        <a href={`/stamps?from=${stamp.slotId}`} className="btn btn-primary mt-4 w-full">
          {t('checkin.viewStamps')}
        </a>
        <a href={eventHref} className="btn btn-secondary mt-2 w-full">
          {t('common.viewEvent')}
        </a>
      </div>
    );
  }

  return (
    <ActionForm action={action} className="grid gap-5" aria-label={t('checkin.title')}>
      <input type="hidden" name="token" value={stored?.token ?? ''} />
      {stored ? <MarkDone code={code} token={stored.token} stamp={stamp} /> : null}
      <Choices name="reason" legend={t('checkin.q.reason')} options={VISIT_REASONS.map((k) => ({ value: k, label: t(`visitReason.${k}`) }))} />
      <Choices name="nextAction" legend={t('checkin.q.next')} options={NEXT_ACTIONS.map((k) => ({ value: k, label: t(`nextAction.${k}`) }))} />
      <div>
        <SubmitButton sticky pendingText={t('common.processing')}>{t('checkin.submit')}</SubmitButton>
        <p className="mt-2 text-center text-[13px] text-ink-600">{t('checkin.note')}</p>
      </div>
    </ActionForm>
  );
}
