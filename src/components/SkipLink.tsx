'use client';

import { useT } from '@/lib/i18n/LocaleProvider';

/**
 * 본문으로 건너뛰기. 주소(#main)를 바꾸지 않고 초점만 본문으로 옮긴다.
 * (주소가 바뀌면 화면을 다시 불러오면서 입력 중인 내용이 사라질 수 있다.)
 */
export function SkipLink() {
  const t = useT();
  return (
    <a
      href="#main"
      onClick={(e) => {
        const main = document.getElementById('main');
        if (!main) return;
        e.preventDefault();
        main.focus();
        main.scrollIntoView({ block: 'start' });
      }}
      className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[2000] focus:rounded-lg focus:bg-lamp-400 focus:px-3 focus:py-2 focus:font-semibold focus:text-ink-900"
    >
      {t('chrome.skipToMain')}
    </a>
  );
}
