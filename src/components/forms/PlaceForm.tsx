'use client';

import { useState } from 'react';
import { LeafletMap } from '@/components/map/LeafletMap';
import { DISTRICTS } from '@/lib/districts';
import type { ActionState } from '@/lib/validation';
import { ActionForm, Field, SubmitButton, useFormState } from './ActionForm';
import { categoriesFor, PLACE_CATEGORIES, type PlaceCategoryKey } from '@/lib/domain/place-categories';

export interface PlaceDefaults {
  name: string;
  description: string;
  address: string;
  district: string;
  lat: number;
  lng: number;
  ruleNoise: string;
  ruleClosing: string;
  ruleCleanliness: string;
  ruleEtc: string | null;
  emergencyContact?: string | null;
  daytimeBusiness?: string | null;
  depositAmount?: number | null;
  kitchenReady?: boolean;
  kitchenNote?: string | null;
  category?: PlaceCategoryKey;
  permitBasis?: string | null;
}

function LocationPicker({ initial }: { initial: { lat: number; lng: number } | null }) {
  const [pos, setPos] = useState<{ lat: string; lng: string }>(initial ? { lat: String(initial.lat), lng: String(initial.lng) } : { lat: '', lng: '' });
  const { state } = useFormState();
  const error = state.fieldErrors?.lat ?? state.fieldErrors?.lng;
  const lat = Number(pos.lat);
  const lng = Number(pos.lng);
  const valid = pos.lat !== '' && pos.lng !== '' && Number.isFinite(lat) && Number.isFinite(lng);
  return (
    <fieldset>
      <legend className="label">
        위치 <span className="text-danger" aria-hidden>*</span>
        <span className="sr-only"> (필수)</span>
      </legend>
      <p className="hint mb-2 !mt-0">지도를 눌러 찍거나 위도·경도를 적어 주세요.</p>
      <LeafletMap
        ariaLabel="위치 선택 지도"
        height={260}
        fit={false}
        center={valid ? [lat, lng] : undefined}
        zoom={valid ? 15 : 11}
        picked={valid ? { lat, lng } : null}
        onPick={(a, b) => setPos({ lat: a.toFixed(6), lng: b.toFixed(6) })}
        showLocate
      />
      <div className="mt-2 grid grid-cols-2 gap-3">
        <div>
          <label htmlFor="pf-lat" className="label">위도</label>
          <input id="pf-lat" name="lat" inputMode="decimal" className="input" value={pos.lat} onChange={(e) => setPos({ ...pos, lat: e.target.value })} placeholder="37.5665" aria-invalid={error ? true : undefined} />
        </div>
        <div>
          <label htmlFor="pf-lng" className="label">경도</label>
          <input id="pf-lng" name="lng" inputMode="decimal" className="input" value={pos.lng} onChange={(e) => setPos({ ...pos, lng: e.target.value })} placeholder="126.9780" aria-invalid={error ? true : undefined} />
        </div>
      </div>
      {error ? <p className="field-error" role="alert">{error}</p> : null}
    </fieldset>
  );
}

interface Props {
  action: (prev: ActionState, fd: FormData) => Promise<ActionState>;
  defaults: PlaceDefaults | null;
  /** 2단계: 민간 공간이면 임대인 동의·보증금 항목을 보여 준다 */
  privateSpace: boolean;
  isNew: boolean;
}

export function PlaceForm({ action, defaults, privateSpace, isNew }: Props) {
  const d = defaults;
  // 거점은 야시장·상점가·광장, 민간 공간(2단계)은 문 닫은 가게만 고를 수 있다
  const cats = categoriesFor(privateSpace ? 'PRIVATE_SPACE' : 'HUB');
  return (
    <ActionForm action={action} className="grid gap-5" aria-label={privateSpace ? '공간 정보' : '거점 정보'}>
      <Field name="name" label={privateSpace ? '공간 이름' : '거점 이름'} required>
        {(p) => <input {...p} type="text" className="input" maxLength={40} defaultValue={d?.name ?? ''} placeholder="예: ○○ 먹자골목 달빛야장" />}
      </Field>
      <Field name="description" label="소개" hint="어떤 곳인지, 어떤 콘텐츠를 찾는지. 10자 이상" required>
        {(p) => <textarea {...p} className="input" rows={4} maxLength={1000} defaultValue={d?.description ?? ''} />}
      </Field>
      <Field name="category" label="자리 종류" required>
        {(p) => (
          <select {...p} className="input" defaultValue={d?.category ?? cats[0]}>
            {PLACE_CATEGORIES.filter((c) => cats.includes(c.key)).map((c) => (
              <option key={c.key} value={c.key}>
                {c.label} · {c.desc}
              </option>
            ))}
          </select>
        )}
      </Field>
      <Field name="permitBasis" label="운영 근거" hint="예: 상인회 운영 구역, 구청 도로점용 허가" required>
        {(p) => <input {...p} type="text" className="input" maxLength={200} defaultValue={d?.permitBasis ?? ''} />}
      </Field>
      <div className="grid gap-4 sm:grid-cols-[2fr_1fr]">
        <Field name="address" label="주소" required>
          {(p) => <input {...p} type="text" className="input" maxLength={100} defaultValue={d?.address ?? ''} autoComplete="street-address" />}
        </Field>
        <Field name="district" label="자치구" required>
          {(p) => (
            <select {...p} className="input" defaultValue={d?.district ?? ''}>
              <option value="" disabled>
                골라 주세요
              </option>
              {DISTRICTS.map((x) => (
                <option key={x} value={x}>
                  {x}
                </option>
              ))}
            </select>
          )}
        </Field>
      </div>
      <LocationPicker initial={d ? { lat: d.lat, lng: d.lng } : null} />

      <fieldset className="grid gap-4 rounded-lg border border-tint/12 p-4">
        <legend className="px-1 text-base font-bold text-ink-900">운영 규칙</legend>
        <p className="-mt-2 text-[13px] text-ink-600">지원·확정 때 동의 기록으로 남아요.</p>
        <Field name="ruleNoise" label="소음" required>
          {(p) => <textarea {...p} className="input" rows={2} maxLength={300} defaultValue={d?.ruleNoise ?? ''} placeholder="예: 앰프는 소형 1대까지, 21시 이후 음량을 낮춰 주세요." />}
        </Field>
        <Field name="ruleClosing" label="마감 시간" required>
          {(p) => <textarea {...p} className="input" rows={2} maxLength={300} defaultValue={d?.ruleClosing ?? ''} placeholder="예: 22시 30분까지 운영, 23시까지 철수" />}
        </Field>
        <Field name="ruleCleanliness" label="청결·원상복구" required>
          {(p) => <textarea {...p} className="input" rows={2} maxLength={300} defaultValue={d?.ruleCleanliness ?? ''} placeholder="예: 쓰레기는 되가져가고 설치물은 흔적 없이 치워 주세요." />}
        </Field>
        <Field name="ruleEtc" label="기타">
          {(p) => <textarea {...p} className="input" rows={2} maxLength={500} defaultValue={d?.ruleEtc ?? ''} />}
        </Field>
        <Field name="emergencyContact" label="현장 비상 연락처" hint="확정된 셀러에게만 보여요">
          {(p) => <input {...p} className="input" maxLength={80} defaultValue={d?.emergencyContact ?? ''} placeholder="예: 상인회 사무실 02-123-4567" />}
        </Field>
      </fieldset>

      <fieldset className="grid gap-3 rounded-lg border border-tint/12 p-4">
        <legend className="px-1 text-base font-bold text-ink-900">음식 판매 (선택)</legend>
        <label className="flex items-start gap-2.5 text-sm font-medium text-ink-900">
          <input type="checkbox" name="kitchenReady" defaultChecked={!!d?.kitchenReady} className="mt-0.5 h-5 w-5 shrink-0 accent-accent" />
          공유주방으로 등록됐거나, 영업신고한 푸드트럭이 들어올 수 있는 구역이에요
        </label>
        <Field name="kitchenNote" label="설비·신고 내용" hint="예: 공유주방 운영업 등록, 푸드트럭 영업 허용 구역">
          {(p) => <input {...p} type="text" className="input" maxLength={200} defaultValue={d?.kitchenNote ?? ''} />}
        </Field>
      </fieldset>

      {privateSpace ? (
        <fieldset className="grid gap-4 rounded-lg border border-tint/15 p-4">
          <legend className="px-1 text-base font-bold text-ink-900">민간 공간 확인 사항</legend>
          <Field name="daytimeBusiness" label="낮 영업 안내" hint="업종과 영업시간을 적어 주세요.">
            {(p) => <input {...p} type="text" className="input" maxLength={200} defaultValue={d?.daytimeBusiness ?? ''} placeholder="예: 꽃집 · 10:00~19:00" />}
          </Field>
          <Field name="depositAmount" label="보증금(원)" hint="받지 않으면 0으로 두세요.">
            {(p) => <input {...p} type="number" inputMode="numeric" min={0} step={1000} className="input" defaultValue={d?.depositAmount ?? 0} />}
          </Field>
          {isNew ? (
            <label className="flex items-start gap-2.5 text-sm font-medium text-ink-900">
              <input type="checkbox" name="landlordConsent" className="mt-0.5 h-5 w-5 shrink-0 accent-accent" />
              이 공간을 밤 시간에 다른 셀러가 쓰는 것에 대해 임대인의 동의를 받았습니다. (확인 기록이 남아요)
            </label>
          ) : null}
        </fieldset>
      ) : null}

      <SubmitButton sticky>{isNew ? '등록하기' : '저장하기'}</SubmitButton>
    </ActionForm>
  );
}
