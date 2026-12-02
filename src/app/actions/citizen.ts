'use server';

// 로그인하지 않은 시민이 쓰는 액션. 시민이 보는 메시지는 화면 언어(bamjari_lang 쿠키)로 돌려준다.
import { getLocale, t } from '@/lib/i18n';
import { limitOrMessage } from '@/lib/rate-limit';
import { recordCheckin } from '@/lib/services/outcomes';
import { checkinSchema, parseForm, type ActionState } from '@/lib/validation';
import { run } from './_run';

/** 방문 확인. 화면을 여는 것만으로는 기록되지 않고, 이 액션으로만 기록된다. */
export async function checkinAction(code: string, _prev: ActionState, fd: FormData): Promise<ActionState> {
  const locale = await getLocale();
  return run(
    async () => {
      const limited = await limitOrMessage('checkin', code, (sec) => t(locale, 'error.rateLimited', { sec }));
      if (limited) return { ok: false, message: limited };
      const parsed = parseForm(checkinSchema, fd);
      if (!parsed.ok) {
        // 검증 문구는 src/lib/validation.ts의 한국어다. 다른 언어에서는 같은 뜻의 일반 문구로 바꾼다.
        if (locale === 'ko') return parsed.state;
        const fieldErrors = Object.fromEntries(Object.keys(parsed.state.fieldErrors ?? {}).map((k) => [k, t(locale, 'error.tryAgain')]));
        return { ok: false, message: t(locale, 'error.checkInput'), fieldErrors };
      }
      const { token, ...answers } = parsed.data;
      const r = await recordCheckin(code, token, answers, new Date(), locale);
      // 도장판으로 보낸다. 거기서 이어 갈 곳을 권한다.
      const goto = `/stamps?from=${r.slotId}`;
      return r.already ? { ok: true, message: t(locale, 'checkin.already'), goto } : { ok: true, celebrate: 'checkedIn', goto };
    },
    t(locale, 'error.generic'),
  );
}
