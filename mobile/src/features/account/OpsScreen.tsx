// 운영자(ADMIN)와 공간 제공자(SPACE_PROVIDER)의 화면. 탭 없이 이 화면 하나다.
// 이 역할의 일은 웹에서 한다: 운영자는 운영 웹({서버}/admin), 공간 제공자는 2단계 안내 화면({서버}/provider)을 브라우저로 연다.
// 아래에 계정과 로그아웃, 오늘 밤 둘러보기를 둔다.
import { useState } from 'react';
import { Linking, StyleSheet } from 'react-native';
import { useAuth } from '@/auth/AuthProvider';
import { API_URL } from '@/api/client';
import { Button, Card, Notice, Screen, Text } from '@/components';
import { useT } from '@/i18n';
import { AccountCard } from './AccountCard';
import { BrowseTonightRow } from './BrowseTonightRow';

export function OpsScreen() {
  const t = useT();
  const { user } = useAuth();
  const [failed, setFailed] = useState(false);
  const key = user?.role === 'SPACE_PROVIDER' ? 'provider' : 'admin';
  const url = `${API_URL}/${key}`;

  const open = async () => {
    setFailed(false);
    try {
      await Linking.openURL(url);
    } catch {
      setFailed(true);
    }
  };

  return (
    <Screen title={t(`m.ops.${key}.title`)}>
      <Notice>{t(`m.ops.${key}.body`)}</Notice>
      <Button title={t(`m.ops.${key}.open`)} onPress={() => void open()} style={styles.open} />
      <Text variant="caption" color="ink600" align="center" selectable style={styles.url}>
        {url}
      </Text>
      {failed ? (
        <Notice tone="warn" style={styles.failed}>
          {t('m.ops.openFailed', { url })}
        </Notice>
      ) : null}

      <AccountCard />
      <Card flush style={styles.links}>
        <BrowseTonightRow />
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  open: { marginTop: 16 },
  url: { marginTop: 8, marginBottom: 24 },
  failed: { marginBottom: 16 },
  links: { marginTop: 12 },
});
