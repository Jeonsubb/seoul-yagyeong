// 역할 기반 접근 제어 규칙. 순수 함수이며 서버 액션·페이지에서 공통으로 쓴다.

import type { ContentTypeKey } from './content-types';
import { isContentTypeEnabled } from './content-types';
import type { SlotStatusKey } from './slot-status';

export type RoleKey = 'OPERATOR' | 'VENUE_MANAGER' | 'SPACE_PROVIDER' | 'ADMIN';
export type UserStatusKey = 'PENDING' | 'ACTIVE' | 'SUSPENDED';
export type PlaceKindKey = 'HUB' | 'PRIVATE_SPACE';

export interface Actor {
  id: string;
  role: RoleKey;
  status: UserStatusKey;
}

export interface Flags {
  privateSpaces: boolean;
  foodContent: boolean;
}

export type Decision = { ok: true } | { ok: false; reason: string };

const ok: Decision = { ok: true };
const deny = (reason: string): Decision => ({ ok: false, reason });

export const ROLE_LABEL: Record<RoleKey, string> = {
  OPERATOR: '운영자',
  VENUE_MANAGER: '거점 관리자',
  SPACE_PROVIDER: '공간 제공자',
  ADMIN: '플랫폼 관리자',
};

export const isActive = (a: Actor | null | undefined): a is Actor => !!a && a.status === 'ACTIVE';

/** 가입 시 선택할 수 있는 역할인지. 관리자는 가입으로 만들 수 없다. */
export function canSignUpAs(role: RoleKey, flags: Flags): boolean {
  if (role === 'ADMIN') return false;
  if (role === 'SPACE_PROVIDER') return flags.privateSpaces;
  return true;
}

/** 가입 직후 상태. 자리를 여는 쪽(거점 관리자·공간 제공자)은 플랫폼 관리자 승인이 필요하다. */
export function initialStatusFor(role: RoleKey): UserStatusKey {
  return role === 'OPERATOR' ? 'ACTIVE' : 'PENDING';
}

export function canAccessAdmin(a: Actor | null): boolean {
  return isActive(a) && a.role === 'ADMIN';
}

/** 역할이 다룰 수 있는 자리 종류 */
export function placeKindFor(role: RoleKey): PlaceKindKey | null {
  if (role === 'VENUE_MANAGER') return 'HUB';
  if (role === 'SPACE_PROVIDER') return 'PRIVATE_SPACE';
  return null;
}

export function canCreatePlace(a: Actor | null, kind: PlaceKindKey, flags: Flags): Decision {
  if (!a) return deny('로그인이 필요해요.');
  if (a.status === 'PENDING') return deny('계정 승인을 기다리는 중이에요.');
  if (a.status !== 'ACTIVE') return deny('이용이 정지된 계정이에요.');
  if (kind === 'PRIVATE_SPACE' && !flags.privateSpaces) return deny('민간 공간 등록은 준비 중이에요.');
  if (a.role === 'ADMIN') return ok;
  if (placeKindFor(a.role) !== kind) return deny('이 종류의 자리를 등록할 권한이 없어요.');
  return ok;
}

export function canManagePlace(a: Actor | null, place: { ownerId: string; kind: PlaceKindKey }, flags: Flags): Decision {
  if (!isActive(a)) return deny('권한이 없어요.');
  if (place.kind === 'PRIVATE_SPACE' && !flags.privateSpaces) return deny('민간 공간 기능은 준비 중이에요.');
  if (a.role === 'ADMIN') return ok;
  if (a.id !== place.ownerId) return deny('내가 등록한 자리만 관리할 수 있어요.');
  if (placeKindFor(a.role) !== place.kind) return deny('권한이 없어요.');
  return ok;
}

export function canApplyToSlot(
  a: Actor | null,
  slot: { status: SlotStatusKey; applyDeadline: Date; allowedTypes: ContentTypeKey[]; placeOwnerId: string },
  input: { contentType: ContentTypeKey; alreadyApplied: boolean; hasProfile: boolean },
  now: Date,
  flags: Flags,
): Decision {
  if (!a) return deny('로그인이 필요해요.');
  if (a.status !== 'ACTIVE') return deny('이용할 수 없는 계정이에요.');
  if (a.role !== 'OPERATOR') return deny('운영자 계정으로만 지원할 수 있어요.');
  if (a.id === slot.placeOwnerId) return deny('내가 관리하는 자리에는 지원할 수 없어요.');
  if (!input.hasProfile) return deny('먼저 운영자 프로필을 만들어 주세요.');
  if (slot.status !== 'RECRUITING') return deny('모집이 끝난 자리예요.');
  if (slot.applyDeadline.getTime() <= now.getTime()) return deny('모집 마감이 지났어요.');
  if (input.alreadyApplied) return deny('이미 지원한 자리예요.');
  if (!isContentTypeEnabled(input.contentType, flags)) return deny('음식 유형은 아직 준비 중이에요.');
  if (!slot.allowedTypes.includes(input.contentType)) return deny('이 자리에서 허용하지 않는 콘텐츠 유형이에요.');
  return ok;
}

export function canWithdrawApplication(
  a: Actor | null,
  app: { operatorId: string; status: 'SUBMITTED' | 'ACCEPTED' | 'REJECTED' | 'WITHDRAWN' },
  slotStatus: SlotStatusKey,
): Decision {
  if (!isActive(a) || a.id !== app.operatorId) return deny('권한이 없어요.');
  if (app.status !== 'SUBMITTED') return deny('접수 상태의 지원서만 취소할 수 있어요.');
  if (slotStatus !== 'RECRUITING' && slotStatus !== 'REVIEWING') return deny('이미 결정된 자리예요.');
  return ok;
}

export type ReviewDirectionKey = 'OPERATOR_TO_PLACE' | 'PLACE_TO_OPERATOR';

export function canWriteReview(
  a: Actor | null,
  direction: ReviewDirectionKey,
  ctx: {
    slotStatus: SlotStatusKey;
    placeOwnerId: string;
    acceptedOperatorId: string | null;
    alreadyReviewed: boolean;
  },
): Decision {
  if (!isActive(a)) return deny('로그인이 필요해요.');
  if (ctx.slotStatus !== 'COMPLETED' && ctx.slotStatus !== 'SETTLED') return deny('운영이 끝난 뒤에 리뷰를 남길 수 있어요.');
  if (!ctx.acceptedOperatorId) return deny('확정된 운영자가 없어요.');
  if (ctx.alreadyReviewed) return deny('이미 리뷰를 남겼어요.');
  if (direction === 'OPERATOR_TO_PLACE') {
    return a.id === ctx.acceptedOperatorId ? ok : deny('이 자리에서 운영한 운영자만 리뷰를 남길 수 있어요.');
  }
  return a.id === ctx.placeOwnerId ? ok : deny('이 자리의 관리자만 리뷰를 남길 수 있어요.');
}

/** 로그인 후 역할별 첫 화면 */
export function homePathFor(role: RoleKey): string {
  switch (role) {
    case 'OPERATOR':
      return '/operator';
    case 'VENUE_MANAGER':
      return '/manage';
    case 'SPACE_PROVIDER':
      return '/provider';
    case 'ADMIN':
      return '/admin';
  }
}
