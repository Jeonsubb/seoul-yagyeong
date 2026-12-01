import type { Metadata } from 'next';
import { createSlotAction } from '@/app/actions/manage';
import { SlotForm } from '@/components/forms/SlotForm';
import { Notice, PageHeader } from '@/components/ui';
import { requireOwnedPlace } from '@/lib/auth/manage';
import { addDaysKst, kstDateStr } from '@/lib/time';

export const metadata: Metadata = { title: '슬롯 올리기' };

export default async function NewSlotPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { place, flags } = await requireOwnedPlace(id, `/manage/places/${id}/slots/new`);
  const today = kstDateStr(new Date());
  return (
    <>
      <PageHeader title="슬롯 올리기" desc={place.name} back={{ href: `/manage/places/${id}`, label: place.name }} />
      {place.status !== 'PUBLISHED' ? (
        <Notice tone="warn">공개 상태의 자리에만 슬롯을 올릴 수 있어요.</Notice>
      ) : (
        <div className="card">
          <SlotForm action={createSlotAction.bind(null, id)} foodEnabled={flags.foodContent} privateSpace={place.kind === 'PRIVATE_SPACE'} today={today} defaultDate={addDaysKst(today, 7)} defaultDeadline={addDaysKst(today, 4)} />
        </div>
      )}
    </>
  );
}
