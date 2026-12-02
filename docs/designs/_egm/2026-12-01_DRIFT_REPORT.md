# 구현 대조 보고서: 야간 성과 루프

* **대상:** [night-outcome-loop.md](../night-outcome-loop.md)와 2026-12-01 시점의 작업 트리
* **방식:** 설계 문서의 Goals, CUJ, Technical Plan, Detailed Implementation Plan을 항목별로 코드와 대조했다. 작성자가 직접 대조했고, 맥락이 없는 검토자에게 맡기지는 않았다.
* **검증:** 단위 테스트 162개 통과(그중 `tests/unit/outcome.test.ts` 20개). E2E 38개 중 37개 통과, 1개 건너뜀(`after-flow.spec.ts`의 "운영자가 거점 리뷰를 남긴다". 시드된 리뷰 대상을 앞선 실행이 써 버리면 건너뛰도록 원래 만들어진 테스트다). 운영 빌드(`docker compose up -d --build`)를 대상으로 실행했다.

## 설계대로 구현한 것

| 항목 | 위치 |
| --- | --- |
| 스키마(`Slot.checkinCode`, `Checkin`, `SlotOutcome`, enum 3종) | `prisma/schema.prisma`, `prisma/migrations/20261201110000_night_outcome_loop/` |
| 기준값, 시간 판정, 윌슨 구간, 한 번의 운영과 누적의 계산, 누적 포함 규칙 | `src/lib/domain/outcome.ts` |
| 코드 생성, 기기 값 HMAC, 방문 확인 저장(재제출은 변경 없음), 현장 기록 저장, 운영 조회, 겹침 수 | `src/lib/services/outcomes.ts` |
| 입력 검증, 요청 제한(10분 300회), 서버 액션, 축하 문구 | `src/lib/validation.ts`, `src/lib/rate-limit.ts`, `src/app/actions/citizen.ts`, `src/app/actions/manage.ts`, `src/components/forms/ActionForm.tsx` |
| 방문 확인 화면(공개, 검색 제외, 예시 표시, 개인정보 안내 문구) | `src/app/c/[code]/page.tsx`, `src/components/forms/CheckinForm.tsx` |
| 관리자 슬롯 화면(QR, 건수, 겹침 알림, 현장 기록, 성과 요약, 지원자 누적, "신규" 표시) | `src/app/manage/slots/[id]/page.tsx` |
| 효과 리포트(운영별 성과 열, 콘텐츠 유형별 요약), 운영자의 내 성과 | `src/app/manage/places/[id]/report/page.tsx`, `src/app/operator/page.tsx` |
| 예시 성과(모든 유형·거점에 같은 분포), 시드와 수집기에서 호출 | `src/lib/seed/demo.ts`, `prisma/seed.ts`, `src/collector/main.ts` |
| 예시와 실제의 분리(심사 화면은 대상 슬롯과 같은 종류만) | `operatorSummaries(operatorIds, sample)` |
| "자가 응답" 표시 | `src/components/OutcomeSummaryView.tsx` |

## 설계와 달라진 것

| # | 설계 | 구현 | 판단 |
| --- | --- | --- | --- |
| D1 | 마이그레이션을 `prisma migrate dev`로 만든다 | `prisma migrate diff`로 SQL을 만들어 디렉터리에 넣고 `migrate deploy`로 적용했다 | 비대화형 환경에서 `migrate dev`가 거부됐다. 결과 SQL은 같다. 받아들인다. |
| D2 | `@types/qrcode` 1.5.5 | 1.5.6 | 설계 문서의 버전이 틀렸다. 문서를 고쳤다. |
| D3 | 유형별 요약을 "표"로 더한다 | 유형마다 카드 하나에 누적 요약을 넣었다 | 화면 폭이 최대 520px이라 여섯 열짜리 표가 가로로 넘친다. 받아들인다. |
| D4 | 운영별 표에 현장 인원·방문 확인 열을 더한다 | 열을 더하면서 기존의 유형·운영자 열을 콘텐츠 칸의 둘째 줄로 옮겼다 | 같은 이유(가로 넘침)다. 정보는 그대로다. 받아들인다. |
| D5 | `recordCheckin`의 순서: 상한 확인 → 중복 확인 | 중복 확인 → 상한 확인 | 상한에 닿은 뒤에도 이미 확인한 기기에는 "이미 확인했어요"로 답한다. 설계의 "같은 기기 값이 있으면 아무것도 바꾸지 않는다"와 맞는 쪽을 골랐다. 받아들인다. |
| D6 | `ensureDemoOutcomes(now)` | `ensureDemoOutcomes(log)`. 대상에 "수락된 지원서가 있다"는 조건을 더했다 | 시간을 쓰지 않아 인자를 뺐다. 지원서가 없는 슬롯은 운영이 아니므로 성과를 넣지 않는다. 받아들인다. |
| D7 | 운영자 화면에 누적 요약을 보여 준다 | 운영이 1회 이상일 때만 "내 성과" 구역을 보여 준다 | 운영이 없는 운영자에게 빈 구역을 보여 주지 않는다. 받아들인다. |
| D8 | 겹침 알림은 "슬롯을 올린 직후" | 취소되지 않은 모든 상태에서 보여 준다. 운영이 끝난 슬롯에는 과거형으로 적는다 | 설계의 "한 번의 운영" 표에 "시간이 겹친 슬롯"이 들어 있어 운영 뒤에도 보여 준다. 받아들인다. |
| D9 | 없는 코드는 404 | 화면에는 "찾을 수 없음"이 나오지만 응답 코드는 200이다 | 이 앱의 모든 화면이 로딩 화면을 먼저 흘려 보내는 구조라, 본문에서 `notFound()`를 불러도 응답 코드는 이미 200으로 나간 뒤다. 기존 화면(`/events/[id]` 등)도 같다. 방문 확인 화면에는 검색 제외(`robots`)를 걸어 두었다. 받아들인다. |
| D10 | (설계에 없음) | `findCheckinTarget`이 `contentType`도 돌려준다. `summarizeByType`, `checkinUrl`을 더했다. 브라우저 저장 값은 `{ token, done }` 형태다 | 화면을 만드는 데 필요한 작은 추가다. |
| D12 | 방문 확인 뒤 콘텐츠 상세 화면으로 이동 | 밤 도장판(`/stamps?from=`)으로 이동한다 | 설계 승인 뒤 사용자 요청으로 밤 도장판을 더했다. 설계 문서의 해당 문장을 고쳤다. 밤 도장판은 금붕어 검토를 거치지 않았고, 결정은 README의 "밤 도장판"에 적었다. 도장은 기기에만 두므로 이 설계의 "슬롯 사이를 이어 붙이는 기기 식별자를 두지 않는다"는 Non-Goal은 그대로 지켜진다. |
| D13 | 선택 문항의 검증 방식은 정하지 않음 | 고르지 않은 라디오 버튼은 폼에 키가 없어서 처음 구현이 방문 확인을 거부했다. 변환 앞에 optional을 두어 고쳤다 | 문항을 건너뛰는 E2E를 더하면서 발견했다. 단위 테스트를 추가했다. |
| D11 | (설계에 없음) | 효과 리포트의 운영별 표를 키보드로 넘길 수 있게 초점을 받게 했다 | 접근성 검사(axe)가 가로 스크롤 영역을 지적했다. |

## 설계에는 있지만 테스트하지 못한 것

| 항목 | 상태 |
| --- | --- |
| CUJ 2의 "요청을 직접 보내도 서버가 거부한다" | 화면과 서버가 같은 `checkinWindow`를 쓰고, 서버 쪽 호출(`recordCheckin`)에서 판정한다. 판정 함수는 단위 테스트가 덮는다. 서버 액션에 요청을 직접 보내는 E2E는 없다. |
| "방문 확인이 끝났어요"(종료 2시간 뒤) | 단위 테스트만 있다. E2E로 만들려면 과거의 실제 슬롯이 필요한데 화면으로는 만들 수 없다. |
| 슬롯당 상한 1,000건, 요청 제한 300회 | 테스트가 없다. |
| CUJ 6(겹침 알림) | 시드된 심사 슬롯에서 화면으로 확인했다. 자동 테스트는 없다. |
| 동시에 두 번 누를 때의 유일 제약 충돌 처리 | 테스트가 없다. |

## 남은 위험

[금붕어 검토 보고서](goldfish_review_report.md)의 "남은 위험"과 같다. 구현하면서 새로 생긴 것은 없다.
