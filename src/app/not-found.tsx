import Link from 'next/link';
import { PaminiEmpty } from '@/components/pamini/PaminiSays';
import { getLocale, t } from '@/lib/i18n';

export default async function NotFound() {
  const locale = await getLocale();
  return (
    <PaminiEmpty title={t(locale, 'notFound.title')}>
      <p>{t(locale, 'notFound.body')}</p>
      <p className="mt-3">
        <Link href="/" className="btn btn-primary">
          {t(locale, 'notFound.back')}
        </Link>
      </p>
    </PaminiEmpty>
  );
}
