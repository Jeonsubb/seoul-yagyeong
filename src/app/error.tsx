'use client';

import { useEffect } from 'react';
import { PaminiError } from '@/components/pamini/PaminiSays';

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <PaminiError title="앗, 뭔가 잘못됐어">
      <p>잠깐 문제가 생겼어요. 다시 시도해 주세요.</p>
      <p className="mt-3">
        <button type="button" className="btn btn-primary" onClick={() => reset()}>
          다시 시도
        </button>
      </p>
      {error.digest ? <p className="mt-2 text-xs text-ink-500">오류 코드 {error.digest}</p> : null}
    </PaminiError>
  );
}
