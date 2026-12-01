'use client';

import { IconPrint } from './ui/icons';

export function PrintButton() {
  return (
    <button type="button" className="btn btn-secondary btn-sm" onClick={() => window.print()}>
      <IconPrint width={16} height={16} /> 인쇄·PDF 저장
    </button>
  );
}
