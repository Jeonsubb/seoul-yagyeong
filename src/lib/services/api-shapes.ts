// JSON API(/api/v1) 응답의 공통 모양. 화면 문구가 아니라 값만 담는다:
// 유형·상태는 키, 금액과 개수는 숫자, 시각은 Date(JSON으로 나갈 때 ISO-8601 UTC 문자열이 된다).
// 예시 데이터 표시는 빠뜨리지 않는다. isSample은 DB의 값 그대로이고,
// 슬롯에는 sample(슬롯 또는 그 거점이 예시)을 함께 싣는다. 화면의 "예시" 표시는 sample을 기준으로 한다.

import type { Slot } from '@prisma/client';
import { PLATFORM_FEE_PCT } from '../domain/fees';
import type { LiveStatus } from './queries';

/** 거점 근처의 실시간 혼잡도·날씨. level·sky·precptType은 서울시 응답의 한국어 값 그대로다(사전 키는 src/lib/i18n/labels.ts). */
export interface LiveShape {
  hotspotName: string;
  level: string;
  popMin: number;
  popMax: number;
  temp: number | null;
  sky: string | null;
  precptType: string | null;
  pcpMsg: string | null;
  /** LIVE: 실제 수집값, SAMPLE: 저장된 샘플 스냅샷(실시간 아님) */
  source: 'LIVE' | 'SAMPLE';
  /** 실시간으로 보기에는 오래됐거나 샘플이다 */
  stale: boolean;
  observedAt: Date;
}

export function liveShape(s: LiveStatus | undefined): LiveShape | null {
  if (!s) return null;
  return {
    hotspotName: s.hotspotName,
    level: s.snapshot.congestLevel,
    popMin: s.snapshot.popMin,
    popMax: s.snapshot.popMax,
    temp: s.snapshot.temp,
    sky: s.snapshot.skyStatus,
    precptType: s.snapshot.precptType,
    pcpMsg: s.snapshot.pcpMsg,
    source: s.source,
    stale: s.stale,
    observedAt: s.snapshot.observedAt,
  };
}

type SlotRow = Pick<
  Slot,
  'id' | 'placeId' | 'title' | 'status' | 'startAt' | 'endAt' | 'applyDeadline' | 'allowedTypes' | 'areaSqm' | 'hasPower' | 'hasWater' | 'feeType' | 'amount' | 'sharePct' | 'note' | 'cancelReason' | 'depositAmount' | 'isSample' | 'rainPlan'
>;

/** 슬롯의 조건. 수익 배분이면 sharePct가 거점 몫(%)이고 플랫폼 수수료 platformFeePct가 따로 붙는다. */
export function slotShape(slot: SlotRow, place: { isSample: boolean }) {
  return {
    id: slot.id,
    placeId: slot.placeId,
    title: slot.title,
    status: slot.status,
    startAt: slot.startAt,
    endAt: slot.endAt,
    applyDeadline: slot.applyDeadline,
    allowedTypes: slot.allowedTypes,
    areaSqm: slot.areaSqm,
    hasPower: slot.hasPower,
    hasWater: slot.hasWater,
    feeType: slot.feeType,
    amount: slot.amount,
    sharePct: slot.sharePct,
    platformFeePct: slot.feeType === 'REVENUE_SHARE' ? PLATFORM_FEE_PCT : null,
    note: slot.note,
    /** 비·눈이 올 때의 계획: PROCEED 그대로 연다, POSTPONE 미룬다, CANCEL 취소한다. 정하지 않은 옛 슬롯은 null */
    rainPlan: slot.rainPlan,
    cancelReason: slot.cancelReason,
    depositAmount: slot.depositAmount,
    isSample: slot.isSample,
    sample: slot.isSample || place.isSample,
  };
}

/** 거점 운영 규칙 */
export function rulesShape(place: { ruleNoise: string; ruleClosing: string; ruleCleanliness: string; ruleEtc: string | null }) {
  return { noise: place.ruleNoise, closing: place.ruleClosing, cleanliness: place.ruleCleanliness, etc: place.ruleEtc };
}

/** 거점 사진. url은 서버 주소를 뺀 경로다. */
export function photoShape(photo: { id: string; fileName: string; alt: string }) {
  return { id: photo.id, url: `/uploads/${photo.fileName}`, alt: photo.alt };
}

interface SettlementRow {
  status: string;
  feeType: string;
  amount: number;
  method: string;
  memo: string | null;
  settledAt: Date | null;
  salesAmount: number | null;
  salesReportedAt: Date | null;
  placeSharePct: number | null;
  platformFeePct: number | null;
  placeShareAmount: number | null;
  platformFeeAmount: number | null;
}

/**
 * 정산 기록. 수익 배분에서 매출이 신고됐으면 revenueSplit에 신고 시점의 비율로 계산해 저장한 배분액이 들어 있다
 * (operatorNet = 매출 − 거점 몫 − 플랫폼 수수료).
 */
export function settlementShape(st: SettlementRow | null) {
  if (!st) return null;
  return {
    status: st.status,
    feeType: st.feeType,
    amount: st.amount,
    method: st.method,
    memo: st.memo,
    settledAt: st.settledAt,
    revenueSplit:
      st.salesAmount != null
        ? {
            salesAmount: st.salesAmount,
            salesReportedAt: st.salesReportedAt,
            placeSharePct: st.placeSharePct ?? 0,
            platformFeePct: st.platformFeePct ?? 0,
            placeShareAmount: st.placeShareAmount ?? 0,
            platformFeeAmount: st.platformFeeAmount ?? 0,
            operatorNet: st.salesAmount - (st.placeShareAmount ?? 0) - (st.platformFeeAmount ?? 0),
          }
        : null,
  };
}

/** 리뷰 평균을 소수 첫째 자리로 */
export const roundRating = (avg: number | null | undefined): number | null => (avg ? Math.round(avg * 10) / 10 : null);
