import type { Metadata } from 'next';
import { PaminiError } from '@/components/pamini/PaminiSays';

export const metadata: Metadata = { title: '오프라인' };

export default function OfflinePage() {
  return (
    <PaminiError title="앗, 인터넷이 끊긴 것 같아">
      <p>연결되면 다시 불을 켤게요. 네트워크를 확인한 뒤 새로고침해 주세요.</p>
    </PaminiError>
  );
}
