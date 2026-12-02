import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { DemoLogin, LoginForm } from '@/components/forms/AuthForms';
import { SampleBadge } from '@/components/ui';
import { getCurrentUser } from '@/lib/auth/session';
import { prisma } from '@/lib/db';
import { homePathFor } from '@/lib/domain/permissions';

export const metadata: Metadata = { title: '로그인' };

const DEMO = [
  ['운영자', 'operator@yagyeong.example'],
  ['거점 관리자', 'manager@yagyeong.example'],
  ['플랫폼 관리자', 'admin@yagyeong.example'],
] as const;

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  const user = await getCurrentUser();
  if (user) redirect(homePathFor(user.role));
  // 예시 계정이 시드돼 있을 때만 시연용 계정 안내를 보여 준다.
  const hasDemo = (await prisma.user.count({ where: { isSample: true, email: 'operator@yagyeong.example' } })) > 0;

  return (
    <div className="mx-auto max-w-md pt-2">
      <h1 className="text-[28px] font-extrabold text-ink-900">로그인</h1>
      <p className="mt-1 text-sm text-ink-600">둘러보기는 로그인 없이 돼요.</p>

      {hasDemo ? (
        <section aria-labelledby="demo-title" className="card mt-5">
          <h2 id="demo-title" className="mb-2.5 flex items-center gap-2 text-sm font-semibold text-ink-800">
            바로 체험하기 <SampleBadge label="예시 계정" />
          </h2>
          <DemoLogin accounts={DEMO.map(([label, email]) => ({ label, email }))} password="yagyeong1234" />
        </section>
      ) : null}

      <section aria-labelledby="login-title" className="card mt-4 !p-5">
        <h2 id="login-title" className="mb-3 text-sm font-semibold text-ink-800">
          계정으로 로그인
        </h2>
        <LoginForm next={next} />
      </section>
      <p className="mt-4 text-sm text-ink-600">
        처음이신가요?{' '}
        <Link href="/signup" className="link">
          가입하기
        </Link>
      </p>
    </div>
  );
}
