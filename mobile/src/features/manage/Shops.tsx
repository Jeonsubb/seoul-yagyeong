// 참여 상점(호스트): 거점 근처의 기존 골목 가게와 쿠폰 혜택을 등록한다.
// 시민이 현장 QR로 도장을 찍으면 이 가운데 한 곳의 쿠폰으로 바꿔 쓰고, 가게 직원이 가게 번호 4자리로 사용을 확인한다.
// 가게마다 발급한 쿠폰 수와 사용한 수를 보여 준다(골목 소비로 이어졌는지 보는 지표).
import { SHOP_CATEGORIES, SHOP_CATEGORY_LABEL, type ShopCategoryKey } from '@shared/domain/coupon';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, Card, SampleBadge, Text, TextField } from '@/components';
import { createShop, updateShop, type ManagedShop } from './api';
import { announce, errorText, fieldErrorsOf } from './format';
import { ChoiceGrid, ChoiceTile, Disclosure, FieldGroup, ResultLine, SectionTitle } from './ui';

export function PartnerShops({ placeId, shops }: { placeId: string; shops: ManagedShop[] }) {
  const [adding, setAdding] = useState(false);
  const issued = shops.reduce((a, s) => a + s.issued, 0);
  const redeemed = shops.reduce((a, s) => a + s.redeemed, 0);
  return (
    <View>
      <SectionTitle title="참여 상점" count={shops.length} note={shops.length ? `쿠폰 발급 ${issued}장 · 사용 ${redeemed}장` : '도장을 쿠폰으로 바꿔 줄 골목 가게를 등록해요.'} />
      {shops.length ? (
        <Card flush>
          {shops.map((s, i) => (
            <ShopLine key={s.id} shop={s} first={i === 0} />
          ))}
        </Card>
      ) : null}
      <Disclosure title="참여 상점 등록" open={adding} onToggle={() => setAdding(!adding)}>
        <ShopForm placeId={placeId} onDone={() => setAdding(false)} />
      </Disclosure>
    </View>
  );
}

function ShopLine({ shop: s, first }: { shop: ManagedShop; first: boolean }) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const toggle = async () => {
    setBusy(true);
    setMsg(null);
    try {
      await updateShop(s.id, { name: s.name, category: s.category, benefit: s.benefit, address: s.address, pin: s.pin, active: !s.active });
    } catch (e) {
      const text = errorText(e, '바꾸지 못했어요.');
      setMsg(text);
      announce(text);
    } finally {
      setBusy(false);
    }
  };
  return (
    <View style={[styles.line, !first && styles.divider]}>
      <View style={styles.lineText}>
        <View style={styles.title}>
          <Text variant="body" weight="bold" numberOfLines={1} style={styles.shrink}>
            {s.name}
          </Text>
          {s.isSample ? <SampleBadge label="예시" /> : null}
        </View>
        <Text variant="label" color="ink600" numberOfLines={2}>
          {SHOP_CATEGORY_LABEL[s.category]} · {s.benefit}
        </Text>
        <Text variant="caption" weight="semibold" color={s.active ? 'night700' : 'ink500'} tabular>
          {s.active ? '쿠폰 받는 중' : '쿠폰 멈춤'} · 발급 {s.issued}장 · 사용 {s.redeemed}장 · 가게 번호 {s.pin}
        </Text>
        {msg ? <ResultLine ok={false} text={msg} /> : null}
      </View>
      <Button small block={false} variant="secondary" title={s.active ? '멈춤' : '다시 받기'} loading={busy} onPress={() => void toggle()} />
    </View>
  );
}

function ShopForm({ placeId, onDone }: { placeId: string; onDone: () => void }) {
  const [name, setName] = useState('');
  const [category, setCategory] = useState<ShopCategoryKey>('FOOD');
  const [benefit, setBenefit] = useState('');
  const [address, setAddress] = useState('');
  const [pin, setPin] = useState('');
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [failure, setFailure] = useState<string | null>(null);

  const submit = async () => {
    setBusy(true);
    setFailure(null);
    setErrors({});
    try {
      await createShop(placeId, { name: name.trim(), category, benefit: benefit.trim(), address: address.trim() || null, pin });
      announce('참여 상점을 등록했어요.');
      setName('');
      setBenefit('');
      setAddress('');
      setPin('');
      onDone();
    } catch (e) {
      setErrors(fieldErrorsOf(e));
      const text = errorText(e, '등록하지 못했어요.');
      setFailure(text);
      announce(text);
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.form}>
      <TextField label="가게 이름" value={name} onChangeText={setName} maxLength={30} error={errors.name} />
      <FieldGroup label="종류" error={errors.category}>
        <View accessibilityRole="radiogroup">
          <ChoiceGrid>
            {SHOP_CATEGORIES.map((c) => (
              <ChoiceTile key={c.key} role="radio" label={c.label} selected={category === c.key} onPress={() => setCategory(c.key)} />
            ))}
          </ChoiceGrid>
        </View>
      </FieldGroup>
      <TextField label="쿠폰 혜택" value={benefit} onChangeText={setBenefit} maxLength={60} placeholder="예: 음료 1,000원 할인" error={errors.benefit} />
      <TextField label="위치 안내 (선택)" value={address} onChangeText={setAddress} maxLength={60} placeholder="예: 상점가 입구에서 20m" error={errors.address} />
      <TextField label="가게 번호 4자리" value={pin} onChangeText={(v) => setPin(v.replace(/\D/g, '').slice(0, 4))} keyboardType="number-pad" maxLength={4} hint="가게 직원이 손님 화면에 입력해요" error={errors.pin} />
      <Button title="등록" loading={busy} onPress={() => void submit()} />
      {failure ? <ResultLine ok={false} text={failure} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  shrink: { flexShrink: 1 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingVertical: 12 },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: 'rgba(52, 58, 140, 0.16)' },
  lineText: { flex: 1, minWidth: 0, gap: 2 },
  title: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  form: { gap: 14 },
});
