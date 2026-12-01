// 로그인이 필요한 경로의 1차 확인(낙관적 검사).
// 세션 쿠키가 아예 없으면 화면을 그리기 전에 로그인으로 보낸다.
// 실제 권한 검사는 각 페이지와 서버 액션에서 DB의 세션·역할로 다시 한다.
import { NextResponse, type NextRequest } from 'next/server';

const SESSION_COOKIE = 'bamjari_session';

export function proxy(request: NextRequest) {
  if (request.cookies.has(SESSION_COOKIE)) return NextResponse.next();
  const url = request.nextUrl.clone();
  const next = `${url.pathname}${url.search}`;
  url.pathname = '/login';
  url.search = `?next=${encodeURIComponent(next)}`;
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ['/manage/:path*', '/operator/:path*', '/admin/:path*', '/notifications'],
};
