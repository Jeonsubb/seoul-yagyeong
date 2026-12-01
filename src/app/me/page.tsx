import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth/session';
import { homePathFor } from '@/lib/domain/permissions';

/** "내 활동" 탭: 역할에 맞는 첫 화면으로 보낸다. */
export default async function MePage() {
  const user = await getCurrentUser();
  redirect(user ? homePathFor(user.role) : '/login');
}
