// 서버 액션 공통 처리: 서비스 오류를 사용자 메시지로 바꾼다.
import { ServiceError } from '@/lib/services/slots';
import { UploadError } from '@/lib/upload';
import type { ActionState } from '@/lib/validation';

/** fallbackMessage: 예상하지 못한 오류일 때 보여 줄 말. 시민 화면의 언어에 맞출 때만 넘긴다(기본은 한국어). */
export async function run(fn: () => Promise<ActionState>, fallbackMessage = '처리 중 문제가 생겼어요. 잠시 뒤에 다시 시도해 주세요.'): Promise<ActionState> {
  try {
    return await fn();
  } catch (e) {
    if (e instanceof ServiceError) return { ok: false, message: e.message, ...(e.fieldErrors ? { fieldErrors: e.fieldErrors } : {}) };
    if (e instanceof UploadError) return { ok: false, message: e.message };
    // redirect()·notFound()가 던지는 내부 신호는 그대로 다시 던진다.
    if (e && typeof e === 'object' && 'digest' in e && typeof (e as { digest: unknown }).digest === 'string' && String((e as { digest: string }).digest).startsWith('NEXT_')) {
      throw e;
    }
    console.error('[action]', e);
    return { ok: false, message: fallbackMessage };
  }
}

export const needLogin: ActionState = { ok: false, message: '로그인이 필요해요.' };
