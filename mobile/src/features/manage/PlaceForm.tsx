// 거점 등록·수정 폼의 입력 칸. 값과 오류는 화면(new, edit)이 들고 있고, 제출 버튼은 화면 아래에 붙는다.
import { Pressable, StyleSheet, View } from 'react-native';
import { DISTRICTS } from '@shared/districts';
import { categoriesFor, PLACE_CATEGORIES, type PlaceCategoryKey } from '@shared/domain/place-categories';
import { Icon, Text, TextField } from '@/components';
import { colors, radius, tint } from '@/theme';
import type { ManagedPlace, PlaceInput } from './api';
import { LocationPicker } from './LocationPicker';
import { SelectField } from './pickers';
import { Check, FieldGroup, SectionTitle } from './ui';

export interface PlaceFormValues {
  name: string;
  description: string;
  category: PlaceCategoryKey;
  permitBasis: string;
  address: string;
  district: string;
  lat: string;
  lng: string;
  ruleNoise: string;
  ruleClosing: string;
  ruleCleanliness: string;
  ruleEtc: string;
  emergencyContact: string;
  kitchenReady: boolean;
  kitchenNote: string;
}

export const EMPTY_PLACE: PlaceFormValues = {
  name: '',
  description: '',
  category: 'NIGHT_MARKET',
  permitBasis: '',
  address: '',
  district: '',
  lat: '',
  lng: '',
  ruleNoise: '',
  ruleClosing: '',
  ruleCleanliness: '',
  ruleEtc: '',
  emergencyContact: '',
  kitchenReady: false,
  kitchenNote: '',
};

export function placeValuesOf(p: ManagedPlace): PlaceFormValues {
  return {
    name: p.name,
    description: p.description,
    category: p.category,
    permitBasis: p.permitBasis ?? '',
    address: p.address,
    district: p.district,
    lat: String(p.lat),
    lng: String(p.lng),
    ruleNoise: p.rules.noise,
    ruleClosing: p.rules.closing,
    ruleCleanliness: p.rules.cleanliness,
    ruleEtc: p.rules.etc ?? '',
    emergencyContact: p.emergencyContact ?? '',
    kitchenReady: p.kitchenReady,
    kitchenNote: p.kitchenNote ?? '',
  };
}

/** 서버로 보낼 본문. 좌표는 숫자 문자열 그대로 보낸다(서버가 숫자와 숫자 문자열을 모두 받고, 틀리면 문구를 준다). */
export function toPlaceInput(v: PlaceFormValues): PlaceInput {
  return {
    name: v.name.trim(),
    description: v.description.trim(),
    category: v.category,
    permitBasis: v.permitBasis.trim(),
    address: v.address.trim(),
    district: v.district,
    lat: v.lat.trim(),
    lng: v.lng.trim(),
    ruleNoise: v.ruleNoise.trim(),
    ruleClosing: v.ruleClosing.trim(),
    ruleCleanliness: v.ruleCleanliness.trim(),
    ruleEtc: v.ruleEtc.trim() || null,
    emergencyContact: v.emergencyContact.trim() || null,
    kitchenReady: v.kitchenReady,
    kitchenNote: v.kitchenNote.trim() || null,
  };
}

export interface PlaceFormFieldsProps {
  values: PlaceFormValues;
  onChange: (patch: Partial<PlaceFormValues>) => void;
  errors: Record<string, string>;
  kind?: 'HUB' | 'PRIVATE_SPACE';
}

export function PlaceFormFields({ values: v, onChange, errors, kind = 'HUB' }: PlaceFormFieldsProps) {
  const cats = PLACE_CATEGORIES.filter((c) => categoriesFor(kind).includes(c.key));
  const permitHint = PLACE_CATEGORIES.find((c) => c.key === v.category)?.permitHint;
  return (
    <View style={styles.form}>
      <TextField label="거점 이름" value={v.name} onChangeText={(name) => onChange({ name })} maxLength={40} placeholder="예: ○○ 먹자골목 달빛야장" error={errors.name} />
      <TextField label="소개" value={v.description} onChangeText={(description) => onChange({ description })} multiline maxLength={1000} hint="어떤 곳인지, 어떤 콘텐츠를 찾는지. 10자 이상" error={errors.description} />

      <FieldGroup label="자리 종류" error={errors.category}>
        <View accessibilityRole="radiogroup" style={styles.cats}>
          {cats.map((c) => {
            const on = c.key === v.category;
            return (
              <Pressable
                key={c.key}
                accessibilityRole="radio"
                accessibilityState={{ checked: on }}
                accessibilityLabel={`${c.label}, ${c.desc}`}
                onPress={() => onChange({ category: c.key })}
                style={({ pressed }) => [styles.cat, on && styles.catOn, pressed && styles.pressed]}
              >
                <View style={styles.catText}>
                  <Text variant="body" weight="bold" color={on ? 'surface' : 'ink900'}>
                    {c.label}
                  </Text>
                  <Text variant="label" color={on ? 'surface' : 'ink600'}>
                    {c.desc}
                  </Text>
                </View>
                {on ? <Icon name="check" size={18} strokeWidth={3} color="surface" /> : null}
              </Pressable>
            );
          })}
        </View>
      </FieldGroup>

      <TextField label="운영 근거" value={v.permitBasis} onChangeText={(permitBasis) => onChange({ permitBasis })} maxLength={200} hint={permitHint} error={errors.permitBasis} />

      <SectionTitle inForm title="위치" />
      <TextField label="주소" value={v.address} onChangeText={(address) => onChange({ address })} maxLength={100} textContentType="fullStreetAddress" error={errors.address} />
      <SelectField label="자치구" value={v.district} options={DISTRICTS} onChange={(district) => onChange({ district })} error={errors.district} />
      <LocationPicker lat={v.lat} lng={v.lng} onChange={(lat, lng) => onChange({ lat, lng })} error={errors.lat ?? errors.lng} />

      <SectionTitle inForm title="운영 규칙" note="지원·확정 때 동의 기록으로 남아요." />
      <TextField label="소음" value={v.ruleNoise} onChangeText={(ruleNoise) => onChange({ ruleNoise })} multiline maxLength={300} placeholder="예: 앰프는 소형 1대까지, 21시 이후 음량을 낮춰 주세요." error={errors.ruleNoise} style={styles.short} />
      <TextField label="마감 시간" value={v.ruleClosing} onChangeText={(ruleClosing) => onChange({ ruleClosing })} multiline maxLength={300} placeholder="예: 22시 30분까지 운영, 23시까지 철수" error={errors.ruleClosing} style={styles.short} />
      <TextField
        label="청결·원상복구"
        value={v.ruleCleanliness}
        onChangeText={(ruleCleanliness) => onChange({ ruleCleanliness })}
        multiline
        maxLength={300}
        placeholder="예: 쓰레기는 되가져가고 설치물은 흔적 없이 치워 주세요."
        error={errors.ruleCleanliness}
        style={styles.short}
      />
      <TextField label="기타 (선택)" value={v.ruleEtc} onChangeText={(ruleEtc) => onChange({ ruleEtc })} multiline maxLength={500} error={errors.ruleEtc} style={styles.short} />
      <TextField
        label="현장 비상 연락처 (선택)"
        value={v.emergencyContact}
        onChangeText={(emergencyContact) => onChange({ emergencyContact })}
        maxLength={80}
        placeholder="예: 상인회 사무실 02-123-4567"
        hint="확정된 셀러에게만 보여요"
        error={errors.emergencyContact}
      />

      <SectionTitle inForm title="음식 판매 (선택)" />
      <Check label="공유주방으로 등록됐거나, 영업신고한 푸드트럭이 들어올 수 있는 구역이에요" checked={v.kitchenReady} onChange={(kitchenReady) => onChange({ kitchenReady })} />
      <TextField label="설비·신고 내용" value={v.kitchenNote} onChangeText={(kitchenNote) => onChange({ kitchenNote })} maxLength={200} hint="예: 공유주방 운영업 등록, 푸드트럭 영업 허용 구역" error={errors.kitchenNote} />
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: 20 },
  pressed: { opacity: 0.8 },
  cats: { gap: 8 },
  cat: { minHeight: 60, flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: radius.input, backgroundColor: tint(0.06), paddingHorizontal: 16, paddingVertical: 10 },
  catOn: { backgroundColor: colors.night900 },
  catText: { flex: 1 },
  short: { minHeight: 84 },
});
