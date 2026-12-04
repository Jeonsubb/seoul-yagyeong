// 로그인 화면(탭 밖). 로그인이 필요한 동작에서 router.push('/login')으로 연다.
// 로그인하면 뿌리 _layout.tsx가 시민 탭을 닫고 그 역할의 탭을 연다. 이 화면 아래에 다른 화면(예: 슬롯 상세)이 있으면
// 그 화면으로 돌아가고, 없으면 그 역할의 탭으로 간다.
import { useRouter } from 'expo-router';
import { appRoleOf, useGoHome } from '@/auth/roles';
import { LoginScreen } from '@/features/auth/LoginScreen';

export default function LoginRoute() {
  const router = useRouter();
  const goHome = useGoHome();
  return <LoginScreen backLabel="뒤로" onSignedIn={(user) => (router.canGoBack() ? router.back() : goHome(appRoleOf(user)))} />;
}
