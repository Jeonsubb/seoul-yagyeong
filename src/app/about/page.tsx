import type { Metadata } from 'next';
import Link from 'next/link';
import { Pamini } from '@/components/pamini/Pamini';
import { PaminiSays } from '@/components/pamini/PaminiSays';
import { PAMINI_EXPRESSIONS } from '@/components/pamini/svg';
import { DataStamp, Notice, PageHeader } from '@/components/ui';
import { getDataStamp } from '@/lib/services/queries';

export const metadata: Metadata = { title: '서비스 안내와 데이터 출처' };

const DATASETS = [
  ['서울시 실시간 도시데이터', 'OA-21285', '주요 121장소의 실시간 인구·혼잡도, 상권 결제, 날씨', '혼잡도·날씨 표시, 효과 리포트, 점수의 실시간 보정'],
  ['상권분석서비스(추정매출-상권)', 'OA-15572', '상권·업종별 시간대 매출', '야간 매출 비중, 야간 환산 점포 수'],
  ['상권분석서비스(길단위인구-상권)', 'OA-15568', '상권별 시간대 유동인구', '야간 수요'],
  ['상권분석서비스(점포-상권)', 'OA-15577', '상권·업종별 점포 수', '야간 환산 점포 수'],
  ['상권분석서비스(영역-상권)', 'OA-15560', '상권 이름·자치구·중심 좌표·면적', '지도 표시, 밀도 계산'],
] as const;

export default async function AboutPage() {
  const stamp = await getDataStamp();
  return (
    <>
      <PageHeader title="서비스 안내" desc="서울의 밤에 비어 있는 자리와, 그 자리를 채울 청년 운영자를 데이터로 연결해요." />
      <PaminiSays expression="guide" size={84} className="mb-5">
        나는 파민이야. 서울의 밤을 돌아다니면서 재미있는 자리를 찾아 주는 길잡이지!
      </PaminiSays>

      <Notice className="mb-6">
        밤자리는 <strong className="text-ink-900">서울시 공식 서비스가 아니에요.</strong> 서울 열린데이터광장의 공공데이터를 활용해 만든 해커톤 시범 서비스예요. 화면에서 “예시 데이터” 표시가 붙은 거점·슬롯·운영자·지원서·리뷰는 시연을 위해 지어낸 내용이에요.
      </Notice>

      <section aria-labelledby="how-title" className="mb-8">
        <h2 id="how-title" className="section-title mb-3">
          누가 어떻게 쓰나요
        </h2>
        <div className="grid gap-3">
          {[
            ['시민', '로그인 없이', ['오늘 밤·이번 주 콘텐츠를 지도와 목록으로 봐요', '혼잡도와 날씨를 함께 확인해요', '찜하고 링크를 공유해요'], '/', '오늘 밤 보기'],
            ['운영자', '청년 창업자·강사·공연팀·셀러', ['프로필을 만들어요', '유형·날짜·지역·비용으로 자리를 찾아 지원해요', '확정 알림을 받고, 끝나면 리뷰를 남겨요'], '/slots', '자리 찾기'],
            ['거점 관리자', '상인회·자치구 담당자', ['거점과 운영 규칙을 등록해요', '밤 시간대를 슬롯으로 올려요', '지원자를 비교해 확정하고 효과를 확인해요'], '/manage', '거점 관리'],
          ].map(([role, who, steps, href, cta]) => (
            <div key={role as string} className="card flex flex-col">
              <p className="text-lg font-bold text-accent">{role as string}</p>
              <p className="text-xs text-ink-600">{who as string}</p>
              <ol className="mt-2 flex-1 list-decimal space-y-1 pl-5 text-sm leading-relaxed text-ink-800">
                {(steps as string[]).map((s) => (
                  <li key={s}>{s}</li>
                ))}
              </ol>
              <Link href={href as string} className="btn btn-secondary btn-sm mt-3">
                {cta as string}
              </Link>
            </div>
          ))}
        </div>
        <p className="mt-3 text-sm leading-relaxed text-ink-600">
          슬롯은 <strong className="text-ink-800">모집중 → 심사중 → 확정 → 운영완료 → 정산완료</strong> 순서로 진행돼요. 음식 조리·판매는 식품위생법상 영업신고와 시설 기준 검토가 필요해서 1단계에서는 받지 않아요(준비 중).
        </p>
      </section>

      <section id="score" aria-labelledby="score-title" className="mb-8 scroll-mt-20">
        <h2 id="score-title" className="section-title mb-3">
          야간 입지 점수는 이렇게 계산해요
        </h2>
        <div className="card grid gap-3 text-sm leading-relaxed text-ink-800">
          <p>
            “밤 수요에 비해 열린 곳이 부족한 정도”를 상권별 0~100점으로 나타내요. 야간은 <strong className="text-ink-900">17~24시</strong>예요.
          </p>
          <ol className="list-decimal space-y-2 pl-5">
            <li>
              <strong className="text-ink-900">야간 수요</strong>: 17~24시 유동인구를 상권 면적으로 나눈 밀도의 서울 전체 상권 내 백분위.
            </li>
            <li>
              <strong className="text-ink-900">야간 공급 부족</strong>: 야간 유동인구 1만 명당 “야간 환산 점포 수”가 적을수록 높은 점수. 점포 데이터에는 영업시간이 없어서, 업종별 점포 수에 그 업종의 야간 매출 비중을 곱해 밤에 여는 점포 수를 추정해요.
            </li>
            <li>
              <strong className="text-ink-900">야간 소비 격차</strong>: 유동인구의 야간 비중에서 매출의 야간 비중을 뺀 값의 백분위.
            </li>
          </ol>
          <p className="well p-3 font-mono text-[13px] text-ink-900">
            부족 = 0.6 × 공급 부족 + 0.4 × 소비 격차
            <br />
            기본 점수 = √(야간 수요 × 부족)
            <br />
            최종 점수 = 기본 점수 + 실시간 보정(−10~+10)
          </p>
          <p>
            실시간 보정은 상권 중심에서 1km 안에 실시간 도시데이터 장소가 있고, 수집기가 쌓은 야간 스냅샷이 6개 이상일 때만 적용해요. 사람은 붐비는데 결제는 한산한 밤이 많을수록 +예요.
          </p>
        </div>
        <h3 className="mb-2 mt-4 text-base font-bold text-ink-900">알아 두어야 할 한계</h3>
        <ul className="list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-ink-700">
          <li>“밤에 열린 곳”은 실제 영업시간이 아니라 매출 비중으로 추정한 값이에요.</li>
          <li>유동인구에는 통과 인구와 거주자가 섞여 있어요. 주거지 골목이나 병원·학교 주변은 수요가 과대하게 보일 수 있어요.</li>
          <li>해당 업종의 추정매출이 없는 상권은 판단할 수 없어서 중립값(50)을 넣고 따로 표시해요.</li>
          <li>상권 데이터는 분기 단위라 최근 변화가 늦게 반영돼요. 실시간 상권 결제는 신한카드 내국인 결제만 포함해요.</li>
          <li>지도의 원은 상권의 중심점과 면적으로 그린 근사 표시이고 실제 경계가 아니에요.</li>
        </ul>
      </section>

      <section aria-labelledby="data-title" className="mb-8">
        <h2 id="data-title" className="section-title mb-3">
          사용한 공공데이터
        </h2>
        <div className="card overflow-x-auto">
          <table className="table-plain">
            <caption className="sr-only">서울 열린데이터광장 데이터셋 목록</caption>
            <thead>
              <tr>
                <th scope="col">데이터셋</th>
                <th scope="col">내용</th>
                <th scope="col">쓰는 곳</th>
              </tr>
            </thead>
            <tbody>
              {DATASETS.map(([name, id, what, use]) => (
                <tr key={id}>
                  <th scope="row" className="!border-tint/8 font-medium text-ink-900">
                    {name}
                    <span className="block text-xs font-normal text-ink-500">{id}</span>
                  </th>
                  <td>{what}</td>
                  <td>{use}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <DataStamp stamp={stamp} show={['quarterly', 'realtime']} className="mt-3" />
        <p className="mt-2 text-xs leading-relaxed text-ink-500">지도는 OpenStreetMap 타일을 써요(© OpenStreetMap 기여자). 찜 목록과 첫 방문 안내 여부는 이 기기에만 저장되고 서버로 보내지 않아요. “내 위치”는 지도 표시에만 쓰이고 저장하지 않아요.</p>
      </section>

      <section aria-labelledby="pamini-title">
        <h2 id="pamini-title" className="section-title mb-3">
          파민이를 소개해요
        </h2>
        <p className="mb-3 text-sm leading-relaxed text-ink-700">대회 이름 ‘도파민 서울 24’에서 이름을 딴 밤자리의 길잡이예요. 머리 위 작은 불빛은 신날수록 더 밝아져요.</p>
        <ul className="grid grid-cols-3 gap-3">
          {PAMINI_EXPRESSIONS.map((e) => (
            <li key={e.key} className="card flex flex-col items-center gap-1 !p-2.5 text-center">
              <Pamini expression={e.key} size={64} label={`파민이 ${e.label} 표정`} />
              <span className="text-xs font-semibold text-ink-800">{e.label}</span>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
