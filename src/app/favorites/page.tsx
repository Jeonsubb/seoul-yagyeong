import type { Metadata } from 'next';
import { FavoritesList } from '@/components/FavoritesList';
import { PageHeader } from '@/components/ui';
import { getLocale, t } from '@/lib/i18n';

export async function generateMetadata(): Promise<Metadata> {
  return { title: t(await getLocale(), 'fav.title') };
}

export default async function FavoritesPage() {
  const locale = await getLocale();
  return (
    <>
      <PageHeader title={t(locale, 'fav.title')} desc={t(locale, 'fav.desc')} />
      <FavoritesList />
    </>
  );
}
