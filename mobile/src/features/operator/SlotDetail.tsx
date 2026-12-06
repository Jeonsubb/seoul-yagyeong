// 슬롯 상세와 지원(GET /slots/{id}, POST /slots/{id}/applications).
// 자리 조건 → 운영 규칙 → 지원하기 순서다. 지원하기는 웹과 같이 내 지원서 → 로그인 → 프로필 → 지원 가능 여부 순으로 나눠 보인다.
import { CONTENT_TYPE_LABEL, type ContentTypeKey } from '@shared/domain/content-types';
import { AGE_BANDS, type AgeBandKey } from '@shared/domain/fees';
import { PLACE_CATEGORY_LABEL } from '@shared/domain/place-categories';
import { RAIN_PLAN_LABEL } from '@shared/domain/run-safety';
import { formatKstDateTime } from '@shared/time';
import { useQueryClient } from '@tanstack/react-query';
import { useRouter, type Href } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { AccessibilityInfo, StyleSheet, View } from 'react-native';
import { useAuth } from '@/auth/AuthProvider';
import { useGoHome } from '@/auth/roles';
import { Button, Card, Chip, Divider, Icon, Notice, SampleBadge, Screen, Text, TextField, TypeIcon, YachiSays } from '@/components';
import { ATTENDANCE_TEXT, AttendanceAction, EmergencyContact } from '@/features/safety/Attendance';
import { WeatherAlertBanner } from '@/features/safety/WeatherAlert';
import { colors, radius, tint } from '@/theme';
import { applyToSlot, operatorHomeKey, type ApplicationStatus, type ApplyInput, type SlotDetail } from './api';
import { Celebration } from './Celebration';
import { useKeyboardReveal } from './keyboard';
import { CheckRow, DropIcon, FeeChip, SectionTitle, SlotStatusChip, errorText, feeText, fieldErrorsOf, shareText, whenLine } from './ui';

/** 유형별로 실제 운영에 필요한 준비 사항(웹의 ApplyForm과 같은 내용) */
const READINESS: Record<ContentTypeKey, string[]> = {
  GOODS: ['계속 판매하려면 사업자등록이 필요해요', '카드·간편결제 수단'],
  FOOD: ['영업신고증 또는 공유주방 사용계약', '건강진단결과서(보건증)'],
  CLASS: ['재료와 정원', '화기·칼 등 도구의 안전 수칙'],
  EXPERIENCE: ['대기 줄 안내 방법', '전기가 필요하면 자리의 설비 확인'],
  TOUR: ['정원과 안전 책임자', '코스와 해산 장소'],
  PERFORMANCE: ['거점의 소음 규칙에 맞는 음량', '앰프·전기 사용 여부'],
  EXHIBITION: ['설치물 고정 방법', '설치와 철수 시간'],
};

const FIELD_NAME: Record<string, string> = {
  contentType: '콘텐츠 유형',
  title: '콘텐츠 이름',
  intro: '소개',
  plan: '운영 계획',
  targetAges: '추천 연령대',
  portfolioUrl: '포트폴리오 링크',
  agreeRules: '운영 규칙 동의',
};
const REQUIRED = '필수 항목이에요.';
/** 아래에 붙은 버튼이 차지하는 높이(버튼 54 + 아래 여백 + 틈) */
const FOOTER_SPACE = 120;
/** 이미 지원한 자리에서 지원서 상태별로 보여 줄 말. 같은 자리에는 한 번만 지원할 수 있다(취소한 뒤에도) */
const APPLIED_TEXT: Record<ApplicationStatus, { title: string; body: string }> = {
  SUBMITTED: { title: '이미 지원한 자리예요.', body: '진행 상황은 홈에서 볼 수 있어요.' },
  ACCEPTED: { title: '수락된 자리예요.', body: '일정은 홈에서 볼 수 있어요.' },
  REJECTED: { title: '이미 지원한 자리예요.', body: '이번에는 함께하지 못했어요.' },
  WITHDRAWN: { title: '지원을 취소한 자리예요.', body: '취소한 자리에는 다시 지원할 수 없어요.' },
};

export function SlotDetailView({ data, slotId }: { data: SlotDetail; slotId: string }) {
  const { slot, place, terms, viewer, myApplication, attendance } = data;
  const router = useRouter();
  const goHome = useGoHome();
  const qc = useQueryClient();
  const { user } = useAuth();
  /** 출석을 남긴 뒤 이 화면과 홈을 다시 받는다 */
  const refreshSlot = async () => {
    await Promise.all([qc.invalidateQueries({ queryKey: ['slot', slotId] }), qc.invalidateQueries({ queryKey: operatorHomeKey })]);
  };

  const types = slot.allowedTypesEnabled;
  const [form, setForm] = useState<ApplyInput>(() => ({
    contentType: types.length === 1 ? types[0] : '',
    title: '',
    intro: '',
    plan: '',
    portfolioUrl: viewer.portfolioUrl ?? '',
    targetAges: [],
    agreeRules: false,
  }));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const kb = useKeyboardReveal(FOOTER_SPACE);

  const patch = (p: Partial<ApplyInput>) => {
    setForm((f) => ({ ...f, ...p }));
    // 고친 칸의 오류는 지운다
    setErrors((e) => {
      const keys = Object.keys(p).filter((k) => e[k]);
      if (!keys.length) return e;
      const next = { ...e };
      for (const k of keys) delete next[k];
      return next;
    });
  };

  // 지원하기 영역에 무엇을 보일지: 웹과 같은 순서로 가른다
  const mode: 'applied' | 'login' | 'profile' | 'blocked' | 'form' = myApplication
    ? 'applied'
    : !viewer.loggedIn || !user
      ? 'login'
      : user.role === 'OPERATOR' && !viewer.hasProfile
        ? 'profile'
        : !data.canApply
          ? 'blocked'
          : 'form';

  const fail = (message: string, fieldErrors: Record<string, string>) => {
    setErrors(fieldErrors);
    const names = Object.keys(fieldErrors)
      .map((k) => FIELD_NAME[k])
      .filter(Boolean);
    const text = names.length ? `${message} (${names.join(', ')})` : message;
    setFailure(text);
    AccessibilityInfo.announceForAccessibility(text);
  };

  const submit = async () => {
    if (busy) return;
    // 빈 칸은 보내기 전에 알려 준다. 길이와 형식은 서버가 확인한다
    const missing: Record<string, string> = {};
    if (!form.contentType) missing.contentType = '콘텐츠 유형을 골라 주세요.';
    if (!form.title.trim()) missing.title = REQUIRED;
    if (!form.intro.trim()) missing.intro = REQUIRED;
    if (!form.plan.trim()) missing.plan = REQUIRED;
    if (!form.agreeRules) missing.agreeRules = '운영 규칙에 동의해야 지원할 수 있어요.';
    if (Object.keys(missing).length) return fail('입력한 내용을 다시 확인해 주세요.', missing);

    setBusy(true);
    setFailure(null);
    setErrors({});
    try {
      await applyToSlot(slotId, form);
      setDone(true);
      void qc.invalidateQueries({ queryKey: ['slot', slotId] });
      void qc.invalidateQueries({ queryKey: ['slots'] });
      void qc.invalidateQueries({ queryKey: operatorHomeKey });
    } catch (e) {
      fail(errorText(e, '지원서를 보내지 못했어요.'), fieldErrorsOf(e));
    } finally {
      setBusy(false);
    }
  };

  if (done) {
    return <Celebration title="지원서를 보냈어요!" body="결과가 나오면 알림으로 알려 줄게요." actionLabel="홈에서 보기" onDone={() => goHome()} />;
  }

  const footer =
    mode === 'form' ? (
      <Button title="지원서 보내기" loading={busy} onPress={submit} />
    ) : mode === 'login' ? (
      <Button title="로그인하고 지원하기" onPress={() => router.push('/login')} />
    ) : mode === 'profile' ? (
      <Button title="프로필 만들기" onPress={() => router.push('/operator/profile' as Href)} />
    ) : undefined;

  return (
    <Screen title={place.name} subtitle={`${PLACE_CATEGORY_LABEL[place.category] ?? ''} · ${slot.title}`} backLabel="자리 찾기" footer={footer} scrollProps={kb.scrollProps}>
      <View style={styles.chips}>
        <SlotStatusChip status={slot.status} />
        <FeeChip slot={slot} />
        {slot.sample ? <SampleBadge /> : null}
      </View>
      {slot.sample ? (
        <Notice tone="sample" style={styles.sampleNote}>
          예시 슬롯이에요. 실제 모집이 아니에요.
        </Notice>
      ) : null}

      <Card style={styles.card}>
        <View style={styles.lead}>
          <Icon name="clock" size={18} color="lamp500" />
          <Text variant="lead" weight="bold" tabular color="night700" style={styles.flex}>
            {whenLine(slot)}
          </Text>
        </View>
        <View style={[styles.lead, styles.leadTop]}>
          <Icon name="pin" size={18} color="lamp500" />
          <View style={styles.flex}>
            <Text variant="lead" weight="semibold">
              {place.name}
            </Text>
            <Text variant="label" color="ink600">
              {place.address}
            </Text>
          </View>
        </View>
        <View style={styles.dividerGap}>
          <Divider />
        </View>

        <Row label="자리">
          <Text weight="semibold">{PLACE_CATEGORY_LABEL[place.category] ?? ''}</Text>
          {place.permitBasis ? (
            <View style={styles.permit}>
              <Text variant="label" color="ink600" style={styles.permitText}>
                운영 근거: {place.permitBasis}
              </Text>
              <Chip label={place.permitVerified ? '서류 확인됨' : '서류 확인 전'} tone={place.permitVerified ? 'success' : 'default'} />
            </View>
          ) : null}
        </Row>
        <Row label="비용">
          <Text weight="semibold" tabular>
            {feeText(slot)}
          </Text>
          {slot.feeType === 'REVENUE_SHARE' ? (
            <Text variant="label" color="ink600">
              {shareText(slot)}. 매출이 없으면 내지 않아요.
            </Text>
          ) : null}
        </Row>
        <View style={styles.pair}>
          <Row label="면적" half>
            <Text weight="semibold" tabular>
              {slot.areaSqm}㎡
            </Text>
          </Row>
          <Row label="전기" half>
            <View style={styles.inline}>
              <Icon name="bolt" size={15} color={slot.hasPower ? 'lamp500' : 'ink300'} />
              <Text weight="semibold">{slot.hasPower ? '사용 가능' : '없음'}</Text>
            </View>
          </Row>
          <Row label="수도" half>
            <View style={styles.inline}>
              <DropIcon size={15} color={slot.hasWater ? 'night700' : 'ink300'} />
              <Text weight="semibold">{slot.hasWater ? '사용 가능' : '없음'}</Text>
            </View>
          </Row>
        </View>
        <Row label="허용 콘텐츠">
          <View style={styles.wrap}>
            {slot.allowedTypes.map((t) => (
              <Chip key={t} label={`${CONTENT_TYPE_LABEL[t]}${types.includes(t) ? '' : ' (준비 중)'}`} />
            ))}
          </View>
        </Row>
        <Row label="모집 마감">
          <Text weight="semibold" tabular>
            {formatKstDateTime(new Date(slot.applyDeadline))} · 지금까지 {slot.applicantCount}건 지원
          </Text>
        </Row>
        {slot.rainPlan ? (
          <Row label="비·눈이 올 때">
            <Text weight="semibold">{RAIN_PLAN_LABEL[slot.rainPlan]}</Text>
          </Row>
        ) : null}
        {slot.note ? (
          <>
            <View style={styles.dividerGap}>
              <Divider />
            </View>
            <Text color="ink800">{slot.note}</Text>
          </>
        ) : null}
      </Card>

      {/* 확정된 내 일정: 날씨 경고, 출석(참석 확인·도착 확인), 현장 비상 연락처 */}
      {data.weatherAlert ? <WeatherAlertBanner alert={data.weatherAlert} rainPlan={slot.rainPlan} style={styles.safety} /> : null}
      {attendance ? (
        <>
          <SectionTitle title="출석" style={styles.section} />
          <Card>
            {ATTENDANCE_TEXT[attendance.state] ? <Text weight="semibold">{ATTENDANCE_TEXT[attendance.state]}</Text> : <Text color="ink700">시작 24시간 전부터 참석 확인을 받아요.</Text>}
            <AttendanceAction slotId={slotId} attendance={attendance} onDone={refreshSlot} style={styles.attend} />
            {attendance.emergencyContact ? <EmergencyContact contact={attendance.emergencyContact} style={styles.attend} /> : null}
          </Card>
        </>
      ) : null}

      <SectionTitle title="운영 규칙" style={styles.section} />
      <Card>
        <RulesText text={terms.rulesText} />
        {terms.extraTerms ? (
          <>
            <Text weight="bold" style={styles.extraTitle}>
              보증금·파손 책임 약관
            </Text>
            <Text color="ink800">{terms.extraTerms}</Text>
          </>
        ) : null}
      </Card>

      <SectionTitle title="지원하기" style={styles.section} />
      {mode === 'applied' ? (
        <Card>
          <Text weight="semibold">{APPLIED_TEXT[myApplication?.status ?? 'SUBMITTED'].title}</Text>
          <Text variant="label" color="ink600" style={styles.appliedSub}>
            {myApplication?.title} · {APPLIED_TEXT[myApplication?.status ?? 'SUBMITTED'].body}
          </Text>
          <Button small variant="secondary" title="홈에서 보기" onPress={() => goHome()} style={styles.appliedButton} />
        </Card>
      ) : mode === 'login' ? (
        <Card>
          <YachiSays size={64}>로그인하면 바로 지원할 수 있어!</YachiSays>
          <Button small variant="secondary" title="셀러로 가입" onPress={() => router.push('/signup' as Href)} style={styles.appliedButton} />
        </Card>
      ) : mode === 'profile' ? (
        <Card>
          <YachiSays size={64}>프로필부터 만들어 줘!</YachiSays>
        </Card>
      ) : mode === 'blocked' ? (
        <Notice tone="warn">{data.cannotApplyReason ?? '지금은 지원할 수 없어요.'}</Notice>
      ) : (
        <View style={styles.form}>
          <View>
            <FieldLabel>콘텐츠 유형</FieldLabel>
            <View style={styles.wrap} accessibilityRole="radiogroup" accessibilityLabel="콘텐츠 유형">
              {types.map((t) => (
                <Chip
                  key={t}
                  label={CONTENT_TYPE_LABEL[t]}
                  icon={<TypeIcon type={t} size={18} color={form.contentType === t ? 'surface' : 'ink800'} />}
                  selected={form.contentType === t}
                  onPress={() => patch({ contentType: t })}
                />
              ))}
            </View>
            <FieldError>{errors.contentType}</FieldError>
          </View>

          {form.contentType ? (
            <View style={styles.well} accessible accessibilityLabel={`준비할 것: ${READINESS[form.contentType].join(', ')}`}>
              <Text variant="label" weight="bold">
                준비할 것
              </Text>
              {READINESS[form.contentType].map((line) => (
                <View key={line} style={styles.bullet}>
                  <View style={styles.dot} />
                  <Text variant="label" color="ink700" style={styles.flex}>
                    {line}
                  </Text>
                </View>
              ))}
            </View>
          ) : null}

          <TextField
            onFocus={kb.onFocus}
            label="콘텐츠 이름"
            hint="시민 화면에 보여요."
            placeholder="예: 어쿠스틱 듀오 라이브"
            value={form.title}
            onChangeText={(title) => patch({ title })}
            error={errors.title}
            maxLength={40}
            returnKeyType="next"
          />
          <TextField onFocus={kb.onFocus} label="소개" hint="시민에게 보여요. 10자 이상" value={form.intro} onChangeText={(intro) => patch({ intro })} error={errors.intro} maxLength={500} multiline />
          <TextField
            onFocus={kb.onFocus}
            label="운영 계획"
            hint="회차·설비·설치 방법. 호스트만 봐요."
            value={form.plan}
            onChangeText={(plan) => patch({ plan })}
            error={errors.plan}
            maxLength={1000}
            multiline
          />

          <View>
            <FieldLabel>추천 연령대</FieldLabel>
            <View style={styles.wrap}>
              {AGE_BANDS.map((a) => {
                const on = form.targetAges.includes(a.key);
                return (
                  <Chip
                    key={a.key}
                    label={a.label}
                    selected={on}
                    onPress={() => patch({ targetAges: on ? form.targetAges.filter((k) => k !== a.key) : ([...form.targetAges, a.key] as AgeBandKey[]) })}
                  />
                );
              })}
            </View>
            {errors.targetAges ? (
              <FieldError>{errors.targetAges}</FieldError>
            ) : (
              <Text variant="label" color="ink600" style={styles.below}>
                고르지 않으면 전 연령
              </Text>
            )}
          </View>

          <TextField
            onFocus={kb.onFocus}
            label="포트폴리오 링크"
            hint="선택"
            placeholder="https://"
            value={form.portfolioUrl}
            onChangeText={(portfolioUrl) => patch({ portfolioUrl })}
            error={errors.portfolioUrl}
            keyboardType="url"
            autoCapitalize="none"
            autoCorrect={false}
            maxLength={300}
          />

          <View style={[styles.agree, !!errors.agreeRules && styles.agreeInvalid]}>
            <CheckRow
              checked={form.agreeRules}
              onChange={(agreeRules) => patch({ agreeRules })}
              error={!!errors.agreeRules}
              label={`위의 운영 규칙${terms.extraTerms ? '과 약관' : ''}을 읽었고 지키겠습니다.`}
              desc="동의가 기록돼요."
            />
            <FieldError>{errors.agreeRules}</FieldError>
          </View>

          {failure ? <Notice tone="warn">{failure}</Notice> : null}
        </View>
      )}
    </Screen>
  );
}

/** "소음: …\n마감 시간: …" 형태의 원문을 줄마다 이름과 내용으로 나눠 적는다. 이 글이 동의 기록으로 남는다. */
function RulesText({ text }: { text: string }) {
  const lines = text.split('\n').filter((l) => l.trim());
  return (
    <View style={styles.rules}>
      {lines.map((line, i) => {
        const at = line.indexOf(': ');
        const head = at > 0 && at <= 12 ? line.slice(0, at) : null;
        return (
          <View key={i}>
            {head ? (
              <Text variant="label" weight="bold" color="ink700">
                {head}
              </Text>
            ) : null}
            <Text color="ink800">{head ? line.slice(at + 2) : line}</Text>
          </View>
        );
      })}
    </View>
  );
}

function Row({ label, half, children }: { label: string; half?: boolean; children: ReactNode }) {
  return (
    <View style={[styles.row, half && styles.half]}>
      <Text variant="label" color="ink600">
        {label}
      </Text>
      {children}
    </View>
  );
}

function FieldLabel({ children }: { children: string }) {
  return (
    <Text variant="label" weight="semibold" color="ink700" style={styles.fieldLabel}>
      {children}
    </Text>
  );
}

function FieldError({ children }: { children?: string }) {
  if (!children) return null;
  return (
    <Text variant="label" weight="semibold" color="danger" style={styles.below} accessibilityLiveRegion="polite">
      {children}
    </Text>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6, marginTop: -8 },
  sampleNote: { marginTop: 12 },
  card: { marginTop: 12 },
  lead: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  leadTop: { marginTop: 10 },
  dividerGap: { marginVertical: 14 },
  row: { gap: 2, marginBottom: 12 },
  pair: { flexDirection: 'row', flexWrap: 'wrap' },
  half: { flexBasis: '33%', flexGrow: 1 },
  inline: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  permit: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6, marginTop: 2 },
  permitText: { flexShrink: 1 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  section: { marginTop: 28 },
  safety: { marginTop: 12 },
  attend: { marginTop: 12 },
  rules: { gap: 12 },
  extraTitle: { marginTop: 16, marginBottom: 4 },
  appliedSub: { marginTop: 2 },
  appliedButton: { marginTop: 14 },
  form: { gap: 20 },
  fieldLabel: { marginBottom: 8 },
  below: { marginTop: 6 },
  well: { backgroundColor: tint(0.06), borderRadius: radius.lg, paddingHorizontal: 16, paddingVertical: 12, gap: 4 },
  bullet: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  dot: { width: 4, height: 4, borderRadius: 2, backgroundColor: colors.ink600, marginTop: 8 },
  agree: { backgroundColor: tint(0.06), borderRadius: radius.lg, paddingHorizontal: 16, paddingVertical: 6, borderWidth: 1.5, borderColor: 'transparent' },
  agreeInvalid: { borderColor: colors.danger, paddingBottom: 12 },
});
