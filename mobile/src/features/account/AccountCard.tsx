// 로그인한 계정과 로그아웃. 셀러·호스트의 내 정보 탭과 운영자 화면의 위쪽에 둔다.
// 이름, 소속(있으면), 이메일, 역할, 예시 계정 표시, 승인 대기 안내를 보여 준다.
import { StyleSheet, View } from 'react-native';
import { useAuth } from '@/auth/AuthProvider';
import { Button, Card, Chip, Notice, SampleBadge, Text } from '@/components';
import { useT } from '@/i18n';

export function AccountCard() {
  const t = useT();
  const { user, signOut } = useAuth();
  if (!user) return null;
  return (
    <Card>
      <Text variant="lead" weight="semibold" numberOfLines={1}>
        {user.name}
      </Text>
      {user.organization ? (
        <Text variant="body" color="ink700" numberOfLines={2}>
          {user.organization}
        </Text>
      ) : null}
      {user.email && user.email !== user.name ? (
        <Text variant="label" color="ink600" numberOfLines={1}>
          {user.email}
        </Text>
      ) : null}
      <View style={styles.tags}>
        <Chip label={t(`m.role.${user.role}`)} />
        {user.isSample ? <SampleBadge label={t('m.login.demo.badge')} /> : null}
      </View>
      {user.status === 'PENDING' ? <Notice style={styles.pending}>{t('m.me.pending')}</Notice> : null}
      <Button small variant="secondary" title={t('m.me.signOut')} onPress={() => void signOut()} style={styles.button} />
    </Card>
  );
}

const styles = StyleSheet.create({
  tags: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 10 },
  pending: { marginTop: 12 },
  button: { marginTop: 16 },
});
