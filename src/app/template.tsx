import type { ReactNode } from 'react';

/** 화면이 바뀔 때마다 다시 마운트되어 전환 애니메이션을 준다('동작 줄이기'에서는 꺼진다). */
export default function Template({ children }: { children: ReactNode }) {
  return <div className="page-enter">{children}</div>;
}
