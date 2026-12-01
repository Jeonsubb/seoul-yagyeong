// 자리 관리 화면 공통: 역할 확인과 소유 자리 불러오기.
import { redirect } from 'next/navigation';
import { prisma } from '../db';
import { canManagePlace, placeKindFor, type RoleKey } from '../domain/permissions';
import { getFlags } from '../flags';
import { requireRole } from './guard';

export const MANAGE_ROLES: RoleKey[] = ['VENUE_MANAGER', 'SPACE_PROVIDER', 'ADMIN'];

export async function requireManager(nextPath: string) {
  const user = await requireRole(MANAGE_ROLES, nextPath);
  const flags = getFlags();
  // 2단계 플래그가 꺼져 있으면 공간 제공자는 준비 중 화면으로 보낸다.
  if (user.role === 'SPACE_PROVIDER' && !flags.privateSpaces) redirect('/provider');
  return { user, flags, kind: placeKindFor(user.role) ?? 'HUB' };
}

/** 내가 관리할 수 있는 자리인지 확인하고 불러온다. 아니면 안내 화면으로 보낸다. */
export async function requireOwnedPlace(placeId: string, nextPath: string) {
  const ctx = await requireManager(nextPath);
  const place = await prisma.place.findUnique({ where: { id: placeId }, include: { photos: { orderBy: { sortOrder: 'asc' } } } });
  if (!place) redirect('/manage');
  if (!canManagePlace(ctx.user, place, ctx.flags).ok) redirect('/forbidden');
  return { ...ctx, place };
}
