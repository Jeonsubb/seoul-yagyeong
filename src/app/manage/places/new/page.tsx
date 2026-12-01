import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { savePlaceAction } from '@/app/actions/manage';
import { PlaceForm } from '@/components/forms/PlaceForm';
import { Notice, PageHeader } from '@/components/ui';
import { requireManager } from '@/lib/auth/manage';
import { canCreatePlace } from '@/lib/domain/permissions';

export const metadata: Metadata = { title: '자리 등록' };

export default async function NewPlacePage() {
  const { user, flags, kind } = await requireManager('/manage/places/new');
  if (user.role === 'ADMIN') redirect('/manage');
  const perm = canCreatePlace(user, kind, flags);
  const label = kind === 'PRIVATE_SPACE' ? '공간' : '거점';
  return (
    <>
      <PageHeader title={`${label} 등록`} desc="사진은 등록한 뒤에 올려요." back={{ href: '/manage', label: `${label} 관리` }} />
      {!perm.ok ? (
        <Notice tone="warn">{perm.reason}</Notice>
      ) : (
        <div className="card">
          <PlaceForm action={savePlaceAction.bind(null, null)} defaults={null} privateSpace={kind === 'PRIVATE_SPACE'} isNew />
        </div>
      )}
    </>
  );
}
