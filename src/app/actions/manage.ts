'use server';

import { revalidatePath } from 'next/cache';
import { getCurrentUser } from '@/lib/auth/session';
import { placeKindFor } from '@/lib/domain/permissions';
import { getFlags } from '@/lib/flags';
import { limitOrMessage } from '@/lib/rate-limit';
import { createPlace, removePlacePhoto, updatePlace } from '@/lib/services/places';
import { saveOutcome } from '@/lib/services/outcomes';
import { confirmApplication, createSlot, rejectApplication, settleSlot, transitionSlot } from '@/lib/services/slots';
import { fromKst, addDaysKst } from '@/lib/time';
import { decisionSchema, outcomeSchema, parseForm, placeSchema, slotSchema, type ActionState } from '@/lib/validation';
import { needLogin, run } from './_run';

async function writer() {
  const user = await getCurrentUser();
  if (!user) return { user: null, error: needLogin } as const;
  const limited = await limitOrMessage('write', user.id);
  if (limited) return { user: null, error: { ok: false, message: limited } as ActionState } as const;
  return { user, error: null } as const;
}

export async function savePlaceAction(placeId: string | null, _prev: ActionState, fd: FormData): Promise<ActionState> {
  return run(async () => {
    const { user, error } = await writer();
    if (!user) return error;
    const parsed = parseForm(placeSchema, fd);
    if (!parsed.ok) return parsed.state;
    const flags = getFlags();
    if (placeId) {
      await updatePlace(user, placeId, parsed.data, flags);
      revalidatePath(`/manage/places/${placeId}`);
      return { ok: true, celebrate: 'saved', goto: `/manage/places/${placeId}` };
    }
    const kind = placeKindFor(user.role) ?? 'HUB';
    const place = await createPlace(user, kind, parsed.data, flags);
    return { ok: true, celebrate: 'saved', goto: `/manage/places/${place.id}` };
  });
}

export async function deletePhotoAction(photoId: string, _prev: ActionState, _fd: FormData): Promise<ActionState> {
  return run(async () => {
    const { user, error } = await writer();
    if (!user) return error;
    const placeId = await removePlacePhoto(user, photoId, getFlags());
    revalidatePath(`/manage/places/${placeId}`);
    return { ok: true, message: '사진을 지웠어요.' };
  });
}

export async function createSlotAction(placeId: string, _prev: ActionState, fd: FormData): Promise<ActionState> {
  return run(async () => {
    const { user, error } = await writer();
    if (!user) return error;
    const parsed = parseForm(slotSchema, fd);
    if (!parsed.ok) return parsed.state;
    const d = parsed.data;
    const startAt = fromKst(d.date, d.startTime);
    // 종료 시각이 시작보다 이르거나 같으면 자정을 넘긴 것으로 본다.
    const endDate = d.endTime <= d.startTime ? addDaysKst(d.date, 1) : d.date;
    const endAt = fromKst(endDate, d.endTime);
    const applyDeadline = fromKst(d.deadlineDate, d.deadlineTime);
    if (!startAt || !endAt) return { ok: false, message: '날짜를 다시 확인해 주세요.', fieldErrors: { date: '올바른 날짜가 아니에요.' } };
    if (!applyDeadline) return { ok: false, message: '모집 마감일을 다시 확인해 주세요.', fieldErrors: { deadlineDate: '올바른 날짜가 아니에요.' } };
    const slot = await createSlot(
      user,
      placeId,
      {
        title: d.title,
        startAt,
        endAt,
        allowedTypes: d.allowedTypes,
        areaSqm: d.areaSqm,
        hasPower: d.hasPower,
        hasWater: d.hasWater,
        feeType: d.feeType,
        amount: d.amount,
        sharePct: d.sharePct,
        applyDeadline,
        note: d.note,
        // 칸을 비워 두면 공간에 설정한 보증금을 쓴다(빈 문자열이 0으로 바뀌지 않게 원래 입력을 본다).
        depositAmount: String(fd.get('depositAmount') ?? '').trim() === '' ? null : (d.depositAmount ?? null),
      },
      getFlags(),
    );
    revalidatePath(`/manage/places/${placeId}`);
    return { ok: true, celebrate: 'saved', goto: `/manage/slots/${slot.id}` };
  });
}

export async function slotEventAction(
  slotId: string,
  event: 'CLOSE_RECRUITING' | 'REOPEN' | 'COMPLETE' | 'CANCEL',
  _prev: ActionState,
  fd: FormData,
): Promise<ActionState> {
  return run(async () => {
    const { user, error } = await writer();
    if (!user) return error;
    const reason = typeof fd.get('reason') === 'string' ? String(fd.get('reason')).trim().slice(0, 200) || null : null;
    await transitionSlot(user, slotId, event, getFlags(), { reason });
    revalidatePath(`/manage/slots/${slotId}`);
    const msg = { CLOSE_RECRUITING: '모집을 마감하고 심사를 시작했어요.', REOPEN: '다시 모집을 시작했어요.', COMPLETE: '운영완료로 바꿨어요.', CANCEL: '일정을 취소했어요.' }[event];
    return { ok: true, message: msg };
  });
}

export async function decideAction(
  slotId: string,
  applicationId: string,
  decision: 'accept' | 'reject',
  _prev: ActionState,
  fd: FormData,
): Promise<ActionState> {
  return run(async () => {
    const { user, error } = await writer();
    if (!user) return error;
    const parsed = parseForm(decisionSchema, fd);
    if (!parsed.ok) return parsed.state;
    if (decision === 'accept') {
      if (!parsed.data.agreeRules) {
        return { ok: false, message: '운영 규칙을 확인했다는 체크가 필요해요.', fieldErrors: { agreeRules: '확정하려면 체크해 주세요.' } };
      }
      await confirmApplication(user, slotId, applicationId, getFlags(), { note: parsed.data.note });
      // 여기서 revalidatePath를 부르면 현재 화면이 다시 그려져 축하 화면이 사라진다.
      // 모든 화면이 요청 시점 렌더링이라 별도 재검증 없이도 다음 조회에 바로 반영되고,
      // 현재 화면은 축하 화면의 확인 버튼이 새로고침한다.
      return { ok: true, celebrate: 'confirmed' };
    }
    await rejectApplication(user, slotId, applicationId, getFlags(), parsed.data.note);
    revalidatePath(`/manage/slots/${slotId}`);
    return { ok: true, message: '지원서를 거절했어요.' };
  });
}

export async function settleAction(slotId: string, _prev: ActionState, fd: FormData): Promise<ActionState> {
  return run(async () => {
    const { user, error } = await writer();
    if (!user) return error;
    const memo = typeof fd.get('memo') === 'string' ? String(fd.get('memo')).trim().slice(0, 200) || null : null;
    await settleSlot(user, slotId, getFlags(), memo);
    revalidatePath(`/manage/slots/${slotId}`);
    return { ok: true, message: '정산완료로 바꿨어요.' };
  });
}

/** 현장 기록(현장 인원, 상인 반응, 민원 건수) 저장 */
export async function saveOutcomeAction(slotId: string, _prev: ActionState, fd: FormData): Promise<ActionState> {
  return run(async () => {
    const { user, error } = await writer();
    if (!user) return error;
    const parsed = parseForm(outcomeSchema, fd);
    if (!parsed.ok) return parsed.state;
    await saveOutcome(user, slotId, parsed.data, getFlags());
    revalidatePath(`/manage/slots/${slotId}`);
    return { ok: true, message: '현장 기록을 저장했어요.' };
  });
}
