// 계정: 로그인 확인, 가입, 셀러 프로필, 알림함.
// 웹의 서버 액션(src/app/actions)과 JSON API(/api/v1)가 같은 함수를 쓴다. 세션을 만드는 일은 호출하는 쪽이 한다.

import type { ContentType } from '@prisma/client';
import { DUMMY_HASH, hashPassword, verifyPassword } from '../auth/password';
import { prisma } from '../db';
import { isContentTypeEnabled } from '../domain/content-types';
import { canSignUpAs, initialStatusFor, type Actor, type Flags, type RoleKey, type UserStatusKey } from '../domain/permissions';
import type { VerificationKindKey } from '../domain/verification';
import { notify } from './notify';
import { ratingSummary, unreadNotificationCount } from './queries';
import { ServiceError } from './slots';
import { verificationsOf } from './verifications';

export interface AccountUser {
  id: string;
  email: string;
  name: string;
  role: RoleKey;
  status: UserStatusKey;
  organization: string | null;
  isSample: boolean;
}

const pickUser = (u: AccountUser): AccountUser => ({ id: u.id, email: u.email, name: u.name, role: u.role, status: u.status, organization: u.organization, isSample: u.isSample });

export type AuthResult = { ok: true; user: AccountUser } | { ok: false; status: 401 | 403; message: string };

/** 이메일과 비밀번호를 확인한다. 없는 계정이어도 비슷한 시간이 걸린다. 정지된 계정은 들어올 수 없다. */
export async function authenticate(email: string, password: string): Promise<AuthResult> {
  const user = await prisma.user.findUnique({ where: { email } });
  const valid = await verifyPassword(password, user?.passwordHash ?? DUMMY_HASH);
  if (!user || !valid) return { ok: false, status: 401, message: '이메일 또는 비밀번호가 맞지 않아요.' };
  if (user.status === 'SUSPENDED') return { ok: false, status: 403, message: '이용이 정지된 계정이에요. 운영자에게 문의해 주세요.' };
  return { ok: true, user: pickUser(user) };
}

export interface SignupInput {
  email: string;
  password: string;
  name: string;
  role: 'OPERATOR' | 'VENUE_MANAGER' | 'SPACE_PROVIDER';
  organization: string | null;
}

export type SignupResult = { ok: true; user: AccountUser } | { ok: false; status: 400 | 403; message: string; fieldErrors?: Record<string, string> };

/** 가입. 자리를 여는 역할은 승인 대기로 만들고 운영자에게 알린다. */
export async function registerUser(input: SignupInput, flags: Flags): Promise<SignupResult> {
  const { email, password, name, role, organization } = input;
  if (!canSignUpAs(role, flags)) return { ok: false, status: 403, message: '지금은 가입할 수 없는 역할이에요.' };
  if (await prisma.user.findUnique({ where: { email } })) {
    return { ok: false, status: 400, message: '입력한 내용을 다시 확인해 주세요.', fieldErrors: { email: '이미 가입된 이메일이에요.' } };
  }

  const status = initialStatusFor(role);
  const user = await prisma.user.create({
    data: { email, name, role, status, organization: role === 'OPERATOR' ? null : organization, passwordHash: await hashPassword(password) },
  });
  if (status === 'PENDING') {
    const admins = await prisma.user.findMany({ where: { role: 'ADMIN', status: 'ACTIVE' }, select: { id: true } });
    await notify(
      prisma,
      admins.map((a) => ({
        userId: a.id,
        type: 'ACCOUNT_PENDING',
        title: '승인을 기다리는 계정이 있어요',
        body: `${name} (${organization ?? '소속 미입력'}) 님이 가입했어요.`,
        href: '/admin',
      })),
    );
  }
  return { ok: true, user: pickUser(user) };
}

export interface ProfileInput {
  displayName: string;
  bio: string;
  contentTypes: ContentType[];
  region: string | null;
  portfolioUrl: string | null;
}

/** 셀러 프로필 저장(없으면 만든다). 활성 상태의 셀러만 할 수 있다. */
export async function saveOperatorProfile(actor: Actor, input: ProfileInput, flags: Flags) {
  if (actor.role !== 'OPERATOR' || actor.status !== 'ACTIVE') throw new ServiceError('셀러 계정만 프로필을 만들 수 있어요.', 403);
  if (input.contentTypes.some((t) => !isContentTypeEnabled(t, flags))) {
    throw new ServiceError('음식 유형은 아직 준비 중이에요.', 400, { contentTypes: '음식 유형은 아직 고를 수 없어요.' });
  }
  return prisma.operatorProfile.upsert({ where: { userId: actor.id }, create: { userId: actor.id, ...input }, update: input });
}

/** 알림함: 최근 50건과 안 읽은 알림의 전체 수 */
export async function notificationInbox(userId: string) {
  const [items, unread] = await Promise.all([
    prisma.notification.findMany({ where: { userId }, orderBy: { createdAt: 'desc' }, take: 50 }),
    unreadNotificationCount(userId),
  ]);
  return { unread, items };
}

export interface AbuseInput {
  targetType: 'SLOT' | 'PLACE' | 'USER' | 'REVIEW';
  targetId: string;
  reason: string;
  detail: string | null;
}

/** 신고 접수. 로그인하지 않은 시민도 할 수 있다(reporterId가 null). 대상이 없으면 받지 않는다. */
export async function fileAbuseReport(input: AbuseInput, reporterId: string | null) {
  const { targetType, targetId } = input;
  const exists =
    targetType === 'SLOT'
      ? await prisma.slot.count({ where: { id: targetId } })
      : targetType === 'PLACE'
        ? await prisma.place.count({ where: { id: targetId } })
        : targetType === 'USER'
          ? await prisma.user.count({ where: { id: targetId } })
          : await prisma.review.count({ where: { id: targetId } });
  if (!exists) throw new ServiceError('신고 대상을 찾을 수 없어요.', 404);
  return prisma.abuseReport.create({ data: { ...input, reporterId } });
}

export async function markAllNotificationsRead(userId: string, now = new Date()) {
  const r = await prisma.notification.updateMany({ where: { userId, readAt: null }, data: { readAt: now } });
  return r.count;
}

const OPERATOR_DOCS: VerificationKindKey[] = ['OPERATOR_BUSINESS', 'OPERATOR_FOOD'];

/** "나": 계정, 셀러 프로필과 서류 상태(셀러일 때), 안 읽은 알림 수 */
export async function accountOverview(user: AccountUser) {
  const isOperator = user.role === 'OPERATOR';
  const [profile, verifications, rating, unreadNotifications] = await Promise.all([
    isOperator ? prisma.operatorProfile.findUnique({ where: { userId: user.id } }) : null,
    isOperator ? verificationsOf(user.id, OPERATOR_DOCS) : {},
    isOperator ? ratingSummary(user.id, 'PLACE_TO_OPERATOR') : null,
    unreadNotificationCount(user.id),
  ]);
  return {
    user: pickUser(user),
    operatorProfile: profile
      ? { displayName: profile.displayName, bio: profile.bio, contentTypes: profile.contentTypes, region: profile.region, portfolioUrl: profile.portfolioUrl, isSample: profile.isSample, rating }
      : null,
    verifications,
    unreadNotifications,
  };
}
