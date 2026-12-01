import type { Flags } from './domain/permissions';
import { env } from './env';

/** 기능 플래그. 2단계(민간 공간)와 음식 유형은 기본으로 꺼져 있다. */
export function getFlags(): Flags {
  return { privateSpaces: env.featurePrivateSpaces, foodContent: env.featureFoodContent };
}
