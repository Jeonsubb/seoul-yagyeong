import { describe, expect, it } from 'vitest';
import {
  canAccessAdmin,
  canApplyToSlot,
  canCreatePlace,
  canManagePlace,
  canSignUpAs,
  canWithdrawApplication,
  canWriteReview,
  homePathFor,
  initialStatusFor,
  type Actor,
  type Flags,
} from '@/lib/domain/permissions';

const flags: Flags = { privateSpaces: false, foodContent: false };
const flagsOn: Flags = { privateSpaces: true, foodContent: true };
const operator: Actor = { id: 'op1', role: 'OPERATOR', status: 'ACTIVE' };
const manager: Actor = { id: 'mg1', role: 'VENUE_MANAGER', status: 'ACTIVE' };
const otherManager: Actor = { id: 'mg2', role: 'VENUE_MANAGER', status: 'ACTIVE' };
const pendingManager: Actor = { id: 'mg3', role: 'VENUE_MANAGER', status: 'PENDING' };
const provider: Actor = { id: 'pv1', role: 'SPACE_PROVIDER', status: 'ACTIVE' };
const admin: Actor = { id: 'ad1', role: 'ADMIN', status: 'ACTIVE' };
const suspended: Actor = { id: 'op9', role: 'OPERATOR', status: 'SUSPENDED' };
const now = new Date('2026-12-01T09:00:00Z');

describe('가입과 계정 상태', () => {
  it('관리자 역할로는 가입할 수 없다', () => {
    expect(canSignUpAs('ADMIN', flagsOn)).toBe(false);
  });
  it('공간 제공자는 2단계 플래그가 켜져야 가입할 수 있다', () => {
    expect(canSignUpAs('SPACE_PROVIDER', flags)).toBe(false);
    expect(canSignUpAs('SPACE_PROVIDER', flagsOn)).toBe(true);
  });
  it('운영자는 바로 활성, 거점 관리자·공간 제공자는 승인 대기', () => {
    expect(initialStatusFor('OPERATOR')).toBe('ACTIVE');
    expect(initialStatusFor('VENUE_MANAGER')).toBe('PENDING');
    expect(initialStatusFor('SPACE_PROVIDER')).toBe('PENDING');
  });
  it('역할별 첫 화면', () => {
    expect(homePathFor('OPERATOR')).toBe('/operator');
    expect(homePathFor('VENUE_MANAGER')).toBe('/manage');
    expect(homePathFor('ADMIN')).toBe('/admin');
  });
});

describe('관리자 화면 접근', () => {
  it('활성 ADMIN만 접근한다', () => {
    expect(canAccessAdmin(admin)).toBe(true);
    expect(canAccessAdmin(manager)).toBe(false);
    expect(canAccessAdmin(operator)).toBe(false);
    expect(canAccessAdmin(null)).toBe(false);
    expect(canAccessAdmin({ ...admin, status: 'SUSPENDED' })).toBe(false);
  });
});

describe('자리 등록·관리', () => {
  it('거점 관리자는 거점만 등록한다', () => {
    expect(canCreatePlace(manager, 'HUB', flags).ok).toBe(true);
    expect(canCreatePlace(manager, 'PRIVATE_SPACE', flagsOn).ok).toBe(false);
  });
  it('승인 대기·정지 계정은 등록할 수 없다', () => {
    expect(canCreatePlace(pendingManager, 'HUB', flags).ok).toBe(false);
    expect(canCreatePlace({ ...manager, status: 'SUSPENDED' }, 'HUB', flags).ok).toBe(false);
  });
  it('운영자와 비로그인은 등록할 수 없다', () => {
    expect(canCreatePlace(operator, 'HUB', flags).ok).toBe(false);
    expect(canCreatePlace(null, 'HUB', flags).ok).toBe(false);
  });
  it('민간 공간은 플래그가 꺼져 있으면 누구도 등록할 수 없다', () => {
    expect(canCreatePlace(provider, 'PRIVATE_SPACE', flags).ok).toBe(false);
    expect(canCreatePlace(admin, 'PRIVATE_SPACE', flags).ok).toBe(false);
    expect(canCreatePlace(provider, 'PRIVATE_SPACE', flagsOn).ok).toBe(true);
  });
  it('내 자리만 관리할 수 있고 관리자는 모두 관리한다', () => {
    const place = { ownerId: 'mg1', kind: 'HUB' as const };
    expect(canManagePlace(manager, place, flags).ok).toBe(true);
    expect(canManagePlace(otherManager, place, flags).ok).toBe(false);
    expect(canManagePlace(operator, place, flags).ok).toBe(false);
    expect(canManagePlace(admin, place, flags).ok).toBe(true);
    expect(canManagePlace(null, place, flags).ok).toBe(false);
  });
  it('민간 공간 관리는 플래그와 소유자 조건을 모두 본다', () => {
    const space = { ownerId: 'pv1', kind: 'PRIVATE_SPACE' as const };
    expect(canManagePlace(provider, space, flags).ok).toBe(false);
    expect(canManagePlace(provider, space, flagsOn).ok).toBe(true);
    expect(canManagePlace(manager, space, flagsOn).ok).toBe(false);
  });
});

describe('슬롯 지원', () => {
  const slot = {
    status: 'RECRUITING' as const,
    applyDeadline: new Date('2026-12-03T00:00:00Z'),
    allowedTypes: ['PERFORMANCE', 'CLASS'] as ('PERFORMANCE' | 'CLASS')[],
    placeOwnerId: 'mg1',
  };
  const input = { contentType: 'PERFORMANCE' as const, alreadyApplied: false, hasProfile: true };

  it('활성 운영자는 지원할 수 있다', () => {
    expect(canApplyToSlot(operator, slot, input, now, flags).ok).toBe(true);
  });
  it('운영자가 아니면 지원할 수 없다', () => {
    expect(canApplyToSlot(manager, slot, input, now, flags).ok).toBe(false);
    expect(canApplyToSlot(admin, slot, input, now, flags).ok).toBe(false);
    expect(canApplyToSlot(null, slot, input, now, flags).ok).toBe(false);
    expect(canApplyToSlot(suspended, slot, input, now, flags).ok).toBe(false);
  });
  it('프로필이 없으면 지원할 수 없다', () => {
    expect(canApplyToSlot(operator, slot, { ...input, hasProfile: false }, now, flags).ok).toBe(false);
  });
  it('모집중이 아니거나 마감이 지나면 지원할 수 없다', () => {
    expect(canApplyToSlot(operator, { ...slot, status: 'REVIEWING' }, input, now, flags).ok).toBe(false);
    expect(canApplyToSlot(operator, { ...slot, applyDeadline: new Date('2026-12-01T08:00:00Z') }, input, now, flags).ok).toBe(false);
  });
  it('중복 지원은 막는다', () => {
    expect(canApplyToSlot(operator, slot, { ...input, alreadyApplied: true }, now, flags).ok).toBe(false);
  });
  it('허용하지 않는 유형은 막는다', () => {
    expect(canApplyToSlot(operator, slot, { ...input, contentType: 'GOODS' }, now, flags).ok).toBe(false);
  });
  it('음식 유형은 슬롯이 허용해도 플래그가 꺼져 있으면 막는다', () => {
    const foodSlot = { ...slot, allowedTypes: ['FOOD'] as 'FOOD'[] };
    expect(canApplyToSlot(operator, foodSlot, { ...input, contentType: 'FOOD' }, now, flags).ok).toBe(false);
    expect(canApplyToSlot(operator, foodSlot, { ...input, contentType: 'FOOD' }, now, flagsOn).ok).toBe(true);
  });
});

describe('지원 취소', () => {
  it('본인의 접수 상태 지원서만 취소한다', () => {
    const app = { operatorId: 'op1', status: 'SUBMITTED' as const };
    expect(canWithdrawApplication(operator, app, 'RECRUITING').ok).toBe(true);
    expect(canWithdrawApplication(operator, app, 'REVIEWING').ok).toBe(true);
    expect(canWithdrawApplication(operator, app, 'CONFIRMED').ok).toBe(false);
    expect(canWithdrawApplication(operator, { ...app, status: 'ACCEPTED' }, 'REVIEWING').ok).toBe(false);
    expect(canWithdrawApplication({ ...operator, id: 'op2' }, app, 'RECRUITING').ok).toBe(false);
  });
});

describe('리뷰 작성', () => {
  const ctx = { slotStatus: 'COMPLETED' as const, placeOwnerId: 'mg1', acceptedOperatorId: 'op1', alreadyReviewed: false };
  it('운영이 끝난 뒤 당사자만 각 방향으로 한 번 쓴다', () => {
    expect(canWriteReview(operator, 'OPERATOR_TO_PLACE', ctx).ok).toBe(true);
    expect(canWriteReview(manager, 'PLACE_TO_OPERATOR', ctx).ok).toBe(true);
    expect(canWriteReview(manager, 'OPERATOR_TO_PLACE', ctx).ok).toBe(false);
    expect(canWriteReview(operator, 'PLACE_TO_OPERATOR', ctx).ok).toBe(false);
    expect(canWriteReview(otherManager, 'PLACE_TO_OPERATOR', ctx).ok).toBe(false);
  });
  it('확정 상태에서는 아직 쓸 수 없다', () => {
    expect(canWriteReview(operator, 'OPERATOR_TO_PLACE', { ...ctx, slotStatus: 'CONFIRMED' }).ok).toBe(false);
  });
  it('중복 작성은 막는다', () => {
    expect(canWriteReview(operator, 'OPERATOR_TO_PLACE', { ...ctx, alreadyReviewed: true }).ok).toBe(false);
  });
  it('정산완료 뒤에도 쓸 수 있다', () => {
    expect(canWriteReview(operator, 'OPERATOR_TO_PLACE', { ...ctx, slotStatus: 'SETTLED' }).ok).toBe(true);
  });
});
