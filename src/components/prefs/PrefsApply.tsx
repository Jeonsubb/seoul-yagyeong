'use client';

import { useEffect } from 'react';
import { loadAndApplyPrefs } from './store';

/** 저장된 맞춤 설정(큰 글씨)을 앱이 뜰 때 문서에 적용한다. */
export function PrefsApply() {
  useEffect(() => loadAndApplyPrefs(), []);
  return null;
}
