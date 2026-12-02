'use client';

import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { VERIFICATION_KINDS, VERIFICATION_STATUS_LABEL, type VerificationKindKey, type VerificationStatusKey } from '@/lib/domain/verification';

interface Current {
  id: string;
  status: VerificationStatusKey;
  reviewNote: string | null;
  note: string | null;
  hasFile: boolean;
  isSample: boolean;
}

const STATUS_STYLE: Record<VerificationStatusKey, string> = {
  PENDING: 'bg-lamp-300 text-ink-900',
  APPROVED: 'bg-mint-400 text-ink-900',
  REJECTED: 'bg-danger/10 text-danger',
};

/** 확인용 서류 한 종류: 지금 상태를 보여 주고 서류 사진을 올린다. 다시 올리면 확인 대기로 돌아간다. */
export function VerificationCard({ kind, placeId, current, maxMb }: { kind: VerificationKindKey; placeId?: string; current: Current | null; maxMb: number }) {
  const meta = VERIFICATION_KINDS[kind];
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const onSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    const file = fd.get('file');
    if (!(file instanceof File) || file.size === 0) return setMsg({ ok: false, text: '서류 사진을 골라 주세요.' });
    if (file.size > maxMb * 1024 * 1024) return setMsg({ ok: false, text: `서류 사진은 ${maxMb}MB 이하만 올릴 수 있어요.` });
    fd.set('kind', kind);
    if (placeId) fd.set('placeId', placeId);
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch('/api/verifications', { method: 'POST', body: fd });
      const data = (await res.json().catch(() => ({}))) as { message?: string };
      if (!res.ok) setMsg({ ok: false, text: data.message ?? '서류를 올리지 못했어요.' });
      else {
        setMsg({ ok: true, text: '서류를 올렸어요. 확인되면 알려 드려요.' });
        form.reset();
        router.refresh();
      }
    } catch {
      setMsg({ ok: false, text: '네트워크 문제로 올리지 못했어요.' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid gap-3" data-verification={kind}>
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="text-base font-bold text-ink-900">{meta.label}</h3>
        <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${current ? STATUS_STYLE[current.status] : 'bg-tint/8 text-ink-700'}`}>{current ? VERIFICATION_STATUS_LABEL[current.status] : '미제출'}</span>
        {current?.hasFile ? (
          <a href={`/api/verifications/${current.id}/file`} target="_blank" rel="noopener noreferrer" className="link text-[13px]">
            올린 서류 보기<span className="sr-only"> (새 창)</span>
          </a>
        ) : null}
      </div>
      <p className="text-[13px] text-ink-600">
        {meta.doc} · {meta.unlocks}
      </p>
      {current?.status === 'REJECTED' && current.reviewNote ? <p className="rounded-lg bg-danger/8 px-3 py-2 text-sm font-medium text-danger">반려 사유: {current.reviewNote}</p> : null}
      <form onSubmit={onSubmit} className="grid gap-2" aria-label={`${meta.label} 서류 올리기`}>
        <label className="label !mb-0" htmlFor={`vf-${kind}`}>
          서류 사진
        </label>
        <input id={`vf-${kind}`} name="file" type="file" accept="image/jpeg,image/png,image/webp" className="input file:mr-3 file:rounded-lg file:border-0 file:bg-tint/15 file:px-3 file:py-1.5 file:text-sm file:font-semibold file:text-ink-900" />
        <label className="label !mb-0" htmlFor={`vn-${kind}`}>
          설명
        </label>
        <input id={`vn-${kind}`} name="note" type="text" maxLength={200} className="input" placeholder="허가 번호, 발급처 등" defaultValue={current?.note ?? ''} />
        <button type="submit" className="btn btn-secondary" disabled={busy} aria-busy={busy}>
          {busy ? '올리는 중…' : current ? '서류 다시 올리기' : '서류 올리기'}
        </button>
        {msg ? (
          <p role={msg.ok ? 'status' : 'alert'} className={`rounded-lg px-3.5 py-2.5 text-sm font-medium ${msg.ok ? 'bg-mint-400/25 text-mint-600' : 'bg-danger/8 text-danger'}`}>
            {msg.text}
          </p>
        ) : null}
      </form>
    </div>
  );
}
