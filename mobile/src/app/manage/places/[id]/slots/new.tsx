// 슬롯 올리기. 날짜는 날짜 칩에서, 시각은 30분 단위 목록에서 고른다(기기의 달력·시계 창을 띄우지 않는다).
// 서버에는 한국 시각 기준의 문자열(YYYY-MM-DD, HH:MM)을 보낸다.
import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { CONTENT_TYPES, type ContentTypeKey } from '@shared/domain/content-types';
import { DEFAULT_PLACE_SHARE_PCT, MAX_PLACE_SHARE_PCT, PLATFORM_FEE_PCT, splitRevenue, type FeeTypeKey } from '@shared/domain/fees';
import { RAIN_PLAN_LABEL, RAIN_PLANS, type RainPlanKey } from '@shared/domain/run-safety';
import { isApproved } from '@shared/domain/verification';
import { addDaysKst, kstDateStr } from '@shared/time';
import { Notice, Screen, Text, TextField } from '@/components';
import { createSlot, metaQuery, placeQuery, type PlaceDetailData, type SlotInput } from '@/features/manage/api';
import { announce, errorText, fieldErrorsOf, num, numberOrRaw } from '@/features/manage/format';
import { DayChips, SelectField, timeOptions } from '@/features/manage/pickers';
import { Check, ChoiceGrid, ChoiceTile, ErrorBlock, FieldGroup, FooterErrorSpace, FormFooter, LoadingBlock, ManageGate, Well } from '@/features/manage/ui';

const FEE_OPTIONS: { key: FeeTypeKey; label: string }[] = [
  { key: 'FREE', label: '무료' },
  { key: 'REVENUE_SHARE', label: '수익 배분' },
  { key: 'SUBSIDY', label: '지원금' },
  { key: 'FEE', label: '이용료' },
];
const TIMES = timeOptions();
const DEADLINE_TIMES = timeOptions('23:59');
const DAYS_AHEAD = 28;

export default function NewSlotScreen() {
  return (
    <ManageGate title="슬롯 올리기">
      <NewSlotLoader />
    </ManageGate>
  );
}

function NewSlotLoader() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, error, isPending, refetch } = useQuery(placeQuery(id));
  const meta = useQuery(metaQuery());
  if (isPending || error || !data) {
    return (
      <Screen title="슬롯 올리기" backLabel="거점">
        {isPending ? <LoadingBlock /> : <ErrorBlock error={error} onRetry={() => void refetch()} />}
      </Screen>
    );
  }
  if (data.place.status !== 'PUBLISHED') {
    return (
      <Screen title="슬롯 올리기" subtitle={data.place.name} backLabel={data.place.name}>
        <Notice tone="warn">공개 상태의 자리에만 슬롯을 올릴 수 있어요.</Notice>
      </Screen>
    );
  }
  // 설정값을 받지 못했으면 음식 유형은 서류 확인만으로 판단한다(서버가 한 번 더 확인한다)
  return <NewSlot data={data} foodFlag={meta.data?.flags.foodContent ?? true} />;
}

function NewSlot({ data, foodFlag }: { data: PlaceDetailData; foodFlag: boolean }) {
  const router = useRouter();
  const { place, verifications } = data;
  const today = kstDateStr(new Date());
  // 음식 유형은 "음식 가능" 서류가 확인된 거점에서만 고를 수 있다
  const kitchenOk = isApproved(verifications.PLACE_KITCHEN);
  const foodEnabled = foodFlag && kitchenOk;

  const [title, setTitle] = useState('');
  const [date, setDate] = useState(() => addDaysKst(today, 7));
  const [startTime, setStartTime] = useState('19:00');
  const [endTime, setEndTime] = useState('22:00');
  const [types, setTypes] = useState<ContentTypeKey[]>([]);
  const [areaSqm, setAreaSqm] = useState('15');
  const [hasPower, setHasPower] = useState(false);
  const [hasWater, setHasWater] = useState(false);
  const [feeType, setFeeType] = useState<FeeTypeKey>('FREE');
  const [sharePct, setSharePct] = useState(String(DEFAULT_PLACE_SHARE_PCT));
  const [amount, setAmount] = useState('50000');
  const [deadlineDate, setDeadlineDate] = useState(() => addDaysKst(today, 4));
  const [deadlineTime, setDeadlineTime] = useState('23:59');
  const [note, setNote] = useState('');
  // 비·눈이 올 때의 계획. 미리 골라 두지 않는다(호스트가 직접 정해야 한다)
  const [rainPlan, setRainPlan] = useState<RainPlanKey | null>(null);

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const clear = (key: string) => {
    setFormError(null);
    setErrors((prev) => (key in prev ? Object.fromEntries(Object.entries(prev).filter(([k]) => k !== key)) : prev));
  };

  const shareNum = Number(sharePct);
  const shareOk = sharePct.trim() !== '' && Number.isInteger(shareNum) && shareNum >= 0 && shareNum <= MAX_PLACE_SHARE_PCT;
  const example = splitRevenue(100_000, shareOk ? shareNum : 0, PLATFORM_FEE_PCT);

  const toggleType = (key: ContentTypeKey) => {
    clear('allowedTypes');
    setTypes((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]));
  };

  const submit = async () => {
    if (!rainPlan) {
      setErrors((prev) => ({ ...prev, rainPlan: '비가 올 때의 계획을 골라 주세요.' }));
      setFormError('비가 올 때의 계획을 골라 주세요.');
      announce('비가 올 때의 계획을 골라 주세요.');
      return;
    }
    const input: SlotInput = {
      title: title.trim(),
      date,
      startTime,
      endTime,
      allowedTypes: types,
      areaSqm: numberOrRaw(areaSqm) ?? '',
      hasPower,
      hasWater,
      feeType,
      amount: feeType === 'FEE' || feeType === 'SUBSIDY' ? (numberOrRaw(amount) ?? '') : 0,
      sharePct: feeType === 'REVENUE_SHARE' ? (numberOrRaw(sharePct) ?? '') : undefined,
      deadlineDate,
      deadlineTime,
      note: note.trim() || null,
      rainPlan,
    };
    setBusy(true);
    setFormError(null);
    try {
      const slot = await createSlot(place.id, input);
      announce('슬롯을 올렸어요.');
      router.replace({ pathname: '/manage/slots/[id]', params: { id: slot.id } });
    } catch (e) {
      const text = errorText(e, '슬롯을 올리지 못했어요.');
      setErrors(fieldErrorsOf(e));
      setFormError(text);
      announce(text);
    } finally {
      setBusy(false);
    }
  };


  return (
    <Screen title="슬롯 올리기" subtitle={place.name} backLabel={place.name} footer={<FormFooter title="슬롯 올리기" onPress={() => void submit()} loading={busy} error={formError} />}>
      <View style={styles.form}>
        <TextField
          label="자리 이름"
          value={title}
          onChangeText={(v) => {
            setTitle(v);
            clear('title');
          }}
          maxLength={40}
          placeholder="예: 금요일 중앙 광장 자리"
          error={errors.title}
        />

        <DayChips
          label="날짜"
          from={today}
          count={DAYS_AHEAD}
          value={date}
          onChange={(v) => {
            setDate(v);
            clear('date');
          }}
          error={errors.date}
        />
        <View style={styles.row}>
          <SelectField
            label="시작"
            value={startTime}
            options={TIMES}
            onChange={(v) => {
              setStartTime(v);
              clear('startTime');
            }}
            error={errors.startTime}
          />
          <SelectField
            label="종료"
            value={endTime}
            options={TIMES}
            onChange={(v) => {
              setEndTime(v);
              clear('endTime');
            }}
            hint="시작보다 이르면 다음 날"
            error={errors.endTime}
          />
        </View>

        <FieldGroup
          label="허용할 콘텐츠 유형"
          error={errors.allowedTypes}
          hint={foodEnabled ? undefined : foodFlag ? '음식은 "음식 가능" 서류가 확인된 거점에서만 열 수 있어요.' : '음식은 식품위생법 검토 중이라 받지 않아요.'}
        >
          <ChoiceGrid>
            {CONTENT_TYPES.map((c) => {
              const blocked = c.key === 'FOOD' && !foodEnabled;
              return <ChoiceTile key={c.key} label={c.label} selected={types.includes(c.key)} onPress={() => toggleType(c.key)} disabled={blocked} tag={blocked ? (foodFlag ? '서류 확인 필요' : '준비 중') : undefined} />;
            })}
          </ChoiceGrid>
        </FieldGroup>

        <TextField
          label="면적(m²)"
          value={areaSqm}
          onChangeText={(v) => {
            setAreaSqm(v);
            clear('areaSqm');
          }}
          keyboardType="decimal-pad"
          error={errors.areaSqm}
        />
        <FieldGroup label="설비">
          <View style={styles.checks}>
            <Check label="전기를 쓸 수 있어요" checked={hasPower} onChange={setHasPower} />
            <Check label="수도를 쓸 수 있어요" checked={hasWater} onChange={setHasWater} />
          </View>
        </FieldGroup>

        <FieldGroup label="비용" error={errors.feeType}>
          <View accessibilityRole="radiogroup">
            <ChoiceGrid>
              {FEE_OPTIONS.map((f) => (
                <ChoiceTile
                  key={f.key}
                  role="radio"
                  label={f.label}
                  selected={feeType === f.key}
                  onPress={() => {
                    setFeeType(f.key);
                    clear('feeType');
                  }}
                />
              ))}
            </ChoiceGrid>
          </View>
        </FieldGroup>
        {feeType === 'REVENUE_SHARE' ? (
          <>
            <TextField
              label="거점이 받는 비율(%)"
              value={sharePct}
              onChangeText={(v) => {
                setSharePct(v);
                clear('sharePct');
              }}
              keyboardType="number-pad"
              hint={`0~${MAX_PLACE_SHARE_PCT}%`}
              error={errors.sharePct}
            />
            <Well style={styles.example}>
              <Text variant="label" color="ink800" accessibilityLiveRegion="polite">
                {shareOk ? (
                  <>
                    셀러는 매출의{' '}
                    <Text variant="label" weight="bold">
                      {shareNum + PLATFORM_FEE_PCT}%
                    </Text>
                    를 내요. 10만 원이면 거점 {num(example.placeShare)} · 플랫폼 {num(example.platformFee)} · 셀러 {num(example.operatorNet)}원
                  </>
                ) : (
                  `비율을 0~${MAX_PLACE_SHARE_PCT} 사이의 정수로 적어 주세요.`
                )}
              </Text>
            </Well>
          </>
        ) : feeType !== 'FREE' ? (
          <TextField
            label={feeType === 'SUBSIDY' ? '셀러에게 주는 지원금(원)' : '셀러가 내는 이용료(원)'}
            value={amount}
            onChangeText={(v) => {
              setAmount(v);
              clear('amount');
            }}
            keyboardType="number-pad"
            error={errors.amount}
          />
        ) : null}

        <DayChips
          label="모집 마감일"
          from={today}
          count={DAYS_AHEAD}
          value={deadlineDate}
          onChange={(v) => {
            setDeadlineDate(v);
            clear('deadlineDate');
          }}
          error={errors.deadlineDate}
        />
        <View style={styles.row}>
          <SelectField
            label="마감 시각"
            value={deadlineTime}
            options={DEADLINE_TIMES}
            onChange={(v) => {
              setDeadlineTime(v);
              clear('deadlineTime');
            }}
            error={errors.deadlineTime}
          />
        </View>

        <FieldGroup label="비·눈이 올 때" error={errors.rainPlan}>
          <View accessibilityRole="radiogroup">
            <ChoiceGrid>
              {RAIN_PLANS.map((k) => (
                <ChoiceTile
                  key={k}
                  role="radio"
                  label={RAIN_PLAN_LABEL[k]}
                  selected={rainPlan === k}
                  onPress={() => {
                    setRainPlan(k);
                    clear('rainPlan');
                  }}
                />
              ))}
            </ChoiceGrid>
          </View>
        </FieldGroup>

        <TextField label="안내 사항 (선택)" value={note} onChangeText={setNote} multiline maxLength={500} hint="설치 시간 등" error={errors.note} style={styles.note} />
      </View>
      <FooterErrorSpace show={!!formError} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  form: { gap: 20 },
  row: { flexDirection: 'row', gap: 12 },
  checks: { marginTop: -6 },
  example: { marginTop: -8 },
  note: { minHeight: 96 },
});
