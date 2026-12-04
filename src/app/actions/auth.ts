'use server';

import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { createSession, destroySession } from '@/lib/auth/session';
import { homePathFor } from '@/lib/domain/permissions';
import { getFlags } from '@/lib/flags';
import { limitOrMessage } from '@/lib/rate-limit';
import { authenticate, registerUser } from '@/lib/services/accounts';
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

  // 계정 확인은 JSON API(/api/v1/auth/login)와 같은 함수를 쓴다.
  const auth = await authenticate(parsed.data.email, parsed.data.password);
  if (!auth.ok) return { ok: false, message: auth.message };

  await createSession(auth.user.id, (await headers()).get('user-agent'));
  redirect(safeNext(fd.get('next')) ?? homePathFor(auth.user.role));
}

export async function signupAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const limited = await limitOrMessage('signup');
  if (limited) return { ok: false, message: limited };
  const parsed = parseForm(signupSchema, fd);
  if (!parsed.ok) return parsed.state;
  const { role } = parsed.data;

  const created = await registerUser(parsed.data, getFlags());
  if (!created.ok) return { ok: false, message: created.message, ...(created.fieldErrors ? { fieldErrors: created.fieldErrors } : {}) };
  const user = created.user;
  await createSession(user.id, (await headers()).get('user-agent'));
  redirect(role === 'OPERATOR' ? '/operator/profile?welcome=1' : homePathFor(role));
}

export async function logoutAction() {
  await destroySession();
  redirect('/');
}
