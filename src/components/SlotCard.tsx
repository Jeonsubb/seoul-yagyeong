import Link from 'next/link';
import { CONTENT_TYPE_LABEL, type ContentTypeKey } from '@/lib/domain/content-types';
import type { SlotStatusKey } from '@/lib/domain/slot-status';
import { dDayLabel, formatKstRange } from '@/lib/time';
import { feeLabel } from '@/lib/domain/fees';
import { SampleBadge, SlotStatusBadge } from './ui';
import { IconBolt, IconDrop } from './ui/icons';
import { PLACE_CATEGORY_LABEL, type PlaceCategoryKey } from '@/lib/domain/place-categories';

export interface SlotCardData {
  id: string;
  title: string;
  status: SlotStatusKey;
  startAt: Date;
  endAt: Date;
  applyDeadline: Date;
  allowedTypes: ContentTypeKey[];
  areaSqm: number;
  hasPower: boolean;
  hasWater: boolean;
  feeType: 'FREE' | 'FEE' | 'SUBSIDY' | 'REVENUE_SHARE';
  amount: number;
  sharePct?: number | null;
  isSample: boolean;
  place: { name: string; district: string; isSample: boolean; category?: PlaceCategoryKey };
  applicantCount?: number;
}

/** 슬롯 요약 카드. href를 바꿔 운영자용(지원)과 관리자용(심사) 화면에서 함께 쓴다. */
export function SlotCard({ slot, href, showStatus = false }: { slot: SlotCardData; href: string; showStatus?: boolean }) {
  const recruiting = slot.status === 'RECRUITING';
  return (
    <article className="card card-press relative">
      <div className="min-w-0">
        {/* 언제: 네모 칸 대신 한 줄로 적는다 */}
        <p className="mb-1.5 text-[15px] font-bold tabular-nums text-night-700">{formatKstRange(slot.startAt, slot.endAt)}</p>
        <div className="flex flex-wrap items-center gap-1.5">
          {showStatus ? <SlotStatusBadge status={slot.status} /> : null}
          <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${slot.feeType === 'SUBSIDY' ? 'bg-mint-400 text-ink-900' : slot.feeType === 'FREE' ? 'bg-tint/8 text-ink-700' : 'border border-tint/25 text-ink-700'}`}>
            {feeLabel(slot.feeType, slot.amount, slot.sharePct)}
          </span>
          {slot.isSample || slot.place.isSample ? <SampleBadge label="예시" /> : null}
        </div>
        <h3 className="mt-1.5 text-[17px] font-bold text-ink-900">
          <Link href={href} className="after:absolute after:inset-0 after:rounded-xl">
            {slot.place.name}
            <span className="block text-sm font-medium text-ink-600">
              {slot.place.category ? `${PLACE_CATEGORY_LABEL[slot.place.category]} · ` : ''}
              {slot.title}
            </span>
          </Link>
        </h3>
        <p className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-ink-700">
          <span>{slot.areaSqm}㎡</span>
          {slot.hasPower ? (
            <span className="inline-flex items-center gap-0.5">
              <IconBolt width={13} height={13} className="text-lamp-500" />
              전기
            </span>
          ) : null}
          {slot.hasWater ? (
            <span className="inline-flex items-center gap-0.5">
              <IconDrop width={13} height={13} className="text-ink-500" />
              수도
            </span>
          ) : null}
        </p>
        <p className="mt-1 flex items-center justify-between gap-2 text-xs text-ink-500">
          <span className="truncate">
            <span className="sr-only">허용 콘텐츠 유형: </span>
            {slot.allowedTypes.map((t) => CONTENT_TYPE_LABEL[t]).join(' · ')}
          </span>
          <span className="shrink-0 font-semibold text-ink-700">
            {recruiting ? (
              <>
                <span className="sr-only">모집 마감 </span>
                {dDayLabel(new Date(), slot.applyDeadline)}
              </>
            ) : null}
            {slot.applicantCount != null ? `${recruiting ? ' · ' : ''}지원 ${slot.applicantCount}` : ''}
          </span>
        </p>
      </div>
    </article>
  );
}
