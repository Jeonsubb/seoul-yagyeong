// 셀러 프로필(탭 밖): 활동명, 소개, 콘텐츠 유형, 주 활동 지역, 포트폴리오(PUT /operator/profile)와 서류 확인 두 가지.
// 셀러의 내 정보 탭(프로필·서류)과 홈의 프로필 카드, 자리 상세에서 연다.
// 프로필이 있어야 자리에 지원할 수 있다. 서류 확인은 프로필을 만든 뒤에 보인다(웹과 같다).
import { CONTENT_TYPES, type ContentTypeKey } from '@shared/domain/content-types';
import { DISTRICTS } from '@shared/districts';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { AccessibilityInfo, ActivityIndicator, StyleSheet, View } from 'react-native';
import { useAuth } from '@/auth/AuthProvider';
import { Button, Card, Divider, Notice, Screen, Text, TextField, YachiSays } from '@/components';
import { fetchMeData, meKey, metaQuery, operatorHomeKey, saveProfile, type MeData, type ProfileInput } from '@/features/operator/api';
import { useKeyboardReveal } from '@/features/operator/keyboard';
import { SelectField } from '@/features/operator/pickers';
import { CheckRow, LoadError, SectionTitle, errorText, fieldErrorsOf } from '@/features/operator/ui';
import { VerificationCard } from '@/features/operator/VerificationCard';
import { colors } from '@/theme';

const REGION_OPTIONS = [{ value: '', label: '정하지 않음' }, ...DISTRICTS.map((d) => ({ value: d as string, label: d as string }))];
const FIELD_NAME: Record<string, string> = { displayName: '활동명', bio: '소개', contentTypes: '콘텐츠 유형', region: '주 활동 지역', portfolioUrl: '포트폴리오 링크' };
const DEFAULT_MAX_BYTES = 5 * 1024 * 1024;

export default function OperatorProfileRoute() {
  const { user } = useAuth();
  const me = useQuery({ queryKey: meKey, queryFn: ({ signal }) => fetchMeData(signal), enabled: user?.role === 'OPERATOR' });

  if (!user || user.role !== 'OPERATOR') {
    return (
      <Screen title="셀러 프로필" backLabel="뒤로">
        <Notice tone="warn">{user ? '셀러 계정으로만 쓸 수 있어요.' : '로그인이 필요해요.'}</Notice>
      </Screen>
    );
  }
  if (me.data) return <ProfileForm key={me.data.user.id} me={me.data} refetch={() => me.refetch()} />;
  return (
    <Screen title="셀러 프로필" backLabel="뒤로">
      {me.isError ? (
        <Card>
          <LoadError error={me.error} onRetry={() => void me.refetch()} />
        </Card>
      ) : (
        <View style={styles.loading} accessibilityLabel="불러오는 중">
          <ActivityIndicator color={colors.night700} />
        </View>
      )}
    </Screen>
  );
}

function ProfileForm({ me, refetch }: { me: MeData; refetch: () => Promise<unknown> }) {
  const router = useRouter();
  const qc = useQueryClient();
  const { welcome } = useLocalSearchParams<{ welcome?: string }>();
  const meta = useQuery(metaQuery);
  const existing = me.operatorProfile;
  const foodEnabled = meta.data?.flags.foodContent ?? true;

  const [form, setForm] = useState<ProfileInput>(() => ({
    displayName: existing?.displayName ?? '',
    bio: existing?.bio ?? '',
    contentTypes: existing?.contentTypes ?? [],
    region: existing?.region ?? '',
    portfolioUrl: existing?.portfolioUrl ?? '',
  }));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const kb = useKeyboardReveal(120);

  const patch = (p: Partial<ProfileInput>) => {
    setForm((f) => ({ ...f, ...p }));
    setSaved(false);
    setErrors((e) => {
      const keys = Object.keys(p).filter((k) => e[k]);
      if (!keys.length) return e;
      const next = { ...e };
      for (const k of keys) delete next[k];
      return next;
    });
  };
  const toggleType = (key: ContentTypeKey, on: boolean) => patch({ contentTypes: on ? [...form.contentTypes, key] : form.contentTypes.filter((k) => k !== key) });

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
    const missing: Record<string, string> = {};
    if (!form.displayName.trim()) missing.displayName = '필수 항목이에요.';
    if (!form.bio.trim()) missing.bio = '필수 항목이에요.';
    if (form.contentTypes.length === 0) missing.contentTypes = '하나 이상 골라 주세요.';
    if (Object.keys(missing).length) return fail('입력한 내용을 다시 확인해 주세요.', missing);

    setBusy(true);
    setFailure(null);
    setErrors({});
    try {
      await saveProfile(form);
      void qc.invalidateQueries({ queryKey: operatorHomeKey });
      void qc.invalidateQueries({ queryKey: ['slot'] });
      if (!existing) {
        // 처음 만들었으면 바로 지원하러 간다: 가입 직후면 자리 찾기 탭으로, 자리 상세에서 왔으면 그 자리로 돌아간다
        void qc.invalidateQueries({ queryKey: meKey });
        if (welcome || !router.canGoBack()) router.dismissTo('/(seller)/slots');
        else router.back();
        return;
      }
      await refetch();
      setSaved(true);
      AccessibilityInfo.announceForAccessibility('프로필을 저장했어요.');
    } catch (e) {
      fail(errorText(e, '프로필을 저장하지 못했어요.'), fieldErrorsOf(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen title={existing ? '프로필 수정' : '프로필 만들기'} backLabel="뒤로" footer={<Button title="프로필 저장" loading={busy} onPress={submit} />} scrollProps={kb.scrollProps}>
      {welcome ? (
        <YachiSays expression="excited" style={styles.welcome}>
          가입 완료! 프로필만 만들면 바로 자리에 지원할 수 있어.
        </YachiSays>
      ) : null}

      <View style={styles.form}>
        <TextField onFocus={kb.onFocus} label="활동명" hint="시민 화면에 보여요." value={form.displayName} onChangeText={(displayName) => patch({ displayName })} error={errors.displayName} maxLength={30} returnKeyType="next" />
        <TextField onFocus={kb.onFocus} label="소개" hint="10자 이상" value={form.bio} onChangeText={(bio) => patch({ bio })} error={errors.bio} maxLength={500} multiline />

        <View>
          <Text variant="label" weight="semibold" color="ink700" style={styles.label}>
            할 수 있는 콘텐츠 유형
          </Text>
          <View style={styles.types}>
            {CONTENT_TYPES.map((c) => {
              const off = c.key === 'FOOD' && !foodEnabled;
              return (
                <CheckRow
                  key={c.key}
                  boxed
                  checked={form.contentTypes.includes(c.key)}
                  onChange={(on) => toggleType(c.key, on)}
                  label={off ? `${c.label} (준비 중)` : c.label}
                  desc={c.desc}
                  disabled={off}
                />
              );
            })}
          </View>
          {errors.contentTypes ? (
            <Text variant="label" weight="semibold" color="danger" style={styles.below} accessibilityLiveRegion="polite">
              {errors.contentTypes}
            </Text>
          ) : null}
        </View>

        <SelectField label="주 활동 지역" value={form.region} options={REGION_OPTIONS} onChange={(region) => patch({ region })} error={errors.region} />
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
        {failure ? <Notice tone="warn">{failure}</Notice> : null}
        {saved ? <Notice>프로필을 저장했어요.</Notice> : null}
      </View>

      {existing ? (
        <View style={styles.docs}>
          <SectionTitle title="서류 확인" />
          <Card>
            <VerificationCard kind="OPERATOR_BUSINESS" current={me.verifications.OPERATOR_BUSINESS ?? null} maxBytes={meta.data?.upload.maxBytes ?? DEFAULT_MAX_BYTES} onUploaded={refetch} />
            <View style={styles.docDivider}>
              <Divider />
            </View>
            <VerificationCard kind="OPERATOR_FOOD" current={me.verifications.OPERATOR_FOOD ?? null} maxBytes={meta.data?.upload.maxBytes ?? DEFAULT_MAX_BYTES} onUploaded={refetch} />
          </Card>
        </View>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  loading: { paddingVertical: 80, alignItems: 'center' },
  welcome: { marginBottom: 20 },
  form: { gap: 20 },
  label: { marginBottom: 8 },
  types: { gap: 8 },
  below: { marginTop: 6 },
  docs: { marginTop: 32 },
  docDivider: { marginVertical: 20 },
});
