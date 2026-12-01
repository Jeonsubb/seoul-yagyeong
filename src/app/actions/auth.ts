'use server';

import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { DUMMY_HASH, hashPassword, verifyPassword } from '@/lib/auth/password';
import { createSession, destroySession } from '@/lib/auth/session';
import { prisma } from '@/lib/db';
import { canSignUpAs, homePathFor, initialStatusFor } from '@/lib/domain/permissions';
import { getFlags } from '@/lib/flags';
import { limitOrMessage } from '@/lib/rate-limit';
import { notify } from '@/lib/services/notify';
import { loginSchema, parseForm, signupSchema, type ActionState } from '@/lib/validation';

/** 로그인 후 돌아갈 경로. 외부 주소로의 이동(오픈 리다이렉트)을 막는다. */
function safeNext(v: FormDataEntryValue | null): string | null {
  if (typeof v !== 'string') return null;
  if (!v.startsWith('/') || v.startsWith('//') || v.includes('\\') || v.length > 200) return null;
  return v;
}

export async function loginAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const limitedIp = await limitOrMessage('loginIp');
  if (limitedIp) return { ok: false, message: limitedIp };
  const parsed = parseForm(loginSchema, fd);
  if (!parsed.ok) return parsed.state;
  const limited = await limitOrMessage('login', parsed.data.email);
  if (limited) return { ok: false, message: limited };

  const user = await prisma.user.findUnique({ where: { email: parsed.data.email } });
  const valid = await verifyPassword(parsed.data.password, user?.passwordHash ?? DUMMY_HASH);
  if (!user || !valid) return { ok: false, message: '이메일 또는 비밀번호가 맞지 않아요.' };
  if (user.status === 'SUSPENDED') return { ok: false, message: '이용이 정지된 계정이에요. 관리자에게 문의해 주세요.' };

  await createSession(user.id, (await headers()).get('user-agent'));
  redirect(safeNext(fd.get('next')) ?? homePathFor(user.role));
}

export async function signupAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const limited = await limitOrMessage('signup');
  if (limited) return { ok: false, message: limited };
  const parsed = parseForm(signupSchema, fd);
  if (!parsed.ok) return parsed.state;
  const { email, password, name, role, organization } = parsed.data;

  if (!canSignUpAs(role, getFlags())) return { ok: false, message: '지금은 가입할 수 없는 역할이에요.' };
  if (await prisma.user.findUnique({ where: { email } })) {
    return { ok: false, message: '입력한 내용을 다시 확인해 주세요.', fieldErrors: { email: '이미 가입된 이메일이에요.' } };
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
  await createSession(user.id, (await headers()).get('user-agent'));
  redirect(role === 'OPERATOR' ? '/operator/profile?welcome=1' : homePathFor(role));
}

export async function logoutAction() {
  await destroySession();
  redirect('/');
}
