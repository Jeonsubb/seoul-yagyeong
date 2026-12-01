'use client';

import { useEffect } from 'react';

/** 서비스 워커 등록 (PWA 설치·오프라인 안내용). 개발 모드에서는 등록하지 않는다. */
export function SwRegister() {
  useEffect(() => {
    if (process.env.NODE_ENV !== 'production') return;
    if (!('serviceWorker' in navigator)) return;
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  }, []);
  return null;
}
