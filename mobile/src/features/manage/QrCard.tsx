// 방문 확인 QR: 확정된 슬롯의 현장에 붙이거나 화면으로 보여 주는 코드. 서버가 준 주소(checkin.url)로 만든다.
// QR을 읽을 수 없는 사람을 위해 주소를 글자로도 적는다. 공유하면 QR 그림과 주소가 함께 나간다(인쇄, 에어드롭, 저장).
import { useRef, useState } from 'react';
import { Modal, Platform, Pressable, Share, StyleSheet, useWindowDimensions, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import { Button, Card, Icon, Text, Day } from '@/components';
import { colors, layout, radius, tint } from '@/theme';
import { announce, num } from './format';

/** react-native-qrcode-svg가 getRef로 넘기는 SVG 요소에서 쓰는 부분 */
interface QrSvgRef {
  toDataURL?: (cb: (base64: string) => void) => void;
}

export function QrCard({ url, count, title, when }: { url: string; count: number; title: string; when: string }) {
  const svg = useRef<QrSvgRef | null>(null);
  const [big, setBig] = useState(false);
  const { width } = useWindowDimensions();
  const bigSize = Math.min(width - layout.gutter * 4, 320);

  const share = () => {
    const message = `${title} 방문 확인\n${when}\n${url}`;
    const send = (image?: string) => {
      // iOS는 그림(data: 주소)과 글을 함께 보낼 수 있다. Android의 공유는 글만 받는다
      Share.share(Platform.OS === 'ios' && image ? { message, url: `data:image/png;base64,${image}` } : { message }).catch(() => announce('공유하지 못했어요.'));
    };
    if (svg.current?.toDataURL) svg.current.toDataURL((data) => send(data.replace(/(\r\n|\n|\r)/g, '')));
    else send();
  };


  return (
    <Card>
      <View style={styles.top}>
        <Pressable accessibilityRole="imagebutton" accessibilityLabel={`방문 확인 QR 코드. 주소 ${url}. 누르면 크게 보여요.`} onPress={() => setBig(true)} style={styles.qrBox}>
          <QRCode value={url} size={128} color={colors.ink900} backgroundColor="#FFFFFF" getRef={(c) => (svg.current = c as QrSvgRef | null)} />
        </Pressable>
        <View style={styles.info}>
          <Text weight="heavy" tabular style={styles.count}>
            {num(count)}건
          </Text>
          <Text variant="label" color="ink600">
            지금까지의 방문 확인
          </Text>
        </View>
      </View>
      <Text variant="label" color="ink700" selectable style={styles.url}>
        {url}
      </Text>
      <View style={styles.buttons}>
        <Button small variant="secondary" title="크게 보기" onPress={() => setBig(true)} style={styles.half} />
        <Button small variant="secondary" title="공유·인쇄" icon={<Icon name="share" size={18} color="ink900" />} onPress={share} style={styles.half} />
      </View>

      <Modal visible={big} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setBig(false)}>
        <Day>
          <View style={styles.sheet}>
            <Pressable accessibilityRole="button" accessibilityLabel="닫기" onPress={() => setBig(false)} style={({ pressed }) => [styles.close, pressed && styles.pressed]}>
              <Icon name="close" size={20} color="ink800" />
            </Pressable>
            <Text variant="section" align="center" accessibilityRole="header">
              {title}
            </Text>
            <Text variant="body" color="ink600" align="center" tabular>
              {when}
            </Text>
            <View accessible accessibilityRole="image" accessibilityLabel={`방문 확인 QR 코드. 주소 ${url}`} style={styles.bigQr}>
              <QRCode value={url} size={bigSize} color={colors.ink900} backgroundColor="#FFFFFF" />
            </View>
            <Text variant="lead" weight="semibold" align="center">
              카메라로 찍으면 방문 확인이 열려요
            </Text>
            <Text variant="label" color="ink600" align="center" selectable>
              {url}
            </Text>
          </View>
        </Day>
      </Modal>
    </Card>
  );
}

const styles = StyleSheet.create({
  pressed: { opacity: 0.75 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  qrBox: { padding: 8, borderRadius: radius.md, borderWidth: 1, borderColor: tint(0.14), backgroundColor: '#FFFFFF' },
  info: { flex: 1 },
  count: { fontSize: 28, lineHeight: 36, letterSpacing: -0.5 },
  url: { marginTop: 12 },
  buttons: { flexDirection: 'row', gap: 10, marginTop: 14 },
  half: { flex: 1, alignSelf: 'auto' },
  sheet: { flex: 1, alignItems: 'center', gap: 8, backgroundColor: colors.paper, paddingHorizontal: layout.gutter, paddingTop: 20 },
  close: { alignSelf: 'flex-end', width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill, backgroundColor: tint(0.1), marginBottom: 12 },
  bigQr: { marginVertical: 20, padding: 16, borderRadius: radius.lg, borderWidth: 1, borderColor: tint(0.14), backgroundColor: '#FFFFFF' },
});
