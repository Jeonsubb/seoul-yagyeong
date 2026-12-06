// 가입(POST /auth/signup). 역할을 고르고 이름·이메일·비밀번호를 적는다. 가입하면 바로 로그인된다.
// - 셀러(OPERATOR): 곧바로 쓸 수 있다. 이어서 프로필을 만들어야 지원할 수 있어서 프로필 화면으로 보낸다.
// - 호스트(VENUE_MANAGER): 운영자(ADMIN)의 승인을 기다리는 계정(PENDING)으로 만들어진다. 고를 때와 가입한 뒤에 그 사실을 알려 준다.
// 가입하면 로그인되므로 뿌리 _layout.tsx가 시민 탭을 닫고 그 역할의 탭을 연다.
// 문구는 웹과 같이 한국어뿐이다.
import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { AccessibilityInfo, Pressable, StyleSheet, View } from 'react-native';
import type { SessionUser } from '@/api/auth';
import { isApiError } from '@/api/client';
import { useAuth } from '@/auth/AuthProvider';
import { appRoleOf, useGoHome } from '@/auth/roles';
import { Button, Notice, Screen, Text, TextField, Yachi, NIGHT, useNightTheme } from '@/components';
import { colors, radius, tint } from '@/theme';
import { useKeyboardReveal } from '@/features/operator/keyboard';
import { dropSession, signup, type SignupInput, type SignupRole } from './api';

const ROLES: { key: SignupRole; label: string; desc: string }[] = [
  { key: 'OPERATOR', label: '셀러', desc: '마켓·음식·클래스·공연을 열어요.' },
  { key: 'VENUE_MANAGER', label: '호스트', desc: '상인회·자치구 담당자. 승인 후 이용해요.' },
];
const FIELD_NAME: Record<string, string> = { role: '역할', name: '이름', organization: '상인회·기관 이름', email: '이메일', password: '비밀번호' };
const REQUIRED = '필수 항목이에요.';

export function SignupScreen() {
  // 화면 틀(Screen)의 바깥이라 밤 여부를 시간으로 직접 본다
  const night = useNightTheme();
  const router = useRouter();
  const { signIn } = useAuth();
  const goHome = useGoHome();
  const [form, setForm] = useState<SignupInput>({ role: 'OPERATOR', name: '', organization: '', email: '', password: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const kb = useKeyboardReveal(120);
  /** 가입을 마친 호스트(승인 대기 안내를 보여 준다) */
  const [pendingUser, setPendingUser] = useState<SessionUser | null>(null);

  const patch = (p: Partial<SignupInput>) => {
    setForm((f) => ({ ...f, ...p }));
    setErrors((e) => {
      const keys = Object.keys(p).filter((k) => e[k]);
      if (!keys.length) return e;
      const next = { ...e };
      for (const k of keys) delete next[k];
      return next;
    });
  };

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
    // 빈 칸은 보내기 전에 알려 준다. 형식과 길이, 이미 가입된 이메일은 서버가 확인한다
    const missing: Record<string, string> = {};
    if (!form.name.trim()) missing.name = REQUIRED;
    if (form.role === 'VENUE_MANAGER' && !form.organization.trim()) missing.organization = REQUIRED;
    if (!form.email.trim()) missing.email = REQUIRED;
    if (!form.password) missing.password = REQUIRED;
    if (Object.keys(missing).length) return fail('입력한 내용을 다시 확인해 주세요.', missing);

    setBusy(true);
    setFailure(null);
    setErrors({});
    let created: SessionUser;
    try {
      const res = await signup(form);
      created = res.user;
      // 로그인 상태는 AuthProvider가 signIn으로만 만든다. 가입 응답의 토큰은 쓰지 않으므로 그 세션은 지운다
      if (res.token) dropSession(res.token).catch(() => undefined);
    } catch (e) {
      setBusy(false);
      if (isApiError(e) && e.isOffline) return fail('서버에 연결할 수 없어요. 잠시 뒤에 다시 시도해 주세요.', {});
      if (isApiError(e) && e.hasServerMessage) return fail(e.message, e.fieldErrors ?? {});
      return fail(`가입하지 못했어요. 잠시 뒤에 다시 시도해 주세요.${isApiError(e) && e.status ? ` (HTTP ${e.status})` : ''}`, {});
    }

    try {
      const user = await signIn(form.email, form.password);
      if (user.status === 'PENDING' || user.role === 'VENUE_MANAGER') setPendingUser(user);
      else router.replace('/operator/profile?welcome=1' as Href);
    } catch {
      // 계정은 만들어졌다. 로그인만 다시 하면 된다
      setFailure(`${created.name}님, 가입은 됐어요. 로그인해 주세요.`);
      router.replace('/login');
    } finally {
      setBusy(false);
    }
  };

  if (pendingUser) {
    return (
      <Screen bar="none" scroll={false} footer={<Button title="홈으로" onPress={() => goHome(appRoleOf(pendingUser))} />}>
        <View style={styles.done}>
          <Yachi expression="guide" size={136} label="안내하는 야치" />
          <Text variant="title" align="center" accessibilityRole="header" style={styles.doneTitle}>
            가입했어요
          </Text>
          <Text variant="lead" color="ink700" align="center">
            {pendingUser.organization ? `${pendingUser.organization} · ` : ''}
            {pendingUser.name}님
          </Text>
          <Notice style={styles.doneNote}>
            <Text weight="bold">승인 대기 중이에요</Text>
            <Text color="ink800">운영자가 확인하면 알림으로 알려 드려요. 그 전에는 둘러볼 수만 있고 자리를 등록할 수 없어요.</Text>
          </Notice>
        </View>
      </Screen>
    );
  }

  return (
    <Screen title="가입하기" backLabel="뒤로" footer={<Button title="가입하기" loading={busy} onPress={submit} />} scrollProps={kb.scrollProps}>
      <View style={styles.form}>
        <View>
          <Text variant="label" weight="semibold" color="ink700" style={styles.label}>
            어떤 역할로 쓰시나요?
          </Text>
          <View accessibilityRole="radiogroup" accessibilityLabel="역할" style={styles.roles}>
            {ROLES.map((r) => {
              const on = form.role === r.key;
              return (
                <Pressable
                  key={r.key}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: on }}
                  accessibilityLabel={`${r.label}, ${r.desc}`}
                  onPress={() => patch({ role: r.key })}
                  style={({ pressed }) => [styles.role, on && (night ? styles.roleOnNight : styles.roleOn), pressed && styles.pressed]}
                >
                  <View style={[styles.radio, on && styles.radioOn]}>{on ? <View style={styles.radioDot} /> : null}</View>
                  <View style={styles.roleText}>
                    <Text variant="lead" weight="semibold">
                      {r.label}
                    </Text>
                    <Text variant="label" color="ink600">
                      {r.desc}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
          </View>
          {errors.role ? (
            <Text variant="label" weight="semibold" color="danger" style={styles.below} accessibilityLiveRegion="polite">
              {errors.role}
            </Text>
          ) : null}
        </View>

        {form.role === 'VENUE_MANAGER' ? <Notice>호스트 계정은 가입한 뒤 운영자의 승인을 기다려요. 승인 전에는 둘러볼 수만 있어요.</Notice> : null}

        <TextField onFocus={kb.onFocus} label="이름" value={form.name} onChangeText={(name) => patch({ name })} error={errors.name} maxLength={30} textContentType="name" autoComplete="name" returnKeyType="next" />
        {form.role === 'VENUE_MANAGER' ? (
          <TextField
            onFocus={kb.onFocus}
            label="상인회·기관 이름"
            hint="승인 심사에 쓰여요."
            value={form.organization}
            onChangeText={(organization) => patch({ organization })}
            error={errors.organization}
            maxLength={60}
            textContentType="organizationName"
            returnKeyType="next"
          />
        ) : null}
        <TextField
          onFocus={kb.onFocus}
          label="이메일"
          value={form.email}
          onChangeText={(email) => patch({ email })}
          error={errors.email}
          keyboardType="email-address"
          textContentType="username"
          autoComplete="email"
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="next"
        />
        <TextField
          onFocus={kb.onFocus}
          label="비밀번호"
          hint="8자 이상, 영문자와 숫자 포함"
          value={form.password}
          onChangeText={(password) => patch({ password })}
          error={errors.password}
          secureTextEntry
          textContentType="newPassword"
          autoComplete="new-password"
          returnKeyType="done"
        />
        {failure ? <Notice tone="warn">{failure}</Notice> : null}
      </View>

      <View style={styles.login}>
        <Text color="ink600">이미 계정이 있나요?</Text>
        <Button small variant="ghost" block={false} title="로그인" onPress={() => router.replace('/login')} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  form: { gap: 16 },
  label: { marginBottom: 8 },
  below: { marginTop: 6 },
  roles: { gap: 8 },
  role: { minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: tint(0.06), borderRadius: radius.lg, borderWidth: 1.5, borderColor: 'transparent', paddingHorizontal: 16, paddingVertical: 12 },
  roleOn: { backgroundColor: colors.surface, borderColor: colors.night700 },
  roleOnNight: { backgroundColor: NIGHT.raised, borderColor: colors.lamp400 },
  roleText: { flex: 1, gap: 1 },
  radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 1.5, borderColor: colors.ink300, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface },
  radioOn: { borderColor: colors.night900 },
  radioDot: { width: 12, height: 12, borderRadius: 6, backgroundColor: colors.night900 },
  pressed: { opacity: 0.8 },
  login: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginTop: 12 },
  done: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 6, paddingBottom: 40 },
  doneTitle: { marginTop: 12 },
  doneNote: { alignSelf: 'stretch', marginTop: 20, gap: 4 },
});
