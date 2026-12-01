import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { SignupForm } from '@/components/forms/AuthForms';
import { getCurrentUser } from '@/lib/auth/session';
import { homePathFor } from '@/lib/domain/permissions';
import { getFlags } from '@/lib/flags';

export const metadata: Metadata = { title: '가입' };

export default async function SignupPage() {
  const user = await getCurrentUser();
  if (user) redirect(homePathFor(user.role));
  return (
    <div className="mx-auto max-w-md">
      <h1 className="text-[28px] font-extrabold tracking-tight text-ink-900">가입</h1>
      <p className="mt-1 text-sm text-ink-600">이메일과 비밀번호만 있으면 돼요.</p>
      <div className="card mt-4 !p-5">
        <SignupForm privateSpaces={getFlags().privateSpaces} />
      </div>
      <p className="mt-4 text-sm text-ink-700">
        이미 계정이 있나요?{' '}
        <Link href="/login" className="link">
          로그인
        </Link>
      </p>
    </div>
  );
}
