import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { AccountBar } from '@/components/AccountBar';
import { PaminiSays } from '@/components/pamini/PaminiSays';
import { Notice, PageHeader } from '@/components/ui';
import { getCurrentUser } from '@/lib/auth/session';
import { getFlags } from '@/lib/flags';

export const metadata: Metadata = { title: '공간 제공자' };

/** 2단계: 민간 공간 제공자. 플래그가 켜지면 거점 관리자와 같은 관리 화면을 쓴다. */
export default async function ProviderPage() {
  const user = await getCurrentUser();
  if (getFlags().privateSpaces && user?.role === 'SPACE_PROVIDER') redirect('/manage');
  return (
    <>
      {user ? <AccountBar user={user} /> : null}
      <PageHeader title="밤에 비는 가게를 내어 주세요" desc="낮에만 영업하는 가게의 밤 시간을 청년 운영자와 나누는 기능이에요." />
      <PaminiSays expression="sleepy" motion="float" className="mb-4">
        이 기능은 아직 준비 중이야. 조금만 기다려 줘!
      </PaminiSays>
      <Notice>
        <p className="font-semibold text-ink-900">2단계에서 열릴 예정이에요</p>
        <ul className="mt-1.5 list-disc space-y-1 pl-5">
          <li>가게의 야간 유휴 시간대를 슬롯으로 등록하고, 거점과 같은 지원·확정 흐름을 써요.</li>
          <li>등록할 때 임대인 동의를 확인하고, 보증금과 파손 책임 약관에 양쪽이 동의해요.</li>
          <li>결제·정산은 전자결제 연동 뒤에 제공해요.</li>
        </ul>
      </Notice>
      <p className="mt-4 text-sm">
        <Link href="/" className="link">
          오늘 밤으로 돌아가기
        </Link>
      </p>
    </>
  );
}
