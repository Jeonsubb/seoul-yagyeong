// 없는 경로(잘못된 딥링크 등).
import { useAppRole, useGoHome } from '@/auth/roles';
import { Button, Card, Screen, YachiNote } from '@/components';
import { useT } from '@/i18n';

export default function NotFound() {
  const t = useT();
  const citizen = useAppRole() === 'citizen';
  const goHome = useGoHome();
  return (
    <Screen backLabel={citizen ? t('nav.tonight') : t('m.common.back')} disclaimer={false}>
      <Card>
        <YachiNote expression="sleepy" title={t('notFound.title')} body={t('notFound.body')} label={t('pamini.sleepy')} />
      </Card>
      <Button variant="secondary" title={citizen ? t('notFound.back') : t('m.common.home')} onPress={() => goHome()} style={{ marginTop: 12 }} />
    </Screen>
  );
}
