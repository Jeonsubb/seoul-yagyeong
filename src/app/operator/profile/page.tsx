import type { Metadata } from 'next';
import { ProfileForm } from '@/components/forms/ProfileForm';
import { PaminiSays } from '@/components/pamini/PaminiSays';
import { PageHeader } from '@/components/ui';
import { requireRole } from '@/lib/auth/guard';
import { prisma } from '@/lib/db';
import type { ContentTypeKey } from '@/lib/domain/content-types';
import { getFlags } from '@/lib/flags';
import { VerificationCard } from '@/components/forms/VerificationCard';
import { env } from '@/lib/env';
import { verificationsOf } from '@/lib/services/verifications';

export const metadata: Metadata = { title: '운영자 프로필' };

export default async function ProfilePage({ searchParams }: { searchParams: Promise<{ welcome?: string }> }) {
  const user = await requireRole(['OPERATOR'], '/operator/profile');
  const { welcome } = await searchParams;
  const profile = await prisma.operatorProfile.findUnique({ where: { userId: user.id } });
  const docs = await verificationsOf(user.id, ['OPERATOR_BUSINESS', 'OPERATOR_FOOD']);
  const maxMb = Math.round(env.uploadMaxBytes / 1024 / 1024);
  return (
    <>
      <PageHeader title={profile ? '프로필 수정' : '프로필 만들기'} back={{ href: '/operator', label: '내 활동' }} />
      {welcome ? (
        <PaminiSays expression="excited" motion="bounce" className="mb-4">
          가입 완료! 프로필만 만들면 바로 자리에 지원할 수 있어.
        </PaminiSays>
      ) : null}
      <div className="card">
        <ProfileForm
          foodEnabled={getFlags().foodContent}
          gotoSlots={!profile}
          defaults={profile ? { displayName: profile.displayName, bio: profile.bio, contentTypes: profile.contentTypes as ContentTypeKey[], region: profile.region, portfolioUrl: profile.portfolioUrl } : null}
        />
      </div>
      {profile ? (
        <section aria-labelledby="doc-title" className="card mt-5">
          <h2 id="doc-title" className="section-title mb-3">
            서류 확인
          </h2>
          <div className="grid gap-5 divide-y divide-tint/10 [&>*+*]:pt-5">
            <VerificationCard kind="OPERATOR_BUSINESS" current={docs.OPERATOR_BUSINESS ?? null} maxMb={maxMb} />
            <VerificationCard kind="OPERATOR_FOOD" current={docs.OPERATOR_FOOD ?? null} maxMb={maxMb} />
          </div>
        </section>
      ) : null}
    </>
  );
}
