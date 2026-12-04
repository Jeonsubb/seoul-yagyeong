// 서버 상태 확인. GET /api/health 는 봉투 없이 { ok: true }를 돌려준다(DB 연결까지 확인, 실패하면 503).
import { useQuery } from '@tanstack/react-query';
import { api } from './client';

export function useHealth() {
  return useQuery({
    queryKey: ['health'],
    queryFn: ({ signal }) => api.get<{ ok: boolean }>('/api/health', { raw: true, auth: false, signal, timeoutMs: 5000 }),
    staleTime: 0,
    retry: false,
  });
}
