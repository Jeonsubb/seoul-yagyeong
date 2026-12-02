import type { Metadata } from 'next';
import { savePlaceAction } from '@/app/actions/manage';
import { PhotoManager } from '@/components/forms/PhotoManager';
import { PlaceForm } from '@/components/forms/PlaceForm';
import { PageHeader } from '@/components/ui';
import { requireOwnedPlace } from '@/lib/auth/manage';
import { env } from '@/lib/env';
import { MAX_PHOTOS_PER_PLACE } from '@/lib/upload';
import { VerificationCard } from '@/components/forms/VerificationCard';
import { verificationsOf } from '@/lib/services/verifications';

export const metadata: Metadata = { title: '자리 수정' };

export default async function EditPlacePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { place } = await requireOwnedPlace(id, `/manage/places/${id}/edit`);
  const docs = await verificationsOf(id, ['PLACE_PERMIT', 'PLACE_KITCHEN']);
  const maxMb = Math.round(env.uploadMaxBytes / 1024 / 1024);
  return (
    <>
      <PageHeader title={`${place.name} 수정`} back={{ href: `/manage/places/${id}`, label: place.name }} />
      <section aria-labelledby="ph-title" className="card mb-5">
        <h2 id="ph-title" className="section-title mb-3">
          사진
        </h2>
        <PhotoManager placeId={id} photos={place.photos.map((p) => ({ id: p.id, fileName: p.fileName, alt: p.alt }))} maxMb={Math.round(env.uploadMaxBytes / 1024 / 1024)} maxCount={MAX_PHOTOS_PER_PLACE} />
      </section>
      <section aria-labelledby="doc-title" className="card mb-5">
        <h2 id="doc-title" className="section-title mb-3">
          서류 확인
        </h2>
        <div className="grid gap-5 divide-y divide-tint/10 [&>*+*]:pt-5">
          <VerificationCard kind="PLACE_PERMIT" placeId={id} current={docs.PLACE_PERMIT ?? null} maxMb={maxMb} />
          <VerificationCard kind="PLACE_KITCHEN" placeId={id} current={docs.PLACE_KITCHEN ?? null} maxMb={maxMb} />
        </div>
      </section>
      <section aria-labelledby="info-title" className="card">
        <h2 id="info-title" className="section-title mb-3">
          기본 정보와 운영 규칙
        </h2>
        <PlaceForm action={savePlaceAction.bind(null, id)} defaults={place} privateSpace={place.kind === 'PRIVATE_SPACE'} isNew={false} />
      </section>
    </>
  );
}
