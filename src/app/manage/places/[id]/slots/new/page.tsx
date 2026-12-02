import type { Metadata } from 'next';
import { createSlotAction } from '@/app/actions/manage';
import { SlotForm } from '@/components/forms/SlotForm';
import { Notice, PageHeader } from '@/components/ui';
import { requireOwnedPlace } from '@/lib/auth/manage';
import { addDaysKst, kstDateStr } from '@/lib/time';
import { isVerified } from '@/lib/services/verifications';

export const metadata: Metadata = { title: '슬롯 올리기' };

export default async function NewSlotPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { place, flags } = await requireOwnedPlace(id, `/manage/places/${id}/slots/new`);
  const today = kstDateStr(new Date());
  // 음식 유형은 "음식 가능" 서류가 확인된 거점에서만 고를 수 있다
  const kitchenOk = await isVerified('PLACE_KITCHEN', id);
  return (
    <>
      <PageHeader title="슬롯 올리기" desc={place.name} back={{ href: `/manage/places/${id}`, label: place.name }} />
      {place.status !== 'PUBLISHED' ? (
        <Notice tone="warn">공개 상태의 자리에만 슬롯을 올릴 수 있어요.</Notice>
      ) : (
        <div className="card">
          <SlotForm action={createSlotAction.bind(null, id)} foodEnabled={flags.foodContent && kitchenOk} foodBlockedLabel={flags.foodContent ? '서류 확인 필요' : '준비 중'} privateSpace={place.kind === 'PRIVATE_SPACE'} today={today} defaultDate={addDaysKst(today, 7)} defaultDeadline={addDaysKst(today, 4)} />
        </div>
      )}
    </>
  );
}
