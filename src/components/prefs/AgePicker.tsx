'use client';

import { AGE_BANDS } from '@/lib/domain/fees';
import { useT } from '@/lib/i18n/LocaleProvider';
import { usePrefs } from './store';

/**
 * 연령대 고르기와 큰 글씨 켜기. 고른 값은 이 기기에만 저장된다.
 * 연령대는 한 번 더 누르면 풀린다. 50대 이상을 고르면 큰 글씨를 함께 켠다(직접 끌 수 있다).
 */
export function AgePicker({ compact = false }: { compact?: boolean }) {
  const t = useT();
  const { prefs, setAge, setBigText } = usePrefs();
  return (
    <div className="grid gap-3">
      <fieldset>
        <legend className={compact ? 'mb-1.5 text-[13px] font-semibold text-ink-700' : 'label'}>{t('age.pickLabel')}</legend>
        <div className="flex flex-wrap gap-1.5">
          {AGE_BANDS.map((a) => {
            const on = prefs.age === a.key;
            return (
              <button
                key={a.key}
                type="button"
                aria-pressed={on}
                onClick={() => {
                  setAge(on ? null : a.key);
                  if (!on && a.key === 'A50') setBigText(true);
                }}
                className={`min-h-11 rounded-full px-3.5 text-[15px] font-semibold ${on ? 'bg-night-900 text-surface' : 'bg-tint/8 text-ink-800'}`}
              >
                {t(`age.${a.key}`)}
              </button>
            );
          })}
        </div>
        {compact ? null : <p className="hint">{t('age.pickHint')}</p>}
      </fieldset>
      {compact ? null : (
      <label className="flex min-h-11 cursor-pointer items-center justify-between gap-3 text-[15px] font-semibold text-ink-900">
        <span>{t('prefs.bigText')}</span>
        <input type="checkbox" role="switch" checked={prefs.bigText} onChange={(e) => setBigText(e.target.checked)} className="h-6 w-6 shrink-0 accent-accent" />
      </label>
      )}
    </div>
  );
}
