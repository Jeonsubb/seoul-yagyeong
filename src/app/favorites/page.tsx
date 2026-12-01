import type { Metadata } from 'next';
import { FavoritesList } from '@/components/FavoritesList';
import { PageHeader } from '@/components/ui';

export const metadata: Metadata = { title: '찜한 콘텐츠' };

export default function FavoritesPage() {
  return (
    <>
      <PageHeader title="찜한 콘텐츠" desc="이 기기에만 저장돼요." />
      <FavoritesList />
    </>
  );
}
