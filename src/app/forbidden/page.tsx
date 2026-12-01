import type { Metadata } from 'next';
import Link from 'next/link';
import { PaminiError } from '@/components/pamini/PaminiSays';

export const metadata: Metadata = { title: '접근할 수 없어요' };

export default function ForbiddenPage() {
  return (
    <PaminiError title="앗, 여긴 들어올 수 없는 곳이야">
      <p>이 화면을 볼 권한이 없는 계정이에요.</p>
      <p className="mt-3">
        <Link href="/" className="btn btn-primary">
          오늘 밤으로 돌아가기
        </Link>
      </p>
    </PaminiError>
  );
}
