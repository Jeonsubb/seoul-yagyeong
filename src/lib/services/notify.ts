// 알림: 1단계는 앱 안 알림함에만 쌓는다. 이메일·푸시는 이 함수 뒤에 붙이면 된다.

import type { Prisma } from '@prisma/client';
import { prisma } from '../db';

export interface NotifyInput {
  userId: string;
  type: string;
  title: string;
  body: string;
  href?: string;
}

type Db = Prisma.TransactionClient | typeof prisma;

export async function notify(db: Db, items: NotifyInput | NotifyInput[]) {
  const list = Array.isArray(items) ? items : [items];
  if (list.length === 0) return;
  await db.notification.createMany({ data: list });
}
