// 운영이 끝난 자리에 남기는 리뷰: 별점(1~5)과 한 줄 리뷰. POST /slots/{id}/reviews (한 번만 쓸 수 있다)
import { useState } from 'react';
import { AccessibilityInfo, StyleSheet, View } from 'react-native';
import { Button, Card, Notice, Text, TextField } from '@/components';
import { reviewPlace, type ApplicationItem } from './api';
import { StarInput, errorText, fieldErrorsOf, whenLine } from './ui';

export function ReviewCard({ item, primary, onDone }: { item: ApplicationItem; primary: boolean; onDone: () => Promise<unknown> | void }) {
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (busy) return;
    const missing: Record<string, string> = {};
    if (!rating) missing.rating = '별점을 골라 주세요.';
    if (!comment.trim()) missing.comment = '필수 항목이에요.';
    if (Object.keys(missing).length) {
      setErrors(missing);
      return;
    }
    setBusy(true);
    setErrors({});
    setFailure(null);
    try {
      await reviewPlace(item.slotId, rating, comment);
      AccessibilityInfo.announceForAccessibility('리뷰를 남겼어요.');
      await onDone();
    } catch (e) {
      setErrors(fieldErrorsOf(e));
      setFailure(errorText(e, '리뷰를 남기지 못했어요.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card>
      <Text variant="lead" weight="semibold">
        {item.place.name} · {item.title}
      </Text>
      <Text variant="label" color="ink600" tabular>
        {whenLine(item.slot)}
      </Text>
      <View style={styles.form}>
        <View>
          <Text variant="label" weight="semibold" color="ink700">
            {item.place.name}은(는) 어땠나요?
          </Text>
          <StarInput value={rating} onChange={(v) => { setRating(v); setErrors((e) => ({ ...e, rating: '' })); }} label={`${item.place.name} 별점`} />
          {errors.rating ? (
            <Text variant="label" weight="semibold" color="danger" accessibilityLiveRegion="polite">
              {errors.rating}
            </Text>
          ) : null}
        </View>
        <TextField
          label="리뷰"
          hint="5~500자"
          value={comment}
          onChangeText={(t) => { setComment(t); setErrors((e) => ({ ...e, comment: '' })); }}
          error={errors.comment || null}
          maxLength={500}
          multiline
          style={styles.comment}
        />
        {failure && !errors.comment && !errors.rating ? <Notice tone="warn">{failure}</Notice> : null}
        <Button variant={primary ? 'primary' : 'secondary'} title="리뷰 남기기" loading={busy} onPress={submit} />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  form: { gap: 12, marginTop: 14 },
  comment: { minHeight: 88 },
});
