// 거점 정보·사진·서류. 한 번에 하나만 보이게 세 칸으로 나눴다: 정보(저장 버튼이 아래에 붙는다), 사진, 서류.
// 사진과 서류는 올리는 즉시 반영된다. 알림(VERIFICATION_REVIEWED)에서 오면 ?tab=docs로 서류 칸을 연다.
import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Card, Divider, Screen, Segment } from '@/components';
import { metaQuery, placeQuery, updatePlace, type PlaceDetailData } from '@/features/manage/api';
import { announce, errorText, fieldErrorsOf } from '@/features/manage/format';
import { PhotoManager } from '@/features/manage/PhotoManager';
import { PlaceFormFields, placeValuesOf, toPlaceInput, type PlaceFormValues } from '@/features/manage/PlaceForm';
import { ErrorBlock, FooterErrorSpace, FormFooter, LoadingBlock, ManageGate } from '@/features/manage/ui';
import { VerificationCard } from '@/features/manage/VerificationCard';

type Tab = 'info' | 'photos' | 'docs';
const TABS = [
  { value: 'info', label: '정보' },
  { value: 'photos', label: '사진' },
  { value: 'docs', label: '서류' },
] as const;

const DEFAULT_MAX_BYTES = 5 * 1024 * 1024;
const DEFAULT_MAX_PHOTOS = 6;

export default function EditPlaceScreen() {
  return (
    <ManageGate title="정보·서류">
      <EditPlaceLoader />
    </ManageGate>
  );
}

function EditPlaceLoader() {
  const { id, tab } = useLocalSearchParams<{ id: string; tab?: string }>();
  const { data, error, isPending, refetch } = useQuery(placeQuery(id));
  if (isPending || error || !data) {
    return (
      <Screen title="정보·서류" backLabel="거점">
        {isPending ? <LoadingBlock /> : <ErrorBlock error={error} onRetry={() => void refetch()} />}
      </Screen>
    );
  }
  return <EditPlace key={data.place.id} data={data} initialTab={tab === 'docs' || tab === 'photos' ? tab : 'info'} />;
}

function EditPlace({ data, initialTab }: { data: PlaceDetailData; initialTab: Tab }) {
  const router = useRouter();
  const { place, verifications } = data;
  const meta = useQuery(metaQuery()).data;
  const maxBytes = meta?.upload.maxBytes ?? DEFAULT_MAX_BYTES;
  const [tab, setTab] = useState<Tab>(initialTab);
  const [values, setValues] = useState<PlaceFormValues>(() => placeValuesOf(place));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const patch = (p: Partial<PlaceFormValues>) => {
    setValues((v) => ({ ...v, ...p }));
    setErrors((prev) => Object.fromEntries(Object.entries(prev).filter(([k]) => !(k in p))));
    setFormError(null);
  };

  const save = async () => {
    setBusy(true);
    setFormError(null);
    try {
      await updatePlace(place.id, toPlaceInput(values));
      announce('저장했어요.');
      router.back();
    } catch (e) {
      const text = errorText(e, '저장하지 못했어요.');
      setErrors(fieldErrorsOf(e));
      setFormError(text);
      announce(text);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen
      title="정보·서류"
      subtitle={place.name}
      backLabel={place.name}
     
      footer={tab === 'info' ? <FormFooter title="저장하기" onPress={() => void save()} loading={busy} error={formError} /> : undefined}
    >
      <Segment value={tab} options={TABS} onChange={setTab} accessibilityLabel="고칠 항목" style={styles.tabs} />
      {tab === 'info' ? (
        <>
          <PlaceFormFields values={values} onChange={patch} errors={errors} kind={place.kind} />
          <FooterErrorSpace show={!!formError} />
        </>
      ) : tab === 'photos' ? (
        <Card>
          <PhotoManager placeId={place.id} photos={place.photos} maxBytes={maxBytes} maxCount={meta?.upload.maxPhotosPerPlace ?? DEFAULT_MAX_PHOTOS} />
        </Card>
      ) : (
        <Card>
          <VerificationCard kind="PLACE_PERMIT" placeId={place.id} current={verifications.PLACE_PERMIT ?? null} maxBytes={maxBytes} />
          <View style={styles.divider}>
            <Divider />
          </View>
          <VerificationCard kind="PLACE_KITCHEN" placeId={place.id} current={verifications.PLACE_KITCHEN ?? null} maxBytes={maxBytes} />
        </Card>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  tabs: { marginBottom: 24 },
  divider: { marginVertical: 24 },
});
