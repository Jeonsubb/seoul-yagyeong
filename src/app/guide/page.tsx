import type { Metadata } from 'next';
import Link from 'next/link';
import { GuideSettings } from '@/components/prefs/GuideSettings';
import { PaminiSays } from '@/components/pamini/PaminiSays';
import { PageHeader } from '@/components/ui';
import { DEFAULT_PLACE_SHARE_PCT, PLATFORM_FEE_PCT } from '@/lib/domain/fees';
import { getLocale, translator } from '@/lib/i18n';

export async function generateMetadata(): Promise<Metadata> {
  return { title: translator(await getLocale())('guide.title') };
}

type RoleKey = 'citizen' | 'operator' | 'manager';

interface Guide {
  tab: string;
  say: string;
  steps: [string, string][];
  cta: [string, string];
}

/** 운영자·거점 관리자 가이드는 한국어로만 제공한다(해당 화면도 한국어다). 시민 가이드는 언어 설정을 따른다. */
const GUIDES: Record<Exclude<RoleKey, 'citizen'>, Guide> = {
  operator: {
    tab: '운영자',
    say: '점포 없이 하룻밤 자리를 빌려서 열어 볼 수 있어!',
    steps: [
      ['프로필 만들기', '활동 이름과 여는 콘텐츠 유형을 적어요. 사업자등록증을 올리면 "사업자 확인됨"이 붙고, 음식을 하려면 영업신고 서류 확인이 필요해요.'],
      ['자리 찾기', '야시장·상점가·광장의 자리를 유형·날짜·지역·비용으로 골라요. 처음이라면 고정 비용이 없는 "수익 배분"이나 "무료" 자리를 권해요.'],
      ['지원하기', '콘텐츠 이름과 운영 계획, 추천 연령대를 적고 거점의 운영 규칙에 동의해요.'],
      ['확정되면 운영하기', '알림으로 알려 드려요. 확정된 콘텐츠는 시민 화면에 바로 나와요.'],
      ['매출 신고와 리뷰', `수익 배분 자리는 끝난 뒤 매출을 신고해요. 예: 매출의 ${DEFAULT_PLACE_SHARE_PCT + PLATFORM_FEE_PCT}% (거점 ${DEFAULT_PLACE_SHARE_PCT}% + 플랫폼 ${PLATFORM_FEE_PCT}%). 매출이 없으면 내지 않아요.`],
    ],
    cta: ['/slots', '자리 찾기'],
  },
  manager: {
    tab: '거점 관리자',
    say: '비어 있던 밤 시간을 슬롯으로 올려 봐!',
    steps: [
      ['거점 등록', '자리 종류(야시장·상점가·광장)와 운영 근거(상인회 운영, 점용 허가 등), 운영 규칙을 적어요. 운영 근거 서류를 올리면 "서류 확인됨"이 붙어요. 음식은 "음식 가능" 서류가 확인된 곳에서만 열 수 있어요.'],
      ['슬롯 올리기', '날짜와 시간, 허용할 유형, 비용을 정해요. "수익 배분"을 고르면 운영자의 매출이 생겼을 때만 정한 비율을 받아요.'],
      ['심사하고 확정하기', '지원자의 별점과 지난 운영의 성과를 비교해 한 팀을 확정해요.'],
      ['QR 붙이기', '확정된 슬롯 화면의 방문 확인 QR을 인쇄해 현장에 붙여요. 시민이 로그인 없이 찍어요.'],
      ['현장 기록과 정산', '끝나면 현장 인원·상인 반응·민원을 적고, 매출 신고를 확인해 정산을 마쳐요. 효과 리포트에서 결과를 봐요.'],
    ],
    cta: ['/manage', '거점 관리'],
  },
};

export default async function GuidePage({ searchParams }: { searchParams: Promise<{ role?: string }> }) {
  const { role: raw } = await searchParams;
  const role: RoleKey = raw === 'operator' || raw === 'manager' ? raw : 'citizen';
  const t = translator(await getLocale());
  const citizen: Guide = {
    tab: t('guide.tab.citizen'),
    say: t('guide.citizen.say'),
    steps: ([1, 2, 3, 4, 5] as const).map((n) => [t(`guide.citizen.s${n}.title`), t(`guide.citizen.s${n}.body`)] as [string, string]),
    cta: ['/', t('guide.citizen.cta')],
  };
  const guide = role === 'citizen' ? citizen : GUIDES[role];
  const tabs: [RoleKey, string][] = [
    ['citizen', t('guide.tab.citizen')],
    ['operator', t('guide.tab.operator')],
    ['manager', t('guide.tab.manager')],
  ];

  return (
    <>
      <PageHeader title={t('guide.title')} desc={t('guide.desc')} />

      <nav aria-label={t('guide.roleAria')} className="segment mb-5">
        {tabs.map(([key, label]) => (
          <Link key={key} href={key === 'citizen' ? '/guide' : `/guide?role=${key}`} aria-current={key === role ? 'page' : undefined} className="segment-item">
            {label}
          </Link>
        ))}
      </nav>

      <PaminiSays expression="guide" size={76} className="mb-4">
        {guide.say}
      </PaminiSays>

      <ol lang={role === 'citizen' ? undefined : 'ko'} className="card mb-5 divide-y divide-tint/8 !py-1">
        {guide.steps.map(([title, body], i) => (
          <li key={title} className="flex gap-3 py-3.5">
            <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-lamp-400 text-sm font-bold tabular-nums text-ink-900">{i + 1}</span>
            <div className="min-w-0">
              <p className="text-base font-bold text-ink-900">{title}</p>
              <p className="mt-0.5 text-[15px] leading-relaxed text-ink-700">{body}</p>
            </div>
          </li>
        ))}
      </ol>

      <Link href={guide.cta[0]} className="btn btn-primary mb-8 w-full">
        {guide.cta[1]}
      </Link>

      {role === 'citizen' ? <GuideSettings /> : null}
    </>
  );
}
