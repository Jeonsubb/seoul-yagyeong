# 야간 성과 루프

*   **Author:** Jeonsubb
*   **Status:** Approved (금붕어 검토 반영, 채택 여부는 작성자가 결정)
*   **Date:** 2026-12-01
*   **검토 기록:** [개념 문서](_egm/concepts_brief.md), [금붕어 검토 보고서](_egm/goldfish_review_report.md), [구현 대조 보고서](_egm/2026-12-01_DRIFT_REPORT.md)

--------------------------------------------------------------------------------

## Overview

서울야경은 서울의 야간 거점이 비어 있는 밤 시간대를 올리고, 청년 운영자가 지원해 확정되면 그 콘텐츠를 시민에게 보여 주는 웹앱이다. 전체 구조는 [README](../../README.md)에 있다.

이 문서는 플랫폼이 "슬롯이 확정됐는가"가 아니라 "그 밤에 실제로 무슨 일이 일어났는가"를 기록하고, 그 기록을 다음 심사와 슬롯 등록에 쓰게 하는 기능을 설계한다.

### 이 문서에서 쓰는 말

| 말 | 뜻 |
| --- | --- |
| 거점 | 상인회 등이 운영하는 야간 장소. 코드에서는 `Place` |
| 거점 관리자 | 거점과 슬롯을 올리고 지원자를 심사하는 사람(상인회, 자치구 담당자). 줄여서 "관리자" |
| 운영자 | 슬롯에 지원해 콘텐츠를 여는 사람(청년 창업자, 강사, 공연팀, 셀러) |
| 슬롯 | 거점의 특정 날짜·시간대 자리. 코드에서는 `Slot` |
| 지원서 | 운영자가 슬롯에 낸 신청. 코드에서는 `Application`. 수락된 지원서에 콘텐츠 이름과 유형이 들어 있다 |
| 콘텐츠 유형 | 공연, 클래스, 전시, 물품 판매, 체험 다섯 가지. `Application.contentType` |
| 슬롯 상태 | 모집중 → 심사중 → 확정 → 운영완료 → 정산완료. 어느 단계에서든 취소될 수 있다. 확정된 슬롯은 종료 시각이 지나면 자동으로 운영완료가 된다 |
| 운영 | 수락된 지원서가 있고 상태가 운영완료 또는 정산완료인 슬롯 하나. 운영자가 콘텐츠를 실제로 연 한 번의 밤이다 |
| 방문 확인 | 시민이 현장의 QR을 찍고 "다녀왔어요"를 누른 기록 1건 |
| 현장 기록 | 운영이 끝난 뒤 관리자가 적는 현장 인원, 상인 반응, 민원 건수 |
| 성과 요약 | 방문 확인과 현장 기록으로 계산한 수치 묶음 |
| 예시 운영 | 슬롯 또는 그 거점이 시연용 예시(`isSample = true`)인 운영. 화면에 "예시"로 표시한다 |
| 구역 지표 | 기존 효과 리포트가 쓰는, 거점 근처 "실시간 도시데이터 장소"의 인구와 카드 결제 |
| 수집기 | 공공데이터를 주기적으로 받아 오는 별도 프로세스(`src/collector/main.ts`). 예시 일정도 매시간 보충한다 |

## The Problem

콘텐츠(업체)가 늘어난다고 야간경제가 활성화된다는 보장이 없다. 콘텐츠를 늘려도 활성화가 일어나지 않는 경로는 네 가지다.

1. **안 온다.** 슬롯은 찼는데 사람이 오지 않는다.
2. **원래 올 사람만 본다.** 이미 그 근처에 올 예정이던 사람이 구경만 했다면 밤 방문이 늘어난 것이 아니다.
3. **흘러나가지 않는다.** 콘텐츠만 보고 바로 귀가해서 주변 가게의 매출로 이어지지 않는다.
4. **역효과가 난다.** 같은 시간대에 콘텐츠가 겹쳐 손님을 나눠 갖거나, 소음·쓰레기로 상인의 반감을 산다.

지금 구현은 이 넷을 가려내지 못한다. 효과 리포트(`src/lib/domain/report.ts`)는 거점보다 훨씬 넓은 구역 지표를 비교한다. 시민의 방문 기록은 서버에 없다(시민이 남길 수 있는 것은 신고뿐이다). 심사 화면(`src/app/manage/slots/[id]/page.tsx`)은 운영자의 별점과 운영 횟수만 보여 준다.

해결 방향은 운영마다 네 경로에 대응하는 최소한의 기록을 남기고, 그 기록을 심사·리포트·슬롯 화면에서 보이게 하는 것이다.

| 경로 | 남기는 기록 | 누가 |
| --- | --- | --- |
| 안 온다 | 현장 인원 | 관리자 |
| 원래 올 사람만 본다 | "오늘 여기 온 이유" 응답 | 시민 |
| 흘러나가지 않는다 | 이 콘텐츠 때문에 온 사람의 "이어서 어디로" 응답 | 시민 |
| 역효과가 난다 | 상인 반응, 민원 건수, 같은 거점에서 시간이 겹친 슬롯 수 | 관리자, 시스템 |

## Goals

*   시민이 로그인 없이, 현장 QR을 찍고 한 번 눌러 방문 확인을 남길 수 있다. 두 문항은 선택이다.
*   관리자가 운영이 끝난 슬롯에 현장 기록을 남길 수 있다.
*   한 번의 운영, 운영자 누적, 거점의 콘텐츠 유형별로 성과 요약을 볼 수 있다. 비율은 응답이 20건 이상일 때만 범위와 함께 보여 주고, 그 전에는 건수만 보여 준다.
*   심사 화면에서 지원자의 과거 성과 요약을 볼 수 있다. 기록이 없는 운영자는 "신규"로 표시한다.
*   운영자가 관리자에게 보이는 것과 같은 자기 성과 요약을 볼 수 있다.
*   관리자가 슬롯을 올린 직후, 같은 거점에서 시간이 겹치는 슬롯이 있는지 알 수 있다.
*   예시 운영의 기록은 실제 운영의 집계에 섞이지 않는다.

## Non-Goals

*   "효과 있음/없음" 같은 등급이나 순위. 원수치와 표본 수, 범위만 보여 준다.
*   슬롯별 목표 설정, 플랫폼 전체의 공개 통계 화면, 시민 화면의 통계 표시.
*   결제 연동, 가게별 매출 수집.
*   슬롯 사이를 이어 붙이는 기기 식별자, 재방문 집계, GPS.
*   방문 확인의 현장성 보장. QR 주소가 퍼지면 현장 밖에서도 찍을 수 있다.
*   인근 다른 거점과의 시간 겹침. 같은 거점 안에서만 본다.
*   인과 추정. 날씨·요일 같은 다른 요인을 분리하지 않는다.

## Open Questions

*   **현장성**: 고정 QR 대신 관리자 화면에 몇 분마다 바뀌는 코드를 띄우면 현장 밖 응답을 줄일 수 있다. 현장에 화면 기기가 있어야 해서 이번에는 넣지 않았다.
*   **이의 제기**: 관리자가 적은 상인 반응이나 민원에 운영자가 이의를 낼 경로가 없다. 운영자는 자기 수치를 볼 수 있을 뿐이다.
*   **보관 기한**: 방문 확인 기록을 언제 지울지 정하지 않았다. 지금은 지우지 않는다.

## Critical User Journeys (CUJs)

### CUJ 1: 시민이 방문 확인을 남긴다

*   **Given**: 확정된 실제 슬롯이 있고, 지금이 방문 확인 시간 안이다(기준값은 "기준값" 표). 시민은 로그인하지 않았다.
*   **When**: 시민이 현장의 QR을 찍어 `/c/{코드}`를 열고, 원하면 두 문항에 답한 뒤 "다녀왔어요"를 누른다.
*   **Then**: 방문 확인 1건이 저장된다. 같은 브라우저로 다시 열면 "이미 확인했어요"가 보이고 건수는 늘지 않는다. 시민은 밤 도장판(`/stamps?from={슬롯 id}`)으로 이동한다. (처음 설계는 콘텐츠 상세 화면이었고, 밤 도장판을 더하면서 바꿨다. README의 "밤 도장판" 참고.)

### CUJ 2: 시간이 맞지 않으면 방문 확인을 받지 않는다

*   **Given**: 확정된 실제 슬롯이 있고, 지금이 방문 확인 시간 밖이다.
*   **When**: 시민이 `/c/{코드}`를 연다.
*   **Then**: "아직 열리지 않았어요" 또는 "방문 확인이 끝났어요"가 보이고 제출 버튼이 없다. 요청을 직접 보내도 서버가 거부한다.

### CUJ 3: 관리자가 현장 기록을 남기고 성과를 본다

*   **Given**: 관리자가 자기 거점의 운영완료 슬롯 화면에 있다.
*   **When**: 현장 인원, 상인 반응, 민원 건수를 적고 저장한다.
*   **Then**: 그 화면의 성과 요약에 현장 인원, 방문 확인 건수와 참여율, 두 문항의 응답이 보인다. 응답이 20건 이상인 문항은 비율과 범위가 함께 보이고, 20건 미만이면 건수만 보인다.

### CUJ 4: 관리자가 지원자의 과거 성과를 보고 심사한다

*   **Given**: 심사중인 슬롯에 지원자가 둘 있다. 한 명은 운영 이력이 있고 한 명은 없다.
*   **When**: 관리자가 지원자 비교 화면을 연다.
*   **Then**: 이력이 있는 지원자에게는 "운영 n회"와 성과 요약이 보이고 "자가 응답"이라고 적혀 있다. 이력이 없는 지원자에게는 "신규 · 아직 운영 기록이 없어요"가 보인다.

### CUJ 5: 예시 슬롯에서 흐름을 체험한다

*   **Given**: 시연용 예시 슬롯이 확정 상태다. 지금은 그 슬롯의 운영 시간이 아니다.
*   **When**: 관리자가 슬롯 화면에 보이는 방문 확인 주소를 다른 브라우저에서 열고 "다녀왔어요"를 누른다.
*   **Then**: 예시 슬롯은 시간 제한 없이 받는다. 방문 확인 화면에 "예시"가 표시된다. 관리자 화면의 방문 확인 건수가 1 늘어난다. 이 기록은 실제 운영의 집계에 들어가지 않는다.

### CUJ 6: 관리자가 겹치는 슬롯을 알게 된다

*   **Given**: 거점에 12월 5일 19:00~22:00 슬롯이 이미 있다.
*   **When**: 관리자가 같은 거점에 12월 5일 20:00~22:30 슬롯을 올린다.
*   **Then**: 슬롯은 만들어지고, 새 슬롯 화면에 "같은 시간대에 이 거점의 다른 슬롯이 1개 있어요"가 보인다.

## Technical Plan (Architecture)

### 흐름

```text
[관리자] 확정된 슬롯 화면을 연다 ──> Slot.checkinCode가 없으면 만든다 ──> QR과 주소를 보여 준다
[관리자] QR을 인쇄해 현장에 붙인다
[시민]   QR ──> /c/{code} ──> 방문 확인 저장 ──> Checkin
[관리자] 운영이 끝난 뒤 현장 기록 저장 ──> SlotOutcome

조회할 때 계산한다(저장하지 않는다):
Checkin + SlotOutcome ──> src/lib/domain/outcome.ts ──> 성과 요약
   ├─ 슬롯 화면 (관리자)      한 번의 운영
   ├─ 심사 화면 (관리자)      지원자별 누적
   ├─ 효과 리포트 (관리자)    운영별 표와 콘텐츠 유형별 요약
   └─ 내 활동 (운영자)        내 누적
```

### 기준값

이 표가 유일한 기준이다. 코드에서는 `src/lib/domain/outcome.ts`의 상수로 둔다.

| 이름 | 값 | 뜻 |
| --- | --- | --- |
| `CHECKIN_OPENS_BEFORE_MIN` | 30 | 시작 몇 분 전부터 방문 확인을 받는가 |
| `CHECKIN_CLOSES_AFTER_MIN` | 120 | 종료 몇 분 뒤까지 받는가 |
| `MIN_RESPONSES_FOR_RATE` | 20 | 비율을 보여 주는 최소 응답 수 |
| `MAX_CHECKINS_PER_SLOT` | 1000 | 슬롯 하나가 받는 방문 확인의 상한 |
| 요청 제한 `checkin` | 10분에 300회 | 같은 IP·같은 코드 기준. 과도한 요청을 막는 용도다 |

### 데이터 모델

기존 테이블은 `Slot`에 열 하나만 더한다. 나머지는 새 테이블이다. 기존 데이터를 바꾸지 않는다.

| 대상 | 필드 | 설명 |
| --- | --- | --- |
| `Slot.checkinCode` | 문자열, 선택, 유일 | 방문 확인 주소에 쓰는 임의 코드. 슬롯 id와 다르다 |
| `Checkin` | `id`, `slotId`, `deviceHash`, `reason?`, `nextAction?`, `createdAt` | 방문 확인 1건. `(slotId, deviceHash)`가 유일하다 |
| `SlotOutcome` | `id`, `slotId`(유일), `headcount?`, `merchantReaction?`, `complaintCount?`, `createdAt`, `updatedAt` | 현장 기록. 슬롯당 하나. 세 값 모두 비울 수 있다 |

값의 종류는 다음과 같다.

*   `reason` (오늘 여기 온 이유는?): `FOR_CONTENT` 이 콘텐츠 때문에 / `ALREADY_HERE` 원래 근처에 올 예정
*   `nextAction` (이어서 어디로 가나요?): `DINING` 근처에서 식사·술 / `CAFE` 근처 카페 / `SHOPPING` 근처 쇼핑 / `OTHER_CONTENT` 다른 콘텐츠 구경 / `HOME` 바로 귀가
*   `merchantReaction` (주변 상인 반응): `HELPED` 도움 됨 / `NEUTRAL` 영향 없음 / `HURT` 방해 됨

현장에서 묻기 때문에 `nextAction`은 한 일이 아니라 할 예정이다. 화면에도 "예정"이라고 적는다.

슬롯이 지워지면 `Checkin`과 `SlotOutcome`도 함께 지워진다. 기록에는 예시 여부를 저장하지 않는다. 예시 여부는 그 슬롯과 거점에서 판정한다.

### 기기 구분과 개인정보

*   브라우저는 슬롯마다 다른 임의 값을 만들어 저장소에 둔다(`localStorage`의 `bamjari:checkin:{코드}`). 방문 확인을 보낼 때 이 값을 함께 보낸다. 서버는 여러 슬롯에 걸친 같은 값을 받지 않는다.
*   서버는 `HMAC-SHA256(SESSION_SECRET, "checkin:" + slotId + ":" + 값)`만 `deviceHash`로 저장한다.
*   저장소를 지우거나 다른 브라우저를 쓰면 새 기기로 잡힌다. `SESSION_SECRET`을 바꾸면 기존 값과 맞지 않게 된다. 둘 다 받아들인다.
*   IP 주소, 이름, 연락처, 위치 좌표는 저장하지 않는다. 요청 제한의 IP 카운터는 프로세스 메모리에만 있고 시간이 지나면 사라진다.
*   방문 확인 화면에 "기기를 구분하는 값만 저장해요. 누구인지는 저장하지 않아요."라고 적는다.

### 방문 확인을 받는 조건

서버가 판정한다. 화면은 같은 함수(`checkinWindow`)의 결과를 보여 준다.

| 순서 | 조건 | 어긋나면 보여 주는 말 |
| --- | --- | --- |
| 1 | 코드에 해당하는 슬롯이 있고 거점이 공개 상태다 | 화면: 찾을 수 없음(404) |
| 2 | 슬롯 상태가 취소가 아니다 | "취소된 일정이에요." |
| 3 | 슬롯 상태가 확정, 운영완료, 정산완료 중 하나다 | "아직 확정되지 않은 일정이에요." |
| 4 | 실제 슬롯이면 시작 30분 전 이후다 | "아직 열리지 않았어요." |
| 5 | 실제 슬롯이면 종료 2시간 뒤 이전이다 | "방문 확인이 끝났어요." |
| 6 | 그 슬롯의 방문 확인이 1,000건 미만이다 | "방문 확인이 마감됐어요." |

*   예시 슬롯(슬롯 또는 거점이 예시)은 4, 5번을 건너뛴다.
*   시간은 슬롯의 `startAt`·`endAt`로 판정한다. 상태가 확정에서 운영완료로 넘어가는 시점과 무관하다.
*   같은 `deviceHash`가 이미 있으면 아무것도 바꾸지 않고 "이미 확인했어요"로 답한다. 응답을 고칠 수 없다.
*   방문 확인은 서버 액션으로 받는다. 화면을 여는 것만으로는 기록되지 않는다.

### 성과 요약의 계산

`src/lib/domain/outcome.ts`에 순수 함수로 둔다. 조회할 때마다 계산하고 저장하지 않는다.

**한 번의 운영**

| 수치 | 계산 | 보여 주는 조건 |
| --- | --- | --- |
| 현장 인원 | `headcount` | 값이 있을 때. 없으면 "기록 없음" |
| 방문 확인 | `Checkin` 건수 | 항상 |
| 참여율 | 방문 확인 ÷ 현장 인원 | 현장 인원이 1 이상일 때 |
| 이 콘텐츠 때문에 왔어요 | `FOR_CONTENT` ÷ `reason` 응답 수 | 분모 20건 이상이면 비율과 범위, 미만이면 건수 |
| 그중 근처에서 더 쓸 예정 | `FOR_CONTENT`이면서 `DINING`·`CAFE`·`SHOPPING` ÷ `FOR_CONTENT`이면서 `nextAction`에 답한 수 | 위와 같음 |
| 상인 반응 | `merchantReaction` | 값이 있을 때 |
| 민원 | `complaintCount` | 값이 있을 때. 없으면 "기록 없음" |
| 시간이 겹친 슬롯 | 같은 거점에서 시간이 겹치고 취소되지 않은 다른 슬롯 수 | 1개 이상일 때 |
| 확인 필요 | 현장 인원이 있고 방문 확인이 현장 인원보다 많다 | 해당할 때 경고 |

*   `OTHER_CONTENT`와 `HOME`은 "근처에서 더 쓸 예정"에 넣지 않는다.
*   범위는 95% 윌슨 구간이다. 예: 응답 30건 중 18건이면 "60% (범위 42~75%)".
*   모든 성과 요약에 "방문 확인은 자가 응답이에요"라고 적는다.

**누적(운영자, 콘텐츠 유형)**

| 수치 | 계산 |
| --- | --- |
| 운영 횟수 | 대상에 해당하는 운영의 수 |
| 기록된 운영 | 그중 현장 인원이 적힌 운영의 수. "기록 n/m회"로 보여 준다 |
| 운영당 현장 인원 | 현장 인원의 중앙값 |
| 방문 확인, 두 비율 | **현장 인원이 적혀 있고 방문 확인이 현장 인원을 넘지 않는 운영**의 기록만 모아 계산한다 |
| 상인 반응 | 도움/영향 없음/방해 건수 |
| 민원 | 민원이 적힌 운영의 합계와 그 운영 수 |

누적에서 현장 인원이 없는 운영과 "확인 필요" 운영의 시민 응답을 빼는 이유는, 관리자의 기록과 대조할 수 없는 응답을 심사에 쓰지 않기 위해서다. 누군가 남의 슬롯을 가짜 응답으로 채우면 방문 확인이 현장 인원을 넘게 되어 누적에서 빠진다.

### 예시 운영과 실제 운영의 분리

기준은 하나다. **운영이 예시인가** = 슬롯 또는 그 거점의 `isSample`이 `true`인가.

| 화면 | 포함하는 운영 |
| --- | --- |
| 슬롯 화면의 성과 요약 | 그 슬롯 하나. 예시면 "예시" 표시 |
| 심사 화면의 지원자 누적 | 심사 대상 슬롯이 예시면 예시 운영만, 실제면 실제 운영만 |
| 운영자의 내 성과 | 계정이 예시(`User.isSample`)면 예시 운영만, 실제면 실제 운영만 |
| 거점 리포트 | 그 거점의 운영. 거점이 예시면 "예시" 표시 |

*   심사 화면의 기존 "완료한 운영 n회"는 이 누적의 운영 횟수로 바꾼다. 한 카드 안에서 두 숫자가 어긋나지 않게 하려는 것이다. 별점은 기존 그대로 둔다.
*   시드가 만드는 예시 성과는 콘텐츠 유형과 거점에 관계없이 같은 분포에서 뽑는다. 어떤 유형이 더 효과적인 것처럼 보이는 값을 만들지 않는다.

### 화면

| 경로 | 바뀌는 것 |
| --- | --- |
| `/c/[code]` (새로 만듦, 공개) | 방문 확인 화면 |
| `/manage/slots/[id]` | 확정 이후: QR과 주소, 방문 확인 건수, 겹침 알림. 운영완료 이후: 현장 기록 입력, 성과 요약. 모집중·심사중: 겹침 알림, 지원자별 누적 |
| `/manage/places/[id]/report` | 운영별 표에 성과 열, 콘텐츠 유형별 요약 |
| `/operator` | 내 성과 요약 |

QR은 관리자의 슬롯 화면에만 나온다. 관리자가 "인쇄" 버튼으로 뽑아 현장에 붙인다.

### 권한

*   방문 확인: 누구나. 로그인이 필요 없다.
*   현장 기록 저장: 그 거점을 관리할 수 있는 사람(`canManagePlace`)만. 슬롯이 운영완료 또는 정산완료일 때만.
*   운영자의 누적 성과: 심사하는 관리자와 운영자 본인이 본다. 어느 거점에서 쌓인 기록인지는 관리자에게 보여 주지 않는다.

### 기존 흐름과의 관계

*   슬롯 상태 흐름은 바꾸지 않는다. 현장 기록은 정산의 전제 조건이 아니다.
*   슬롯 확정 처리(`confirmApplication`)는 고치지 않는다.
*   기존 효과 리포트의 구역 지표는 그대로 두고 "참고"로 남긴다.

### 새 의존성

QR을 만드는 `qrcode` 패키지(MIT)를 서버에서만 쓴다. QR 부호화(오류 정정 포함)를 직접 구현하는 것보다 검증된 패키지를 쓰는 편이 안전하다. 브라우저 번들에는 들어가지 않는다.

## Alternatives Considered

### Alternative A: 슬롯별 목표와 등급 판정

*   **Pros**: "효과 확인"이라는 한 줄로 읽기 쉽다.
*   **Cons**: 기준선을 계산할 자료가 없고, 한 번의 운영으로는 표본이 작아 등급이 흔들린다.
*   **Reason for Rejection**: Rejected by author: 금붕어 검토에서 측정 타당성이 Blocker로 지적됐다.

### Alternative B: 콘텐츠 상세 화면에 "다녀왔어요" 버튼

*   **Pros**: QR이 필요 없고 시연이 쉽다.
*   **Cons**: 집에서도 누를 수 있어 방문 기록이라는 뜻이 사라진다.
*   **Reason for Rejection**: Rejected by author: 예시 슬롯의 시간 제한을 푸는 것으로 시연 문제를 따로 해결했다.

### Alternative C: 여러 슬롯에 걸친 기기 식별자로 재방문 집계

*   **Pros**: 재방문율은 활성화의 좋은 지표다.
*   **Cons**: 가명 식별자의 야간 위치 이력이 된다. 이 서비스에는 개인정보 처리방침 화면이 없다.
*   **Reason for Rejection**: Rejected by author: 개인정보 부담이 얻는 것보다 크다.

### Alternative D: 성과를 슬롯 종료 시점에 계산해 저장

*   **Pros**: 조회가 빠르다.
*   **Cons**: 현장 기록을 나중에 고치면 저장된 값과 어긋난다.
*   **Reason for Rejection**: Rejected by author: 자료가 작아 조회할 때 계산해도 충분하다.

### Alternative E: 성과를 심사에 쓰지 않고 거점·유형 단위로만 보여 주기

*   **Pros**: 운영자가 수치를 부풀릴 유인이 사라진다.
*   **Cons**: "효과가 확인된 것을 더 연다"는 되먹임이 끊긴다. 관리자는 다시 별점과 횟수만 보고 고르게 된다.
*   **Reason for Rejection**: Rejected by author: 되먹임이 이 설계의 목적이다. 대신 합계가 아니라 운영당 값을 보여 주고, 관리자의 현장 인원과 대조되지 않는 응답은 누적에서 빼고, "자가 응답"이라고 적는다.

### Alternative F: 플랫폼 전체의 공개 통계 화면

*   **Pros**: 서비스의 관점을 한 화면으로 보여 준다.
*   **Cons**: 실제 기록이 쌓이기 전에는 비어 있고, 예시로 채우면 유형 간 차이가 없어 정보가 없다.
*   **Reason for Rejection**: Rejected by author: 금붕어 검토에서 범위 확대로 지적됐다.

--------------------------------------------------------------------------------

## Non-Functional Requirements

*   **개인정보**: "기기 구분과 개인정보" 절을 따른다.
*   **악용**: 로그인 없는 쓰기다. 슬롯마다 다른 기기 값, 슬롯당 상한, 요청 제한, 현장 인원과의 대조를 둔다. 그래도 현장 인원을 넘지 않는 범위의 조작은 잡지 못한다. 수치를 등급이나 순위로 바꾸지 않는다.
*   **되돌리기**: 스키마 변경은 추가뿐이다. 기존 코드에서 고치는 것은 화면 세 곳과 시드다.

--------------------------------------------------------------------------------

## Detailed Implementation Plan

### 1. 스키마

`prisma/schema.prisma`를 고치고 `npx prisma migrate dev --name night_outcome_loop`로 마이그레이션을 만든다.

*   `Slot`에 `checkinCode String? @unique`, 관계 `checkins Checkin[]`, `outcome SlotOutcome?`를 더한다.
*   enum `VisitReason { FOR_CONTENT ALREADY_HERE }`, `NextAction { DINING CAFE SHOPPING OTHER_CONTENT HOME }`, `MerchantReaction { HELPED NEUTRAL HURT }`.
*   모델 `Checkin`: `id`(cuid), `slotId`, `slot`(onDelete: Cascade), `deviceHash String`, `reason VisitReason?`, `nextAction NextAction?`, `createdAt`. `@@unique([slotId, deviceHash])`.
*   모델 `SlotOutcome`: `id`(cuid), `slotId String @unique`, `slot`(onDelete: Cascade), `headcount Int?`, `merchantReaction MerchantReaction?`, `complaintCount Int?`, `createdAt`, `updatedAt`.

### 2. 순수 규칙: `src/lib/domain/outcome.ts` (새 파일)

*   "기준값" 표의 상수.
*   `checkinWindow(slot: { status, startAt, endAt, sample: boolean }, now: Date)`: `{ ok: true }` 또는 `{ ok: false, code: 'CANCELLED' | 'NOT_CONFIRMED' | 'TOO_EARLY' | 'CLOSED', reason: string }`. `reason`은 "방문 확인을 받는 조건" 표의 말이다.
*   `rate(k: number, n: number)`: `n < MIN_RESPONSES_FOR_RATE`이면 `null`, 아니면 `{ pct, low, high }`. 셋 다 반올림한 정수 %이고 윌슨 95% 구간이다.
*   `RunRecord`: 한 운영의 원자료. `{ checkins: { reason, nextAction }[], outcome: { headcount, merchantReaction, complaintCount } | null }`.
*   `summarizeRun(run: RunRecord)`: 한 번의 운영 표의 수치를 담은 `RunSummary`. `needsCheck`(확인 필요)를 포함한다.
*   `summarizeRuns(runs: RunRecord[])`: 누적 표의 수치를 담은 `CumulativeSummary`. 포함 규칙(현장 인원이 있고 확인 필요가 아닌 운영만 응답에 포함)을 여기서 적용한다.
*   라벨 상수 `VISIT_REASON_LABEL`, `NEXT_ACTION_LABEL`, `MERCHANT_REACTION_LABEL`.
*   단위 테스트: `tests/unit/outcome.test.ts`.

### 3. 서비스: `src/lib/services/outcomes.ts` (새 파일)

`ServiceError`는 `src/lib/services/slots.ts`에서 가져온다. 반대 방향의 import는 만들지 않는다.

*   `ensureCheckinCode(slotId): Promise<string>`: 코드가 없으면 `randomBytes(8).toString('base64url')`로 만든다. `updateMany({ where: { id, checkinCode: null } })`로 써서 동시에 열려도 덮어쓰지 않고, 다시 읽어 돌려준다.
*   `deviceHashFor(slotId, token)`: `createHmac('sha256', env.sessionSecret).update('checkin:' + slotId + ':' + token)`.
*   `findCheckinTarget(code)`: 코드로 슬롯을 찾아 `{ slot, sample, title }`을 돌려준다. 거점이 공개 상태가 아니거나 수락된 지원서가 없으면 `null`.
*   `recordCheckin(code, token, answers, now): Promise<{ slotId: string; already: boolean }>`: `findCheckinTarget` → `checkinWindow` → 상한 확인 → 이미 있으면 `already: true`, 없으면 만든다. 유일 제약 충돌도 `already: true`로 처리한다. 어긋나면 표의 말로 `ServiceError`를 던진다.
*   `saveOutcome(actor, slotId, input, flags)`: 슬롯과 거점을 읽어 `canManagePlace`를 확인한다(`flags`는 그 함수에 넘기는 기능 플래그다). 상태가 운영완료·정산완료가 아니면 "운영이 끝난 뒤에 기록할 수 있어요."로 거부한다. `upsert`한다.
*   `loadRuns(where)`: 운영을 읽어 `{ slotId, operatorId, contentType, title, startAt, sample, record: RunRecord }[]`를 돌려준다. 조인 기준은 "상태가 운영완료·정산완료이고 수락된 지원서가 하나 있는 슬롯"이다. 운영자와 콘텐츠 유형은 그 지원서에서 가져온다.
*   `slotRunSummary(slotId)`: 한 슬롯의 `RunSummary`와 방문 확인 건수. 상태와 무관하게 계산한다(확정 상태에서도 건수를 보여 주기 위해서다).
*   `operatorSummaries(operatorIds, sample: boolean): Map<operatorId, CumulativeSummary>`: 예시 여부가 `sample`과 같은 운영만 포함한다.
*   `placeRuns(placeId, since: Date)`: 그 거점에서 `since` 이후에 시작한 운영 목록과 운영별 `RunSummary`.
*   `overlappingSlotCount(placeId, startAt, endAt, excludeSlotId)`: 같은 거점에서 `startAt < 상대 endAt`이고 `endAt > 상대 startAt`이며 상태가 취소가 아닌 다른 슬롯의 수.

### 4. 입력 검증과 서버 액션

*   `src/lib/validation.ts`: `checkinSchema`(`token` 16~64자, `reason`·`nextAction` 선택), `outcomeSchema`(`headcount` 0~100000 정수 선택, `merchantReaction` 선택, `complaintCount` 0~999 정수 선택). 빈 문자열은 "비움"으로 본다.
*   `src/lib/rate-limit.ts`의 `LIMITS`에 `checkin: { limit: 300, windowMs: 10분 }`. `limitOrMessage('checkin', code)`로 쓴다.
*   `src/app/actions/citizen.ts` (새 파일): `checkinAction(code, prev, formData)`. 성공하면 `{ ok: true, celebrate: 'checkedIn', goto: '/stamps?from={slotId}' }`. 이미 확인한 경우 `{ ok: true, message: '이미 확인했어요.', goto: ... }`.
*   `src/app/actions/manage.ts`에 `saveOutcomeAction(slotId, prev, formData)`를 더한다. 성공 메시지는 "현장 기록을 저장했어요."
*   `ActionState.celebrate`에 `'checkedIn'`을 더한다. `src/components/forms/ActionForm.tsx`의 문구는 제목 "다녀갔구나!", 본문 "알려 줘서 고마워."

### 5. 화면

*   `package.json`에 `qrcode` 1.5.4와 `@types/qrcode` 1.5.6을 정확한 버전으로 더하고 `package-lock.json`을 갱신한다.
*   `src/lib/qr.ts` (새 파일): `qrSvg(text)`가 `QRCode.toString(text, { type: 'svg', margin: 1, errorCorrectionLevel: 'M' })`의 결과를 돌려준다. 주소는 `env.appUrl + '/c/' + code`다.
*   `src/app/c/[code]/page.tsx` (새 파일): 콘텐츠 이름, 거점, 시간, 예시 표시. `checkinWindow`가 열려 있으면 폼, 아니면 그 말을 보여 준다. `robots: { index: false }`.
*   `src/components/forms/CheckinForm.tsx` (새 파일): 두 문항(라디오 칩)과 "다녀왔어요" 버튼. 기기 값은 `crypto.randomUUID()`로 만들어 `localStorage`의 `bamjari:checkin:{code}`에 둔다. 저장소를 쓸 수 없으면 그때그때 새 값을 쓴다. 저장소에 "확인 완료" 표시가 있으면 폼 대신 "이미 확인했어요"를 보여 준다.
*   `src/components/OutcomeSummaryView.tsx` (새 파일): `RunSummaryView({ summary })`와 `CumulativeSummaryView({ summary, compact })`. 기존 `StatTile`(`src/components/charts/Meter.tsx`), `SampleBadge`, `Notice`를 쓴다.
*   `src/components/forms/OutcomeForm.tsx` (새 파일): 현장 인원(숫자), 상인 반응(라디오), 민원 건수(숫자), "현장 기록 저장" 버튼.
*   `src/app/manage/slots/[id]/page.tsx`: (a) 확정·운영완료·정산완료이면 `ensureCheckinCode`로 코드를 얻어 QR(SVG를 `role="img"`와 대체 텍스트를 가진 요소에 넣는다), 주소, 방문 확인 건수, 인쇄 버튼(`src/components/PrintButton.tsx`)을 보여 준다. (b) `overlappingSlotCount`가 1 이상이면 알림. (c) 운영완료·정산완료이면 `OutcomeForm`과 `RunSummaryView`. (d) 지원자 카드에서 기존 `doneCounts` 조회를 `operatorSummaries(operatorIds, sample)`로 바꾸고 `CumulativeSummaryView compact`를 보여 준다. 운영이 0회면 "신규 · 아직 운영 기록이 없어요".
*   `src/app/manage/places/[id]/report/page.tsx`: `placeRuns`로 "콘텐츠 운영 기록" 표에 현장 인원·방문 확인 열을 더하고, 그 아래에 콘텐츠 유형별로 `summarizeRuns`한 표를 더한다. 구역 지표 부분은 그대로 둔다.
*   `src/app/operator/page.tsx`: `operatorSummaries([user.id], user.isSample)`로 `CumulativeSummaryView`를 보여 준다.

### 6. 예시 데이터

`src/lib/seed/demo.ts`에 `ensureDemoOutcomes(now)`를 더한다.

*   대상: 예시 슬롯(`isSample`) 중 운영완료·정산완료이고 `SlotOutcome`이 없는 것.
*   난수: 기존 `mulberry32`를 쓴다. 씨앗은 `sampleKey` 문자열(없으면 슬롯 id)의 글자 코드를 누적한 정수다.
*   분포(모든 유형·거점에 같다): 현장 인원 40~120. 방문 확인은 현장 인원의 15~35%. `reason`은 80%가 답하고 그중 절반이 `FOR_CONTENT`. `nextAction`은 75%가 답하고 `DINING` 35%, `CAFE` 20%, `SHOPPING` 10%, `OTHER_CONTENT` 10%, `HOME` 25%. 상인 반응은 도움 45%, 영향 없음 45%, 방해 10%. 민원은 85%가 0건, 15%가 1건.
*   시드가 넣는 `deviceHash`는 `seed:{순번}`이다.
*   호출: `prisma/seed.ts`에서 `ensureDemoSchedule` 다음에, 수집기의 매시간 작업(`src/collector/main.ts`)에서 `ensureDemoSchedule`과 같은 조건(`env.demoRollingSchedule`) 안에서 호출한다.

### 7. 테스트

*   단위(`tests/unit/outcome.test.ts`): 시간 판정의 경계와 예시 예외, 비율과 구간, 20건 미만 처리, 교차 지표, 확인 필요 판정, 누적의 포함 규칙.
*   E2E(`tests/e2e/outcome.spec.ts`):
    *   예시 슬롯: 관리자 화면에서 방문 확인 주소를 읽어 새 브라우저에서 제출 → 관리자 화면의 건수가 1 늘어남 → 같은 브라우저로 다시 열면 "이미 확인했어요".
    *   실제 슬롯: 테스트가 `manager@yagyeong.example`로 새 거점(예시가 아님)을 만들고, 3일 뒤 슬롯을 올리고, 운영자가 지원하고, 관리자가 확정한다. 그 슬롯의 주소를 열면 "아직 열리지 않았어요"가 보인다.
    *   현장 기록: 운영완료 예시 슬롯에 저장하면 성과 요약에 현장 인원이 보인다.
    *   권한: 운영자 계정으로는 관리자 슬롯 화면에 들어갈 수 없다(기존 접근 제어).
*   접근성: `tests/e2e/a11y.spec.ts`의 관리자 화면 검사 뒤에 방문 확인 화면 검사를 더한다.

### 8. 문서

README(기능, 설계 결정, 알려진 한계), `docs/demo.md`(시연 순서), `docs/plan.md`(데이터 모델, 화면 목록)를 고친다.
