'use server';

import { revalidatePath } from 'next/cache';
import { getCurrentUser } from '@/lib/auth/session';
import { prisma } from '@/lib/db';
import { isContentTypeEnabled } from '@/lib/domain/content-types';
import { getFlags } from '@/lib/flags';
import { limitOrMessage } from '@/lib/rate-limit';
import { applyToSlot, reportSales, withdrawApplication } from '@/lib/services/slots';
import { applicationSchema, salesSchema, parseForm, profileSchema, type ActionState } from '@/lib/validation';
import { needLogin, run } from './_run';

export async function saveProfileAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  return run(async () => {
    const user = await getCurrentUser();
    if (!user) return needLogin;
    if (user.role !== 'OPERATOR' || user.status !== 'ACTIVE') return { ok: false, message: '운영자 계정만 프로필을 만들 수 있어요.' };
    const limited = await limitOrMessage('write', user.id);
    if (limited) return { ok: false, message: limited };
    const parsed = parseForm(profileSchema, fd);
    if (!parsed.ok) return parsed.state;
    const flags = getFlags();
    if (parsed.data.contentTypes.some((t) => !isContentTypeEnabled(t, flags))) {
      return { ok: false, message: '음식 유형은 아직 준비 중이에요.', fieldErrors: { contentTypes: '음식 유형은 아직 고를 수 없어요.' } };
    }
    await prisma.operatorProfile.upsert({
      where: { userId: user.id },
      create: { userId: user.id, ...parsed.data },
      update: parsed.data,
    });
    revalidatePath('/operator');
    return { ok: true, message: '프로필을 저장했어요.', celebrate: 'saved', goto: fd.get('goto') === 'slots' ? '/slots' : '/operator' };
  });
}

export async function applyAction(slotId: string, _prev: ActionState, fd: FormData): Promise<ActionState> {
  return run(async () => {
    const user = await getCurrentUser();
    if (!user) return needLogin;
    const limited = await limitOrMessage('apply', user.id);
    if (limited) return { ok: false, message: limited };
    const parsed = parseForm(applicationSchema, fd);
    if (!parsed.ok) return parsed.state;
    const { agreeRules: _agree, ...input } = parsed.data;
    await applyToSlot(user, slotId, input, getFlags());
    // 지금 보고 있는 화면을 여기서 다시 그리면 폼이 사라져 축하 화면이 뜨지 않는다.
    // 축하 화면의 확인 버튼이 이동과 새로고침을 맡는다.
    return { ok: true, celebrate: 'applied', goto: '/operator' };
  });
}

export async function withdrawAction(applicationId: string, _prev: ActionState, _fd: FormData): Promise<ActionState> {
  return run(async () => {
    const user = await getCurrentUser();
    if (!user) return needLogin;
    await withdrawApplication(user, applicationId);
    revalidatePath('/operator');
    return { ok: true, message: '지원을 취소했어요.' };
  });
}

/** 매출 신고(수익 배분 슬롯). 신고한 매출로 거점 몫과 플랫폼 수수료가 계산된다. */
export async function reportSalesAction(slotId: string, _prev: ActionState, fd: FormData): Promise<ActionState> {
  return run(async () => {
    const user = await getCurrentUser();
    if (!user) return needLogin;
    const parsed = parseForm(salesSchema, fd);
    if (!parsed.ok) return parsed.state;
    await reportSales(user, slotId, parsed.data.salesAmount);
    revalidatePath('/operator');
    return { ok: true, message: '매출을 신고했어요. 거점 관리자가 확인하면 정산이 끝나요.' };
  });
}
