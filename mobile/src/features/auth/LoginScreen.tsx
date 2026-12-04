// 로그인(POST /auth/login). 탭 밖의 /login이 쓴다. 시민의 더보기, 오늘 밤의 함께하기, 일하는 화면의 로그인 안내에서 연다.
// - 서버가 준 문장과 칸별 오류를 그대로 보여 준다. 서버에 닿지 못했으면 그 사정을 알려 준다.
// - 예시 계정으로 바로 체험하는 버튼을 둔다(시드 데이터의 시연용 계정이고, 비밀번호는 공개된 값이다).
// - 로그인하면 뿌리 _layout.tsx가 그 역할의 탭으로 바꾼다. 화면을 어디로 옮길지는 onSignedIn이 정한다.
// 문구는 웹과 같이 한국어뿐이다.
import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { AccessibilityInfo, StyleSheet, View } from 'react-native';
import type { SessionUser } from '@/api/auth';
import { isApiError } from '@/api/client';
import { useAuth } from '@/auth/AuthProvider';
import { Button, Card, Notice, SampleBadge, Screen, Text, TextField } from '@/components';
import { useKeyboardReveal } from '@/features/operator/keyboard';

/** 시연용 예시 계정(시드 데이터). 실제 사용자가 아니다 */
const DEMO_PASSWORD = 'yagyeong1234';
const DEMO = [
  { key: 'operator', label: '셀러로 체험', email: 'operator@yagyeong.example' },
  { key: 'manager', label: '호스트로 체험', email: 'manager@yagyeong.example' },
] as const;

interface Failure {
  message: string | null;
  fieldErrors: Record<string, string>;
}

function failureOf(e: unknown): Failure {
  if (isApiError(e)) {
    if (e.isOffline) return { message: '서버에 연결할 수 없어요. 잠시 뒤에 다시 시도해 주세요.', fieldErrors: {} };
    if (e.hasServerMessage) return { message: e.message, fieldErrors: e.fieldErrors ?? {} };
    return { message: `로그인하지 못했어요. 잠시 뒤에 다시 시도해 주세요.${e.status ? ` (HTTP ${e.status})` : ''}`, fieldErrors: {} };
  }
  return { message: '로그인하지 못했어요. 잠시 뒤에 다시 시도해 주세요.', fieldErrors: {} };
}

export interface LoginScreenProps {
  /** 뒤로 가기 바에 적을 이름 */
  backLabel: string;
  /** 로그인한 계정을 받는다. 그 역할의 첫 화면(auth/roles.ts의 ROLE_HOME)을 고를 때 쓴다 */
  onSignedIn?: (user: SessionUser) => void;
}

export function LoginScreen({ backLabel, onSignedIn }: LoginScreenProps) {
  const router = useRouter();
  const { signIn } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  /** 지금 로그인 중인 버튼: 'form' 또는 예시 계정의 key */
  const [busy, setBusy] = useState<string | null>(null);
  const [failure, setFailure] = useState<Failure | null>(null);
  const kb = useKeyboardReveal(120);

  async function submit(who: string, id: string, pw: string) {
    if (busy) return;
    if (who === 'form') {
      const missing: Record<string, string> = {};
      if (!id.trim()) missing.email = '필수 항목이에요.';
      if (!pw) missing.password = '필수 항목이에요.';
      if (Object.keys(missing).length) {
        setFailure({ message: null, fieldErrors: missing });
        return;
      }
    }
    setBusy(who);
    setFailure(null);
    try {
      const user = await signIn(id, pw);
      onSignedIn?.(user);
    } catch (e) {
      const f = failureOf(e);
      setFailure(f);
      if (f.message) AccessibilityInfo.announceForAccessibility(f.message);
    } finally {
      setBusy(null);
    }
  }

  const clear = (field: 'email' | 'password') =>
    setFailure((f) => {
      if (!f?.fieldErrors[field]) return f;
      const fieldErrors = { ...f.fieldErrors };
      delete fieldErrors[field];
      return { ...f, fieldErrors };
    });

  const loginButton = <Button title="로그인" loading={busy === 'form'} disabled={busy !== null && busy !== 'form'} onPress={() => submit('form', email, password)} />;
  // 가입 화면은 로그인 화면을 대신한다(뒤로 가면 로그인 전의 화면으로 돌아간다)
  const openSignup = () => router.replace('/signup' as Href);

  return (
    <Screen title="로그인" subtitle="둘러보기는 로그인 없이 돼요." backLabel={backLabel} disclaimer={false} footer={loginButton} scrollProps={kb.scrollProps}>
      <View style={styles.form}>
        <TextField
          onFocus={kb.onFocus}
          label="이메일"
          value={email}
          onChangeText={(v) => {
            setEmail(v);
            clear('email');
          }}
          error={failure?.fieldErrors.email}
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
          value={password}
          onChangeText={(v) => {
            setPassword(v);
            clear('password');
          }}
          error={failure?.fieldErrors.password}
          secureTextEntry
          textContentType="password"
          autoComplete="current-password"
          returnKeyType="go"
          onSubmitEditing={() => submit('form', email, password)}
        />
        {failure?.message ? <Notice tone="warn">{failure.message}</Notice> : null}
      </View>

      <Card style={styles.demo}>
        <View style={styles.demoTitle}>
          <Text weight="semibold" color="ink800">
            바로 체험하기
          </Text>
          <SampleBadge label="예시 계정" />
        </View>
        <Text variant="label" color="ink600">
          시연용 예시 계정이에요. 실제 사용자가 아니에요.
        </Text>
        <View style={styles.demoButtons}>
          {DEMO.map((d) => (
            <Button
              key={d.key}
              small
              variant="secondary"
              title={d.label}
              accessibilityLabel={`${d.label}, 예시 계정으로 로그인`}
              loading={busy === d.key}
              disabled={busy !== null && busy !== d.key}
              onPress={() => submit(d.key, d.email, DEMO_PASSWORD)}
            />
          ))}
        </View>
      </Card>

      <View style={styles.signup}>
        <Text color="ink600">처음이신가요?</Text>
        <Button small variant="ghost" block={false} title="가입하기" onPress={openSignup} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  form: { gap: 16 },
  demo: { marginTop: 24 },
  demoTitle: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 2 },
  demoButtons: { gap: 8, marginTop: 14 },
  signup: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginTop: 12 },
});
