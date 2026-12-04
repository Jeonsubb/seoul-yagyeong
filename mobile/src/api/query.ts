// TanStack Query 설정. 서버에서 읽는 값은 useQuery로, 바꾸는 요청은 useMutation으로 쓴다.
//
//   const { data, isPending, error, refetch } = useQuery({
//     queryKey: ['slots', { district }],
//     queryFn: ({ signal }) => api.get<Slot[]>('/api/v1/slots', { query: { district }, signal }),
//   });
//
// 쿼리 키의 첫 칸은 자원 이름으로 쓴다: ['events'], ['slots', filters], ['slot', id], ['me', 'applications'].
// 로그아웃하면 캐시를 모두 비운다(AuthProvider).
import { QueryClient } from '@tanstack/react-query';
import { isApiError } from './client';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      // 4xx는 다시 불러도 같은 결과라 재시도하지 않는다. 통신 오류와 5xx만 한 번 더 시도한다
      retry: (failureCount, error) => {
        if (isApiError(error) && error.status >= 400 && error.status < 500) return false;
        return failureCount < 1;
      },
    },
    mutations: { retry: false },
  },
});
