// QR 찍기(/scan). 현장에 붙은 방문 확인 QR을 카메라로 읽어 방문 확인 화면(/c/{코드})을 연다.
// 카메라를 쓸 수 없을 때(권한 거부, 카메라가 없는 기기)도 쓸 수 있게 코드나 주소를 직접 적는 칸을 항상 함께 둔다.
import { CameraView, useCameraPermissions, type BarcodeScanningResult } from 'expo-camera';
import * as Haptics from 'expo-haptics';
import { useIsFocused, useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import { Button, Notice, Screen, Text, TextField, Yachi, NIGHT, useNightTheme } from '@/components';
import { parseCheckinInput } from '@/features/citizen/checkin';
import { useT } from '@/i18n';
import { colors, radius } from '@/theme';

export default function ScanScreen() {
  const night = useNightTheme();
  const t = useT();
  const router = useRouter();
  const focused = useIsFocused();
  const [permission, requestPermission] = useCameraPermissions();
  const [text, setText] = useState('');
  const [inputError, setInputError] = useState<string | null>(null);
  const [wrongQr, setWrongQr] = useState(false);
  // 카메라는 같은 QR을 1초에도 여러 번 알려 준다. 한 번 읽으면 화면을 떠날 때까지 더 받지 않는다
  const handled = useRef(false);

  const open = (code: string) => {
    // 방문 확인에서 뒤로 가면 이 화면이 아니라 들어온 화면(오늘 밤, 도장판)으로 돌아가게 바꿔 끼운다
    router.replace(`/c/${code}`);
  };

  const onScanned = ({ data }: BarcodeScanningResult) => {
    if (handled.current) return;
    const code = parseCheckinInput(data);
    if (!code) {
      setWrongQr(true);
      return;
    }
    handled.current = true;
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
    open(code);
  };

  const submit = () => {
    const code = parseCheckinInput(text);
    if (!code) {
      setInputError(t('m.scan.manual.invalid'));
      return;
    }
    open(code);
  };

  const granted = permission?.granted === true;
  const blocked = permission != null && !permission.granted && !permission.canAskAgain;

  return (
    <Screen title={t('m.scan.title')} backLabel={t('m.common.back')} footer={<Button title={t('m.scan.manual.submit')} onPress={submit} />}>
      <View style={styles.camera}>
        {granted ? (
          <>
            {focused ? (
              <CameraView style={StyleSheet.absoluteFill} facing="back" barcodeScannerSettings={{ barcodeTypes: ['qr'] }} onBarcodeScanned={onScanned} accessibilityLabel={t('m.scan.cameraAria')} />
            ) : null}
            {/* 조준 틀: 네 귀퉁이만 그린다 */}
            <View pointerEvents="none" style={styles.frame}>
              <View style={[styles.corner, styles.cornerTL]} />
              <View style={[styles.corner, styles.cornerTR]} />
              <View style={[styles.corner, styles.cornerBL]} />
              <View style={[styles.corner, styles.cornerBR]} />
            </View>
          </>
        ) : (
          <View style={[styles.cameraOff, night && { backgroundColor: NIGHT.surface }]}>
            <Yachi expression={blocked ? 'surprised' : 'guide'} size={84} label={blocked ? t('pamini.surprised') : t('pamini.guiding')} />
            <Text variant="body" weight="semibold" align="center">
              {blocked ? t('m.scan.blocked') : t('m.scan.ask')}
            </Text>
            {permission == null ? null : blocked ? (
              <Button small block={false} variant="secondary" title={t('m.scan.openSettings')} onPress={() => void Linking.openSettings().catch(() => undefined)} style={styles.center} />
            ) : (
              <Button small block={false} variant="secondary" title={t('m.scan.allow')} onPress={() => void requestPermission()} style={styles.center} />
            )}
          </View>
        )}
      </View>
      {granted ? (
        <Text variant="label" color="ink600" align="center" style={styles.hint}>
          {t('m.scan.hint')}
        </Text>
      ) : null}
      {wrongQr ? (
        <Notice tone="warn" style={styles.notice}>
          {t('m.scan.wrongQr')}
        </Notice>
      ) : null}

      <TextField
        label={t('m.scan.manual.label')}
        placeholder={t('m.scan.manual.placeholder')}
        value={text}
        onChangeText={(v) => {
          setText(v);
          setInputError(null);
        }}
        error={inputError}
        autoCapitalize="none"
        autoCorrect={false}
        spellCheck={false}
        keyboardType="url"
        returnKeyType="go"
        onSubmitEditing={submit}
        containerStyle={styles.manual}
      />
    </Screen>
  );
}

const CORNER = 28;

const styles = StyleSheet.create({
  camera: { aspectRatio: 1, width: '100%', maxHeight: 340, alignSelf: 'center', borderRadius: radius.xl, overflow: 'hidden', backgroundColor: colors.night900 },
  cameraOff: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10, paddingHorizontal: 24, backgroundColor: colors.night100 },
  center: { alignSelf: 'center' },
  frame: { position: 'absolute', top: '18%', left: '18%', right: '18%', bottom: '18%' },
  corner: { position: 'absolute', width: CORNER, height: CORNER, borderColor: colors.lamp400 },
  cornerTL: { top: 0, left: 0, borderTopWidth: 4, borderLeftWidth: 4, borderTopLeftRadius: 10 },
  cornerTR: { top: 0, right: 0, borderTopWidth: 4, borderRightWidth: 4, borderTopRightRadius: 10 },
  cornerBL: { bottom: 0, left: 0, borderBottomWidth: 4, borderLeftWidth: 4, borderBottomLeftRadius: 10 },
  cornerBR: { bottom: 0, right: 0, borderBottomWidth: 4, borderRightWidth: 4, borderBottomRightRadius: 10 },
  hint: { marginTop: 10 },
  notice: { marginTop: 12 },
  manual: { marginTop: 24 },
});
