'use client';

import { useRouter } from 'next/navigation';
import { useT } from '@/lib/i18n/LocaleProvider';
import { AgePicker } from './AgePicker';
import { LanguagePicker } from './LanguagePicker';

/** 앱 가이드의 맞춤 설정: 언어, 연령대, 큰 글씨, 처음 안내 다시 보기 */
export function GuideSettings() {
  const t = useT();
  const router = useRouter();
  const replay = () => {
    try {
      localStorage.removeItem('bamjari:onboarded:citizen');
    } catch {
      /* 저장소를 쓸 수 없으면 안내는 원래 매번 나온다 */
    }
    router.push('/');
  };
  return (
    <section aria-labelledby="prefs-title">
      <h2 id="prefs-title" className="section-title mb-2">
        {t('prefs.title')}
      </h2>
      <div className="card grid gap-4">
        <LanguagePicker />
        <AgePicker />
      </div>
      <button type="button" className="btn btn-secondary mt-3 w-full" onClick={replay}>
        {t('prefs.replay')}
      </button>
    </section>
  );
}
