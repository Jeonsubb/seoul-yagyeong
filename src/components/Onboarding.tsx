'use client';

import { useEffect, useState } from 'react';
import { useT } from '@/lib/i18n/LocaleProvider';
import { Pamini } from './pamini/Pamini';
import { AgePicker } from './prefs/AgePicker';
import { LanguagePicker } from './prefs/LanguagePicker';

export type OnboardingRole = 'citizen' | 'operator' | 'manager';

// 시민 안내는 화면 언어를 따른다(문구는 src/lib/i18n의 onboarding.*). 운영자·거점 관리자 안내는 한국어 전용이다.
const STEPS: Record<Exclude<OnboardingRole, 'citizen'>, { title: string; steps: string[] }> = {
  operator: {
    title: '운영자구나, 반가워!',
    steps: ['프로필을 먼저 만들어 줘.', '유형·날짜·지역으로 자리를 찾아서 지원해.', '확정되면 바로 알려 줄게. 끝나면 리뷰도 남겨 줘.'],
  },
  manager: {
    title: '거점 관리자구나, 반가워!',
    steps: ['거점을 등록하고 운영 규칙을 적어 줘.', '날짜와 시간대를 골라 슬롯을 올려.', '지원자를 비교해서 한 팀을 확정하면 끝이야.'],
  },
};

/**
 * 첫 방문 안내: 역할별 사용법을 야치가 말풍선으로 3단계 이내로 소개한다.
 * 한 번 닫으면 같은 기기에서는 다시 띄우지 않는다(localStorage).
 */
export function Onboarding({ role }: { role: OnboardingRole }) {
  const key = `bamjari:onboarded:${role}`;
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(0);
  const t = useT();
  const citizen = role === 'citizen';
  const data = citizen
    ? { title: t('onboarding.citizen.title'), steps: [t('onboarding.citizen.step1'), t('onboarding.citizen.step2'), t('onboarding.citizen.step3')] }
    : STEPS[role];
  // 버튼과 대체 텍스트도 시민 안내에서만 화면 언어로 바꾼다.
  const ui = citizen
    ? {
        aria: t('onboarding.aria'),
        pamini: t('pamini.guiding'),
        stepSr: t('onboarding.stepSr', { total: data.steps.length, n: step + 1 }),
        skip: t('onboarding.skip'),
        prev: t('onboarding.prev'),
        next: t('onboarding.next'),
        start: t('onboarding.start'),
      }
    : {
        aria: '처음 오셨나요? 사용법 안내',
        pamini: '안내하는 야치',
        stepSr: `${data.steps.length}단계 중 ${step + 1}단계. `,
        skip: '건너뛰기',
        prev: '이전',
        next: '다음',
        start: '시작하기',
      };

  useEffect(() => {
    try {
      if (!localStorage.getItem(key)) setOpen(true);
    } catch {
      /* 저장소를 쓸 수 없으면 안내를 생략한다 */
    }
  }, [key]);

  if (!open) return null;
  const last = step === data.steps.length - 1;
  const close = () => {
    try {
      localStorage.setItem(key, '1');
    } catch {}
    setOpen(false);
  };

  return (
    <section aria-label={ui.aria} className="card mb-6 !border-lamp-500">
      <div className="flex items-end gap-2">
        <Pamini expression={last ? 'excited' : 'guide'} size={84} motion={last ? 'bounce' : 'none'} label={ui.pamini} />
        <div className="bubble relative mb-3 flex-1 rounded-xl rounded-bl-sm px-4 py-3">
          <p className="text-sm font-bold text-ink-900">{data.title}</p>
          <p className="mt-1 text-base leading-relaxed text-ink-900" aria-live="polite">
            <span className="mr-1.5 inline-grid h-5 w-5 place-items-center rounded-full bg-lamp-400 text-xs font-bold text-ink-900" aria-hidden>
              {step + 1}
            </span>
            <span className="sr-only">{ui.stepSr}</span>
            {data.steps[step]}
          </p>
        </div>
      </div>
      {citizen ? (
        // 시민 안내: 언어와 연령대를 먼저 고를 수 있다. 둘 다 건너뛰어도 된다.
        <div className="mb-3 mt-1 grid gap-3 rounded-lg bg-tint/5 p-3">
          <LanguagePicker compact />
          <AgePicker compact />
        </div>
      ) : null}
      <div className="mt-1 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <button type="button" className="btn btn-ghost btn-sm" onClick={close}>
            {ui.skip}
          </button>
          <span aria-hidden className="flex gap-1">
            {data.steps.map((_, i) => (
              <span key={i} className={`h-1.5 rounded-full transition-all ${i === step ? 'w-4 bg-night-900' : 'w-1.5 bg-tint/20'}`} />
            ))}
          </span>
        </div>
        <div className="flex gap-2">
          {step > 0 ? (
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setStep(step - 1)}>
              {ui.prev}
            </button>
          ) : null}
          <button type="button" className="btn btn-primary btn-sm" onClick={() => (last ? close() : setStep(step + 1))}>
            {last ? ui.start : ui.next}
          </button>
        </div>
      </div>
    </section>
  );
}
