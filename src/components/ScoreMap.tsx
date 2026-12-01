'use client';

import { useMemo } from 'react';
import { scoreBand } from '@/lib/domain/score';
import { LeafletMap, type MapCircle } from './map/LeafletMap';
import { SCORE_HEX } from './ScoreLamp';

export interface ScorePoint {
  cd: string;
  name: string;
  gu: string;
  type: string;
  lat: number;
  lng: number;
  /** 상권 면적(㎡) */
  area: number;
  score: number;
  weak: boolean;
}

/** 상권을 점수 색상의 원으로 표시한다. 원의 넓이는 상권 면적에 비례한다(영역 경계가 아니라 근사 표시). */
export function ScoreMap({ points, category }: { points: ScorePoint[]; category: string }) {
  const circles = useMemo<MapCircle[]>(
    () =>
      // 낮은 점수부터 그려서 높은 점수가 위에 오게 한다
      [...points]
        .sort((a, b) => a.score - b.score)
        .map((p) => ({
          id: p.cd,
          lat: p.lat,
          lng: p.lng,
          radiusM: Math.max(60, Math.sqrt(p.area / Math.PI)),
          color: SCORE_HEX[scoreBand(p.score)],
          title: p.name,
          lines: [`${p.gu} · ${p.type}`, `야간 입지 점수 ${p.score.toFixed(0)}점${p.weak ? ' (표본 적음)' : ''}`],
          href: `/score/${p.cd}?cat=${category}`,
          linkLabel: '왜 이 점수인지 보기',
        })),
    [points, category],
  );
  return <LeafletMap ariaLabel="상권별 야간 입지 점수 지도" circles={circles} height={380} showLocate />;
}
