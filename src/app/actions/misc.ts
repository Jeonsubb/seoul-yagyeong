'use server';

import { revalidatePath } from 'next/cache';
import { getCurrentUser } from '@/lib/auth/session';
import { prisma } from '@/lib/db';
import { canAccessAdmin } from '@/lib/domain/permissions';
import { limitOrMessage } from '@/lib/rate-limit';
import { notify } from '@/lib/services/notify';
import { writeReview } from '@/lib/services/slots';
import { abuseSchema, parseForm, reviewSchema, type ActionState } from '@/lib/validation';
import { needLogin, run } from './_run';
import { reviewVerification } from '@/lib/services/verifications';

export async function reviewAction(
  slotId: string,
  direction: 'OPERATOR_TO_PLACE' | 'PLACE_TO_OPERATOR',
  _prev: ActionState,
  fd: FormData,
): Promise<ActionState> {
  return run(async () => {
    const user = await getCurrentUser();
    if (!user) return needLogin;
    const limited = await limitOrMessage('write', user.id);
    if (limited) return { ok: false, message: limited };
    const parsed = parseForm(reviewSchema, fd);
    if (!parsed.ok) return parsed.state;
    await writeReview(user, slotId, direction, parsed.data);
    // 현재 화면은 축하 화면의 확인 버튼을 누를 때 새로고침한다.
    return { ok: true, celebrate: 'reviewed' };
  });
}

/** 신고 접수. 로그인하지 않은 시민도 할 수 있고, IP 기준으로 횟수를 제한한다. */
export async function abuseAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  return run(async () => {
    const limited = await limitOrMessage('abuse');
    if (limited) return { ok: false, message: limited };
    const parsed = parseForm(abuseSchema, fd);
    if (!parsed.ok) return parsed.state;
    const user = await getCurrentUser();
    const { targetType, targetId } = parsed.data;
    const exists =
      targetType === 'SLOT'
        ? await prisma.slot.count({ where: { id: targetId } })
        : targetType === 'PLACE'
          ? await prisma.place.count({ where: { id: targetId } })
          : targetType === 'USER'
            ? await prisma.user.count({ where: { id: targetId } })
            : await prisma.review.count({ where: { id: targetId } });
    if (!exists) return { ok: false, message: '신고 대상을 찾을 수 없어요.' };
    await prisma.abuseReport.create({ data: { ...parsed.data, reporterId: user?.id ?? null } });
    return { ok: true, message: '신고를 접수했어요. 관리자가 확인할게요.' };
  });
}

export async function markAllReadAction(_prev: ActionState, _fd: FormData): Promise<ActionState> {
  return run(async () => {
    const user = await getCurrentUser();
    if (!user) return needLogin;
    await prisma.notification.updateMany({ where: { userId: user.id, readAt: null }, data: { readAt: new Date() } });
    revalidatePath('/notifications');
    return { ok: true };
  });
}

// ── 플랫폼 관리자 ──

export async function setUserStatusAction(userId: string, status: 'ACTIVE' | 'SUSPENDED', _prev: ActionState, _fd: FormData): Promise<ActionState> {
  return run(async () => {
    const admin = await getCurrentUser();
    if (!canAccessAdmin(admin)) return { ok: false, message: '권한이 없어요.' };
    if (userId === admin!.id) return { ok: false, message: '내 계정의 상태는 바꿀 수 없어요.' };
    const target = await prisma.user.findUnique({ where: { id: userId } });
    if (!target) return { ok: false, message: '계정을 찾을 수 없어요.' };
    if (target.role === 'ADMIN') return { ok: false, message: '관리자 계정은 여기서 바꿀 수 없어요.' };
    await prisma.$transaction(async (tx) => {
      await tx.user.update({ where: { id: userId }, data: { status } });
      if (status === 'SUSPENDED') await tx.session.deleteMany({ where: { userId } });
      await notify(tx, {
        userId,
        type: status === 'ACTIVE' ? 'ACCOUNT_APPROVED' : 'ACCOUNT_SUSPENDED',
        title: status === 'ACTIVE' ? '계정이 승인됐어요' : '계정 이용이 정지됐어요',
        body: status === 'ACTIVE' ? '이제 자리를 등록하고 슬롯을 올릴 수 있어요.' : '자세한 내용은 관리자에게 문의해 주세요.',
        href: '/me',
      });
    });
    revalidatePath('/admin');
    return { ok: true, message: status === 'ACTIVE' ? '계정을 승인했어요.' : '계정을 정지했어요.' };
  });
}

export async function handleAbuseAction(reportId: string, status: 'RESOLVED' | 'DISMISSED', _prev: ActionState, fd: FormData): Promise<ActionState> {
  return run(async () => {
    const admin = await getCurrentUser();
    if (!canAccessAdmin(admin)) return { ok: false, message: '권한이 없어요.' };
    const report = await prisma.abuseReport.findUnique({ where: { id: reportId } });
    if (!report || report.status !== 'OPEN') return { ok: false, message: '이미 처리된 신고예요.' };
    const note = typeof fd.get('note') === 'string' ? String(fd.get('note')).trim().slice(0, 300) || null : null;
    const hide = fd.get('hideTarget') === 'on' && status === 'RESOLVED';
    await prisma.$transaction(async (tx) => {
      await tx.abuseReport.update({ where: { id: reportId }, data: { status, handledNote: note, handledAt: new Date() } });
      if (hide && report.targetType === 'PLACE') {
        await tx.place.updateMany({ where: { id: report.targetId }, data: { status: 'HIDDEN' } });
      }
      if (hide && report.targetType === 'SLOT') {
        const slot = await tx.slot.findUnique({ where: { id: report.targetId } });
        if (slot) await tx.place.updateMany({ where: { id: slot.placeId }, data: { status: 'HIDDEN' } });
      }
    });
    revalidatePath('/admin');
    return { ok: true, message: status === 'RESOLVED' ? '신고를 처리했어요.' : '신고를 기각했어요.' };
  });
}

/** 확인용 서류의 승인·반려(플랫폼 관리자) */
export async function reviewVerificationAction(id: string, decision: 'APPROVED' | 'REJECTED', _prev: ActionState, fd: FormData): Promise<ActionState> {
  return run(async () => {
    const user = await getCurrentUser();
    if (!user) return needLogin;
    const note = String(fd.get('reviewNote') ?? '').trim().slice(0, 200) || null;
    await reviewVerification(user, id, decision, note);
    revalidatePath('/admin');
    return { ok: true, message: decision === 'APPROVED' ? '확인했어요.' : '반려했어요.' };
  });
}
