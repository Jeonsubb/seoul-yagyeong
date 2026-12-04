// 거점 등록. 제출 버튼은 화면 아래에 붙는다. 승인 대기 계정은 서버가 403과 이유를 돌려주고, 그 문장을 그대로 보인다.
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Screen } from '@/components';
import { createPlace } from '@/features/manage/api';
import { announce, errorText, fieldErrorsOf } from '@/features/manage/format';
import { EMPTY_PLACE, PlaceFormFields, toPlaceInput, type PlaceFormValues } from '@/features/manage/PlaceForm';
import { FooterErrorSpace, FormFooter, ManageGate } from '@/features/manage/ui';

export default function NewPlaceScreen() {
  return (
    <ManageGate title="거점 등록">
      <NewPlace />
    </ManageGate>
  );
}

function NewPlace() {
  const router = useRouter();
  const [values, setValues] = useState<PlaceFormValues>(EMPTY_PLACE);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const patch = (p: Partial<PlaceFormValues>) => {
    setValues((v) => ({ ...v, ...p }));
    setErrors((prev) => Object.fromEntries(Object.entries(prev).filter(([k]) => !(k in p))));
    setFormError(null);
  };

  const submit = async () => {
    setBusy(true);
    setFormError(null);
    try {
      const res = await createPlace(toPlaceInput(values));
      announce('거점을 등록했어요.');
      router.replace({ pathname: '/manage/places/[id]', params: { id: res.id } });
    } catch (e) {
      const text = errorText(e, '거점을 등록하지 못했어요.');
      setErrors(fieldErrorsOf(e));
      setFormError(text);
      announce(text);
    } finally {
      setBusy(false);
    }
  };


  return (
    <Screen title="거점 등록" backLabel="내 거점" footer={<FormFooter title="등록하기" onPress={() => void submit()} loading={busy} error={formError} />}>
      <PlaceFormFields values={values} onChange={patch} errors={errors} />
      <FooterErrorSpace show={!!formError} />
    </Screen>
  );
}
