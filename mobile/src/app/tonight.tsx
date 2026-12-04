// 오늘 밤 둘러보기(/tonight, 탭 밖). 셀러·호스트·운영자가 내 정보(운영자는 첫 화면)에서 연다.
// 시민의 첫 탭과 같은 화면을 뒤로 가기 바로 띄운다(features/citizen/TonightScreen.tsx의 browse).
import { TonightScreen } from '@/features/citizen/TonightScreen';

export default function BrowseTonightRoute() {
  return <TonightScreen browse />;
}
