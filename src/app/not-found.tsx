import Link from 'next/link';
import { PaminiEmpty } from '@/components/pamini/PaminiSays';

export default function NotFound() {
  return (
    <PaminiEmpty title="여긴 불이 꺼진 자리예요">
      <p>찾으시는 페이지가 없거나 이미 끝난 일정이에요.</p>
      <p className="mt-3">
        <Link href="/" className="btn btn-primary">
          오늘 밤으로 돌아가기
        </Link>
      </p>
    </PaminiEmpty>
  );
}
