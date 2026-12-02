'use client';

import { setLocaleAction } from '@/app/actions/locale';
import { LOCALES, type Locale } from '@/lib/i18n/config';
import { useLocale, useT } from '@/lib/i18n/LocaleProvider';

const NAMES: Record<Locale, string> = { ko: '한국어', en: 'English', ja: '日本語' };

/** 화면 언어 고르기. 언어 이름은 각자의 언어로 적는다. 쿠키만 바뀌고 주소는 그대로다. */
export function LanguagePicker({ compact = false }: { compact?: boolean }) {
  const t = useT();
  const locale = useLocale();
  return (
    <form action={setLocaleAction}>
      <fieldset>
        <legend className={compact ? 'mb-1.5 text-[13px] font-semibold text-ink-700' : 'label'}>{t('prefs.language')}</legend>
        <div className="flex flex-wrap gap-1.5">
          {LOCALES.map((l) => (
            <button key={l} type="submit" name="lang" value={l} lang={l} aria-current={l === locale ? 'true' : undefined} className={`min-h-11 rounded-full px-3.5 text-[15px] font-semibold ${l === locale ? 'bg-night-900 text-surface' : 'bg-tint/8 text-ink-800'}`}>
              {NAMES[l]}
            </button>
          ))}
        </div>
      </fieldset>
    </form>
  );
}
