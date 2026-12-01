'use client';

import { useRouter } from 'next/navigation';
import { useRef, useState, type FormEvent } from 'react';
import { deletePhotoAction } from '@/app/actions/manage';
import { ActionForm, SubmitButton } from './ActionForm';

interface Photo {
  id: string;
  fileName: string;
  alt: string;
}

/** 거점 사진 관리. 용량·형식은 서버가 다시 검사하고, 여기서는 미리 안내만 한다. */
export function PhotoManager({ placeId, photos, maxMb, maxCount }: { placeId: string; photos: Photo[]; maxMb: number; maxCount: number }) {
  const router = useRouter();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const form = useRef<HTMLFormElement>(null);

  const upload = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (busy) return;
    const fd = new FormData(e.currentTarget);
    const file = fd.get('file');
    if (!(file instanceof File) || file.size === 0) {
      setMsg({ ok: false, text: '사진 파일을 골라 주세요.' });
      return;
    }
    if (file.size > maxMb * 1024 * 1024) {
      setMsg({ ok: false, text: `사진은 ${maxMb}MB 이하만 올릴 수 있어요.` });
      return;
    }
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch(`/api/places/${placeId}/photos`, { method: 'POST', body: fd });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; message?: string };
      if (!res.ok || !data.ok) {
        setMsg({ ok: false, text: data.message ?? '사진을 올리지 못했어요.' });
      } else {
        setMsg({ ok: true, text: '사진을 올렸어요.' });
        form.current?.reset();
        router.refresh();
      }
    } catch {
      setMsg({ ok: false, text: '네트워크 문제로 올리지 못했어요.' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid gap-4">
      {photos.length ? (
        <ul className="grid grid-cols-2 gap-3">
          {photos.map((ph) => (
            <li key={ph.id} className="grid gap-1.5">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/uploads/${ph.fileName}`} alt={ph.alt} className="aspect-[4/3] w-full rounded-xl border border-tint/10 object-cover" loading="lazy" />
              <p className="truncate text-xs text-ink-600">{ph.alt}</p>
              <ActionForm action={deletePhotoAction.bind(null, ph.id)} showSuccess={false}>
                <SubmitButton className="btn btn-danger btn-sm w-full" pendingText="지우는 중…">
                  지우기<span className="sr-only">: {ph.alt}</span>
                </SubmitButton>
              </ActionForm>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-ink-600">아직 올린 사진이 없어요.</p>
      )}
      {photos.length < maxCount ? (
        <form ref={form} onSubmit={upload} className="grid gap-3 rounded-xl border border-tint/12 p-3.5">
          <div>
            <label htmlFor="ph-file" className="label">
              사진 추가 ({photos.length}/{maxCount})
            </label>
            <input id="ph-file" name="file" type="file" accept="image/jpeg,image/png,image/webp" className="input file:mr-3 file:rounded-lg file:border-0 file:bg-tint/15 file:px-3 file:py-1.5 file:text-sm file:font-semibold file:text-ink-900" required />
            <p className="hint">JPG·PNG·WebP, {maxMb}MB 이하. 위치 정보 같은 메타데이터는 저장할 때 지워져요.</p>
          </div>
          <div>
            <label htmlFor="ph-alt" className="label">
              사진 설명 (대체 텍스트)
            </label>
            <input id="ph-alt" name="alt" type="text" className="input" maxLength={100} required minLength={2} placeholder="예: 가로등이 켜진 골목 입구 전경" />
            <p className="hint">화면을 볼 수 없는 분께 읽어 드리는 설명이에요.</p>
          </div>
          <button type="submit" className="btn btn-secondary" disabled={busy} aria-busy={busy}>
            {busy ? '올리는 중…' : '사진 올리기'}
          </button>
        </form>
      ) : (
        <p className="text-sm text-ink-600">사진은 {maxCount}장까지 올릴 수 있어요.</p>
      )}
      <p role={msg && !msg.ok ? 'alert' : 'status'} aria-live="polite" className={msg ? `rounded-xl px-3 py-2 text-sm font-medium ${msg.ok ? 'bg-mint-400/25 text-mint-600' : 'bg-danger/8 text-danger'}` : 'sr-only'}>
        {msg?.text}
      </p>
    </div>
  );
}
