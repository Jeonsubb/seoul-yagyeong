# JSON API (`/api/v1`)

네이티브 앱(`/mobile`)이 웹과 같은 백엔드를 쓰기 위한 JSON API다. 시민, 셀러, 호스트가 웹 화면에서 하는 일을 같은 서비스 함수(`src/lib/services`)와 같은 검증 스키마(`src/lib/validation.ts`)로 처리한다. 운영자(ADMIN) 화면은 웹에만 있고 API가 없다.

이 문서의 응답 예시는 실행 중인 서버(시드 데이터)를 실제로 호출해 받은 값이다. 긴 문자열은 `…`로 줄였고, 배열은 첫 항목만 남기고 `// 모두 N개`로 적었다. 필드 이름은 구현과 같다.

## 1. 기본 규칙

### 주소

```
{서버 주소}/api/v1/{경로}        예: http://localhost:3000/api/v1/events
```

아래에서 경로는 `/api/v1`을 뺀 부분만 적는다.

### 응답 봉투

모든 응답은 JSON이고 모양이 하나다. 캐시하지 않는다(`Cache-Control: no-store`).

```jsonc
{ "ok": true, "data": { … } }                                            // 성공 (200, 만들었으면 201)
{ "ok": false, "message": "…", "fieldErrors": { "항목": "…" } }          // 실패. fieldErrors는 입력 오류일 때만 있다
```

`message`와 `fieldErrors`의 값은 사용자에게 그대로 보여 줄 수 있는 한국어 문장이다. 방문 확인(`/checkins`)만 `Accept-Language`(ko, en, ja)에 맞춰 준다.

서류 이미지(`GET /verifications/{id}/file`)만 성공했을 때 JSON이 아니라 이미지 바이트를 돌려준다.

### 상태 코드

| 코드 | 뜻 |
| --- | --- |
| 200, 201 | 성공. 201은 새로 만들었을 때 |
| 400 | 입력이 맞지 않음. 항목별 오류가 `fieldErrors`에 있다. 규칙에 어긋난 값(예: 시작 시각이 과거)은 `message`만 온다 |
| 401 | 로그인하지 않았거나 토큰이 만료됨 |
| 403 | 권한이 없거나 조건이 맞지 않음(남의 자리, 다른 역할, 이미 지원함, 승인 대기 계정 등). `message`에 이유가 있다 |
| 404 | 없는 대상, 없는 경로 |
| 409 | 지금 상태에서는 할 수 없음(모집중인데 수락, 운영 전인데 정산, 방문 확인 시간 밖 등) |
| 413 | 본문이 너무 큼(JSON 64KB, 사진 `meta.upload.maxBytes`) |
| 429 | 요청 제한을 넘음. `message`에 기다릴 시간(초)이 있다 |
| 500 | 서버 오류 |

### 값의 형식

- 시각은 모두 ISO-8601 UTC 문자열이다(`2026-12-05T10:00:00.000Z`). 화면에 보일 때 한국 시각으로 바꾼다.
- 유형·상태는 키로 준다(`GOODS`, `RECRUITING` 등). 이름과 문구는 앱이 `src/lib/i18n` 사전으로 만든다.
- 금액은 원 단위 정수, 비율은 정수 %다.
- 요청 본문의 날짜·시각 입력(`date`, `startTime` 등)만 한국 시각 기준의 문자열(`YYYY-MM-DD`, `HH:MM`)이다. 웹 폼과 같은 항목이다.
- 사진 주소(`url`)는 서버 주소를 뺀 경로다(`/uploads/….webp`).

혼잡도와 날씨(`live.level`, `live.sky`, `live.precptType`)는 서울시 응답의 한국어 값 그대로다(`여유`, `보통`, `약간 붐빔`, `붐빔` 등). 화면 언어로 옮길 때는 웹과 같은 `src/lib/i18n/labels.ts`의 `congestLevelText`, `skyText`, `precipText`를 쓴다.

### 예시 데이터 표시

DB에 `isSample`이 있는 객체는 응답에도 `isSample`이 있다. 슬롯(과 슬롯에서 나온 콘텐츠)에는 `sample`이 함께 있다.

- `isSample`: 그 행 자체가 예시(시드)인가
- `sample`: `slot.isSample || place.isSample`. 화면의 "예시 데이터" 표시는 이 값을 기준으로 한다(실제로 만든 슬롯이어도 예시 거점에 있으면 예시다)

실시간 혼잡도·날씨에는 `source`(`LIVE` 실제 수집값, `SAMPLE` 저장된 샘플 스냅샷)와 `stale`(오래됐거나 샘플이라 실시간으로 볼 수 없음)이 있다. `stale`이 true이면 "실시간 아님"으로 보여야 한다.

### 요청 본문

`Content-Type: application/json`으로 보낸다(사진·서류 올리기만 `multipart/form-data`). 웹 폼과 같은 스키마로 검증하므로 다음과 같이 읽는다.

- 숫자 항목은 숫자와 숫자 문자열을 모두 받는다(`12`, `"12"`).
- 불리언 항목은 `true`만 참이다. 빼거나 `false`를 보내면 거짓이다.
- 선택 항목은 빼거나 `null`을 보내면 비운 것이다.
- 묶음 항목(`allowedTypes`, `contentTypes`, `targetAges`)은 문자열 배열이다.
- 모르는 키는 무시한다.

### 요청 제한

웹과 같은 카운터를 쓴다(서버 메모리 기준, 서버를 다시 띄우면 초기화된다).

| 대상 | 기준 | 한도 |
| --- | --- | --- |
| 로그인 | IP + 이메일 | 5분에 10번 (실패 포함) |
| 로그인 | IP 전체 | 5분에 100번 |
| 가입 | IP | 30분에 20번 |
| 로그인 없이 부르는 조회(시민용 GET, `GET /slots`, `GET /slots/{id}`) | IP | 1분에 120번. 웹의 `/api/events`와 합쳐서 센다. 429에 `Retry-After` 헤더가 있다 |
| 지원 | IP + 사용자 | 1시간에 20번 |
| 그 밖의 쓰기(프로필, 리뷰, 자리·슬롯 등록과 수정, 상태 변경, 수락·거절, 현장 기록, 정산, 사진 지우기) | IP + 사용자 | 10분에 60번 |
| 사진·서류 올리기 | IP + 사용자 | 1시간에 30번 |
| 방문 확인 | IP + 코드 | 10분에 300번 |
| 신고 | IP | 1시간에 10번 |

로그인한 사용자의 조회, 지원 취소, 매출 신고, 알림 읽음 처리에는 제한이 없다(웹과 같다).

## 2. 인증

웹의 세션과 같은 것이다. 로그인하면 서버가 임의 토큰을 만들고 DB에는 그 HMAC 해시만 저장한다. 웹은 그 토큰을 httpOnly 쿠키로 받고, 앱은 JSON으로 받아 헤더에 싣는다.

```
Authorization: Bearer {token}
```

- 토큰은 `POST /auth/login`과 `POST /auth/signup`의 응답에만 나온다. 다시 조회할 수 없으므로 기기의 안전한 저장소에 둔다.
- 수명은 발급부터 14일(`expiresAt`)이고 쓴다고 늘어나지 않는다. 만료되면 401이 오고, 다시 로그인한다. 갱신용 토큰은 없다.
- `POST /auth/logout`은 그 토큰의 세션만 지운다. 다른 기기의 세션은 남는다.
- 운영자가 계정을 정지하면 그 계정의 세션이 모두 지워져 401이 온다.
- `Authorization` 헤더가 있으면 쿠키는 보지 않는다. 틀린 토큰이면 쿠키가 있어도 401이다.
- 쿠키로 인증한 변경 요청(POST, PUT, DELETE)은 `Origin`이 서버와 같을 때만 받는다(CSRF 방지). Bearer 토큰 요청은 출처를 보지 않는다. 앱은 쿠키를 쓰지 않으므로 해당이 없다.

역할(`user.role`)은 `OPERATOR`(셀러), `VENUE_MANAGER`(호스트), `SPACE_PROVIDER`(공간 제공자, 2단계. 기능 플래그가 꺼져 있으면 가입할 수 없다), `ADMIN`(운영자)이다. 계정 상태(`user.status`)는 `ACTIVE`, `PENDING`(호스트는 가입 뒤 운영자의 승인을 기다린다. 조회는 되지만 자리를 등록할 수 없다), `SUSPENDED`다.

### POST /auth/login

누구나. 본문:

| 항목 | 형식 | |
| --- | --- | --- |
| `email` | string | |
| `password` | string | |

```jsonc
// 200
{ "ok": true, "data": {
  "token": "Zk3…(43자)",
  "expiresAt": "2026-12-16T10:42:49.537Z",
  "user": { "id": "cmx4m0o690006nw5033cms75p", "email": "operator2@yagyeong.example", "name": "한공방", "role": "OPERATOR", "status": "ACTIVE", "organization": null, "isSample": true }
} }
// 401
{ "ok": false, "message": "이메일 또는 비밀번호가 맞지 않아요." }
// 400
{ "ok": false, "message": "입력한 내용을 다시 확인해 주세요.", "fieldErrors": { "email": "이메일 형식을 확인해 주세요.", "password": "필수 항목이에요." } }
```

정지된 계정은 403이다. 쿠키는 만들지 않는다.

### POST /auth/signup

누구나. 가입하고 바로 로그인한다. 본문:

| 항목 | 형식 | |
| --- | --- | --- |
| `email` | string | |
| `password` | string | 8~72자, 영문자와 숫자를 포함 |
| `name` | string | 1~30자 |
| `role` | `OPERATOR` \| `VENUE_MANAGER` \| `SPACE_PROVIDER` | |
| `organization` | string? | 60자 이하. `VENUE_MANAGER`는 필수(상인회·기관 이름) |

```jsonc
// 201
{ "ok": true, "data": {
  "token": "Zk3…(43자)",
  "expiresAt": "2026-12-16T10:42:49.599Z",
  "user": { "id": "cmx5zyttq005co201ayrjsz3g", "email": "doc208169@yagyeong.example", "name": "문서용 계정", "role": "OPERATOR", "status": "ACTIVE", "organization": null, "isSample": false }
} }
// 400
{ "ok": false, "message": "입력한 내용을 다시 확인해 주세요.", "fieldErrors": { "email": "이미 가입된 이메일이에요." } }
```

셀러는 `ACTIVE`, 호스트는 `PENDING`으로 만들어진다. 셀러는 이어서 `PUT /operator/profile`로 프로필을 만들어야 지원할 수 있다.

### POST /auth/logout

로그인한 사용자. 본문 없음. 이미 만료된 토큰이어도 200이다.

```jsonc
{ "ok": true, "data": {} }
```

### GET /me

로그인한 사용자.

```jsonc
{ "ok": true, "data": {
  "user": { "id": "cmx4m0o680005nw501qng723f", "email": "operator@yagyeong.example", "name": "정버스킹", "role": "OPERATOR", "status": "ACTIVE", "organization": null, "isSample": true },
  "operatorProfile": {                      // 셀러가 아니거나 프로필이 없으면 null
    "displayName": "달빛 버스킹", "bio": "통기타와 젬베로 골목을 채우는 2인조 버스킹 팀이에요. …",
    "contentTypes": ["PERFORMANCE"], "region": "동작구", "portfolioUrl": null, "isSample": true,
    "rating": { "avg": 4.7, "count": 9 }    // 거점에게 받은 별점. 없으면 avg가 null
  },
  "verifications": {},                      // 셀러의 서류 상태. 아래 "서류 상태" 참고
  "unreadNotifications": 2
} }
```

**서류 상태**(`verifications`)는 종류를 키로 하는 객체다. 낸 적이 없는 종류는 키가 없다. 셀러는 `OPERATOR_BUSINESS`(사업자등록), `OPERATOR_FOOD`(영업신고. 확인돼야 음식 유형으로 지원할 수 있다), 거점은 `PLACE_PERMIT`(운영 근거), `PLACE_KITCHEN`(음식 가능. 확인돼야 슬롯에서 음식 유형을 열 수 있다)이다.

```jsonc
"verifications": { "PLACE_PERMIT": { "id": "cmx5zytxg005lo201agud9h4m", "status": "PENDING", "reviewNote": null, "note": "상인회 확인서 2026-12호", "hasFile": true, "isSample": false } }
// status: PENDING 확인 대기 | APPROVED 확인됨 | REJECTED 반려(reviewNote에 사유)
```

## 3. 공통 객체

여러 응답에 같은 모양으로 나오는 객체다.

### 슬롯 조건 (Slot)

```jsonc
{
  "id": "cmx5zytxu005no201o4rlbtzm", "placeId": "cmx5zytwz005io201y90sawye",
  "title": "금요일 골목 입구 자리",                // 자리 이름(호스트가 붙인 것). 시민에게 보이는 콘텐츠 이름은 지원서의 title이다
  "status": "RECRUITING",                         // RECRUITING 모집중 → REVIEWING 심사중 → CONFIRMED 확정 → COMPLETED 운영완료 → SETTLED 정산완료, CANCELLED 취소
  "startAt": "2026-12-05T10:00:00.000Z", "endAt": "2026-12-05T13:00:00.000Z",
  "applyDeadline": "2026-12-03T14:59:00.000Z",
  "allowedTypes": ["GOODS", "PERFORMANCE"],       // GOODS 마켓·팝업, FOOD 음식, CLASS 클래스, EXPERIENCE 체험, TOUR 투어·모임, PERFORMANCE 공연, EXHIBITION 전시
  "areaSqm": 12, "hasPower": true, "hasWater": false,
  "feeType": "REVENUE_SHARE",                     // FREE 무료 | FEE 셀러가 내는 이용료 | SUBSIDY 셀러가 받는 지원금 | REVENUE_SHARE 수익 배분
  "amount": 0,                                    // FEE·SUBSIDY의 금액(원). 그 밖에는 0
  "sharePct": 7,                                  // REVENUE_SHARE일 때 거점 몫(매출의 %). 그 밖에는 null
  "platformFeePct": 3,                            // REVENUE_SHARE일 때 플랫폼 수수료(매출의 %). 그 밖에는 null. 셀러가 내는 비율은 sharePct + platformFeePct
  "note": "설치는 시작 30분 전부터 가능해요.", "cancelReason": null,
  "rainPlan": "POSTPONE",                         // 비·눈이 올 때: PROCEED 그대로 연다 | POSTPONE 다른 날로 미룬다 | CANCEL 취소한다. 이 값이 생기기 전의 슬롯은 null
  "depositAmount": null,                          // 2단계(민간 공간) 전용
  "isSample": false, "sample": false
}
```

### 실시간 혼잡도·날씨 (Live)

거점에 연결된 실시간 장소가 없으면 `null`이다.

```jsonc
{ "hotspotName": "가로수길", "level": "약간 붐빔", "popMin": 26000, "popMax": 28000,
  "temp": 14.7, "sky": "구름많음", "precptType": "없음", "pcpMsg": "비 또는 눈 소식이 없어요.",
  "source": "LIVE", "stale": false, "observedAt": "2026-12-02T10:10:00.000Z" }
```

### 콘텐츠 (Event)

확정된 슬롯을 시민에게 보이는 모양이다.

```jsonc
{
  "id": "cmx4m0ocd00mgnw504wl1jles",              // 슬롯 id
  "title": "한밤의 타로 상담", "typeKey": "EXPERIENCE",
  "intro": "오늘 하루를 정리하는 원 카드 타로예요. 줄 서지 않게 번호표로 안내해요.",
  "operatorName": "심야 타로 테이블",
  "ages": ["A10", "A20"],                         // 추천 연령대(A10, A20, A30, A40, A50=50대 이상). 비어 있으면 전 연령
  "startAt": "2026-12-02T09:00:00.000Z", "endAt": "2026-12-02T12:00:00.000Z",
  "status": "CONFIRMED",
  "bucket": "NOW",                                // NOW 진행 중 | SOON 오늘 밤(다음 날 06시 전) 시작 | WEEK 7일 이내 | null 끝났거나 더 먼 일정
  "isSample": true, "sample": true,
  "place": { "id": "cmx4m0o78000unw50ont1bt9e", "name": "세로수길", "district": "강남구", "address": "서울 강남구 신사동 가로수길 상권 (상권 중심, 근사 위치)", "lat": 37.520774, "lng": 127.022579, "isSample": true },
  "live": { … },                                  // Live 또는 null
  "recommended": false,                           // "오늘 밤 추천": 실제 수집된 혼잡도가 여유·보통이고 비·눈 소식이 없는 오늘 밤 콘텐츠, 최대 3개
  "recommendReasonKey": null                      // 추천이면 사전 키 "event.recommend.quiet" | "event.recommend.notCrowded"
}
```

### 지원서 (Application)

```jsonc
{ "id": "cmx5zytyh005po201jns7r1iz", "slotId": "cmx5zytxu005no201o4rlbtzm",
  "status": "SUBMITTED",                          // SUBMITTED 접수 | ACCEPTED 수락 | REJECTED 거절 | WITHDRAWN 지원 취소
  "contentType": "PERFORMANCE", "title": "어쿠스틱 듀오 라이브",
  "intro": "퇴근길에 잠깐 멈춰 듣기 좋은 어쿠스틱 무대예요.", "plan": "40분 공연을 두 번 하고 소형 앰프 한 대만 써요.",
  "portfolioUrl": null, "targetAges": ["A20", "A30"],
  "decidedAt": null, "decisionNote": null,
  "reconfirmedAt": null, "arrivedAt": null, "noShowAt": null,   // 출석 기록: 참석 확인, 현장 도착 확인, 호스트가 남긴 노쇼 표시
  "isSample": false, "createdAt": "2026-12-02T10:42:49.769Z" }
```

### 날씨 경고 (WeatherAlert)

확정됐고 24시간 안에 시작하는(또는 지금 열려 있는) 슬롯의 운영 시간(시작 1시간 전 설치부터 종료까지)에 걸친 예보다. 서울시 실시간 도시데이터의 24시간 예보를 쓰고, 거점에 연결된 실시간 장소의 실제 수집 예보(3시간 이내)가 있을 때만 값이 있다. 샘플 스냅샷으로는 경고를 내지 않는다.

```jsonc
{ "kind": "RAIN",                                 // RAIN 비(강수형태가 있거나 강수확률 60% 이상) | SNOW 눈 | COLD 한파(영하 5℃ 이하)
  "at": "2026-12-08T10:00:00.000Z",               // 운영 시간 안에서 가장 나쁜 칸의 시각
  "rainChance": 70,                               // 운영 시간 안의 가장 높은 강수확률(%). 예보에 없으면 null
  "temp": 4 }                                     // 운영 시간 안의 가장 낮은 기온(℃). 예보에 없으면 null
```

`GET /events/{slotId}`, `GET /slots/{id}`, `GET /operator/home`(확정 일정), `GET /manage/home`(오늘 밤 운영), `GET /manage/slots/{id}`의 `weatherAlert`에 실린다. 경고가 없으면 null이다.

### 출석 상태 (attendance state)

확정된 셀러의 출석을 한 값으로 나타낸다.

| 값 | 뜻 |
| --- | --- |
| `NONE` | 아직 할 일이 없다(시작 24시간 전까지, 또는 취소된 슬롯) |
| `RECONFIRM_DUE` | 참석 확인을 받을 때(시작 24시간 전부터) |
| `RECONFIRMED` | 참석 확인을 마쳤다 |
| `ARRIVE_DUE` | 도착 확인을 받을 때(시작 2시간 전부터 끝날 때까지) |
| `ARRIVED` | 도착 확인을 마쳤다(현장 안전 점검 포함) |
| `MISSED` | 도착 확인 없이 끝났다 |
| `NO_SHOW` | 호스트가 노쇼로 기록했다 |

### 정산 (Settlement)

슬롯이 확정될 때 만들어진다. 그 전에는 `null`이다.

```jsonc
{ "status": "PENDING",                            // NOT_REQUIRED 무료 슬롯 | PENDING | PAID 정산완료 | FAILED | REFUNDED
  "feeType": "REVENUE_SHARE",
  "amount": 25000,                                // FEE·SUBSIDY는 슬롯의 금액, REVENUE_SHARE는 매출 신고 뒤의 거점 몫 + 플랫폼 수수료
  "method": "MANUAL", "memo": null, "settledAt": null,
  "revenueSplit": {                               // 수익 배분에서 매출을 신고한 뒤에만 있다. 신고 시점의 비율로 계산해 저장한 값이다
    "salesAmount": 250000, "salesReportedAt": "2026-12-02T10:42:50.171Z",
    "placeSharePct": 7, "platformFeePct": 3,
    "placeShareAmount": 17500, "platformFeeAmount": 7500, "operatorNet": 225000 } }
```

결제 연동 전이라 금액은 기록만 한다. 실제로 돈이 오가지 않는다.

### 한 번의 운영 성과 (RunSummary)

```jsonc
{ "headcount": 40,                                // 호스트가 적은 현장 인원. 없으면 null
  "checkins": 3,                                  // 방문 확인 건수
  "participationPct": 8,                          // 방문 확인 ÷ 현장 인원(정수 %). 현장 인원이 없으면 null
  "forContent": { "k": 1, "n": 3, "rate": null }, // "이 콘텐츠 때문에 왔어요": k건 / 응답 n건
  "forContentSpend": { "k": 1, "n": 1, "rate": null }, // 그중 근처에서 더 쓸 예정(식사·카페·쇼핑)
  "merchantReaction": "HELPED",                   // HELPED 도움 됨 | NEUTRAL 영향 없음 | HURT 방해 됨 | null
  "complaintCount": 0,
  "needsCheck": false }                           // 방문 확인이 현장 인원보다 많다(기록이 맞지 않아 누적에서 뺀다)
```

`rate`는 응답이 20건 이상일 때만 `{ "pct": 51, "low": 43, "high": 60 }`(정수 %, 95% 구간의 아래·위)이고, 그보다 적으면 `null`이다. `null`이면 비율을 보이지 말고 건수(`k`/`n`)만 보인다.

### 누적 성과 (CumulativeSummary)

셀러별, 콘텐츠 유형별 누적이다. 현장 인원이 적혀 있고 방문 확인이 현장 인원을 넘지 않는 운영의 응답만 모은다.

```jsonc
{ "runs": 10,                                     // 운영 횟수
  "recordedRuns": 10,                             // 그중 현장 인원이 적힌 운영
  "headcountMedian": 78,                          // 운영당 현장 인원의 중앙값. 없으면 null
  "verifiedRuns": 10, "checkins": 185,            // 누적에 포함된 운영 수와 그 방문 확인 합
  "forContent": { "k": 65, "n": 127, "rate": { "pct": 51, "low": 43, "high": 60 } },
  "forContentSpend": { "k": 34, "n": 49, "rate": { "pct": 69, "low": 55, "high": 80 } },
  "reactions": { "HELPED": 6, "NEUTRAL": 4, "HURT": 0 },
  "complaintRuns": 10, "complaints": 4 }          // 민원이 적힌 운영 수와 민원 합계
```

## 4. 시민 (로그인 불필요)

### GET /meta

앱이 화면을 그릴 때 필요한 설정값이다.

```jsonc
{ "ok": true, "data": {
  "serverTime": "2026-12-02T10:42:49.611Z",
  "dataStamp": {                                  // 공공데이터 기준. mode가 SAMPLE이면 저장된 샘플 스냅샷이다. 수집 전이면 각 값이 null
    "quarterly": { "mode": "LIVE", "quarter": "20262", "fetchedAt": "2026-12-01T12:09:44.123Z", "counts": { "areas": 1650, "flpop": 1648, "sales": 21133, "stores": 75912 } },
    "realtime": { "mode": "LIVE", "lastSuccessAt": "2026-12-02T10:40:56.356Z", "ok": 121, "failed": 0 },
    "scores": { "quarter": "20262", "computedAt": "2026-12-02T10:40:56.423Z", "count": 6592, "liveApplied": 732 } },
  "flags": { "privateSpaces": false, "foodContent": true },
  "contentTypes": [{ "key": "GOODS", "enabled": true }, { "key": "FOOD", "enabled": true }, { "key": "CLASS", "enabled": true }],   // 모두 7개, 화면에 보이는 순서
  "placeCategories": [{ "key": "NIGHT_MARKET", "kind": "HUB", "enabled": true }],   // 모두 4개. CLOSED_SHOP은 kind가 PRIVATE_SPACE이고 flags.privateSpaces가 꺼져 있으면 enabled가 false
  "ageBands": ["A10", "A20", "A30", "A40", "A50"],
  "scoreCategories": ["ALL", "FOOD", "SERVICE", "RETAIL"],
  "districts": ["강남구", "강동구", "강북구"],    // 모두 25개
  "fees": { "platformFeePct": 3, "maxPlaceSharePct": 30, "defaultPlaceSharePct": 7 },
  "checkin": { "opensBeforeMin": 30, "closesAfterMin": 120 },
  "upload": { "maxBytes": 5242880, "maxPhotosPerPlace": 6 },
  "verificationKinds": [{ "key": "PLACE_PERMIT", "for": "place" }, { "key": "OPERATOR_BUSINESS", "for": "operator" }]   // 모두 4개
} }
```

### GET /events

오늘 밤과 이번 주(7일 이내)에 열리는, 확정됐고 아직 끝나지 않은 콘텐츠다. 시작 시각순, 최대 200개.

```jsonc
{ "ok": true, "data": {
  "now": "2026-12-02T10:42:49.614Z",
  "counts": { "NOW": 4, "SOON": 0, "WEEK": 49 },
  "weather": { "temp": 14.7, "sky": "구름많음", "precptType": "없음", "source": "LIVE", "stale": false, "observedAt": "2026-12-02T10:10:00.000Z" },   // 화면 머리의 날씨 한 줄. 스냅샷이 없으면 null
  "events": [ { … } ]                             // Event. 모두 53개
} }
```

### GET /events?ids={id,id,…}

찜 목록용이다. 주어진 슬롯 id 가운데 공개된 콘텐츠만 돌려준다(끝난 일정도 포함하고 그때 `bucket`은 `null`). 최대 50개, 모르는 id는 그냥 빠진다. `recommended`는 항상 false다.

```jsonc
{ "ok": true, "data": { "now": "2026-12-02T10:42:50.029Z", "events": [ { … } ] } }
```

### GET /events/{slotId}

콘텐츠 상세. 확정·운영완료·정산완료이고 거점이 공개 상태일 때만 있다(아니면 404).

```jsonc
{ "ok": true, "data": {
  "id": "cmx4m0ocd00mgnw504wl1jles", "title": "한밤의 타로 상담", "typeKey": "EXPERIENCE",
  "intro": "오늘 하루를 정리하는 원 카드 타로예요. 줄 서지 않게 번호표로 안내해요.",
  "portfolioUrl": null, "ages": ["A10", "A20"],
  "startAt": "2026-12-02T09:00:00.000Z", "endAt": "2026-12-02T12:00:00.000Z",
  "status": "CONFIRMED", "bucket": "NOW", "ended": false,
  "rainPlan": "PROCEED",                          // 비·눈이 올 때의 계획(슬롯 조건과 같은 값). 정하지 않았으면 null
  "weatherAlert": null,                           // 운영 시간에 비·눈·한파 예보가 있으면 "날씨 경고"
  "shops": [ { "id": "…", "name": "달빛 카페", "category": "CAFE", "benefit": "음료 1,000원 할인", "address": "상점가 가운데 사거리", "isSample": false } ],
                                                  // 이 거점의 참여 상점. 도장을 이 가운데 한 곳의 쿠폰으로 바꿀 수 있다. category: FOOD 음식점 | CAFE 카페·디저트 | BAR 주점 | GOODS 소품·잡화 | ETC 기타
  "isSample": true, "sample": true,
  "operatorId": "cmx4m0o690007nw50nf24tuv6", "operatorName": "심야 타로 테이블",
  "operatorRating": { "avg": 4.8, "count": 9 },   // 거점들에게 받은 별점. 없으면 avg가 null
  "place": {
    "id": "cmx4m0o78000unw50ont1bt9e", "name": "세로수길", "district": "강남구", "address": "서울 강남구 신사동 가로수길 상권 (상권 중심, 근사 위치)",
    "lat": 37.520774, "lng": 127.022579, "isSample": true,
    "rules": { "noise": "앰프는 소형 1대까지, 21시 이후에는 음량을 낮춰 주세요. …", "closing": "22시 30분까지 운영을 마치고 23시까지 철수를 끝내 주세요.", "cleanliness": "쓰레기는 모두 되가져가고, …", "etc": "통행로 폭 2m를 항상 비워 두고, 화기 사용은 금지예요." }
  },
  "live": { "hotspotName": "가로수길", "level": "약간 붐빔", "popMin": 26000, "popMax": 28000, "temp": 14.7, "sky": "구름많음", "precptType": "없음", "pcpMsg": "비 또는 눈 소식이 없어요.", "source": "LIVE", "stale": false, "observedAt": "2026-12-02T10:10:00.000Z" }
} }
```

### GET /places/{id}

거점 소개. 공개 상태가 아니면 404.

```jsonc
{ "ok": true, "data": {
  "id": "cmx4m0o78000unw50ont1bt9e", "kind": "HUB", "category": "SHOPPING_STREET",
  "name": "세로수길", "organization": "달빛야장 운영 협의체(예시)",
  "description": "가로수길 안쪽 골목이에요. 작은 전시와 팝업이 어울리는 보행 친화 거리예요. …",
  "address": "서울 강남구 신사동 가로수길 상권 (상권 중심, 근사 위치)", "district": "강남구", "lat": 37.520774, "lng": 127.022579,
  "isSample": true,
  "photos": [],                                   // [{ "id", "url": "/uploads/….webp", "alt" }]
  "rules": { "noise": "…", "closing": "…", "cleanliness": "…", "etc": "…" },   // etc는 null일 수 있다
  "live": { … },                                  // Live 또는 null
  "nightScore": { "trdarCd": "3120186", "score": 34, "band": "low" },   // 연결된 상권의 야간 입지 점수(전체 업종). 없으면 null
  "rating": { "recentAvg": 4.4, "recentCount": 5, "ownerAvg": 4.4, "ownerCount": 32 },   // 이 거점의 최근 리뷰 5개 평균, 호스트가 받은 전체 리뷰 평균
  "reviews": [ { "id": "cmx4m0oc900m2nw50e0ra0ufz", "rating": 4, "comment": "유동인구가 많아 반응이 좋았어요. 철수 시간이 조금 빠듯했어요.", "authorName": "세컨드 옷장", "createdAt": "2026-11-30T13:00:00.000Z", "isSample": true } ],   // 최근 5개
  "openSlots": [ { …Slot, "applicantCount": 0 } ] // 모집 중인 슬롯, 최대 10개
} }
```

### GET /checkins/{code}

현장 QR의 주소(`{서버}/c/{code}`)에 있는 코드로 방문 확인 대상을 본다. 여는 것만으로는 아무것도 기록되지 않는다. 코드가 맞지 않으면 404.

```jsonc
{ "ok": true, "data": {
  "slotId": "cmx5zytxu005no201o4rlbtzm", "title": "어쿠스틱 듀오 라이브", "typeKey": "PERFORMANCE",
  "startAt": "2026-12-05T10:00:00.000Z", "endAt": "2026-12-05T13:00:00.000Z", "status": "CONFIRMED",
  "isSample": false, "sample": false,
  "place": { "name": "문서용 달빛 골목 208169", "district": "마포구", "lat": 37.5519, "lng": 126.9255, "isSample": false },
  "open": false,                                  // 지금 방문 확인을 받는가
  "closedCode": "TOO_EARLY"                       // 받지 않는 이유. CANCELLED | NOT_CONFIRMED | TOO_EARLY | CLOSED. 문구는 사전의 checkin.window.{코드}. 받으면 null
} }
```

방문 확인은 시작 30분 전부터 종료 2시간 뒤까지 받는다. 예시 슬롯(`sample`이 true)은 시간 제한이 없다(시연용).

### POST /checkins/{code}

방문 확인을 남긴다. 본문:

| 항목 | 형식 | |
| --- | --- | --- |
| `token` | string | 기기 값. 영문·숫자·`-` 16~64자. 앱이 슬롯마다 임의 값(UUID)을 만들어 기기에 저장해 두고 그 값을 보낸다 |
| `reason` | `FOR_CONTENT` \| `ALREADY_HERE` \| null | 선택 문항: 이 콘텐츠 때문에 / 원래 근처에 올 예정 |
| `nextAction` | `DINING` \| `CAFE` \| `SHOPPING` \| `OTHER_CONTENT` \| `HOME` \| null | 선택 문항: 이다음에 할 일 |

```jsonc
// 200. 처음 남겼을 때
{ "ok": true, "data": { "slotId": "cmx5zytxu005no201o4rlbtzm", "already": false } }
// 200. 같은 token으로 다시 보냈을 때. 처음의 응답은 바뀌지 않는다
{ "ok": true, "data": { "slotId": "cmx5zytxu005no201o4rlbtzm", "already": true } }
// 409. 받는 시간이 아닐 때 (Accept-Language: en)
{ "ok": false, "message": "Check-in isn't open yet." }
// 400
{ "ok": false, "message": "입력한 내용을 다시 확인해 주세요.", "fieldErrors": { "token": "다시 시도해 주세요." } }
```

서버에는 슬롯 id와 섞은 token의 해시만 남는다. 누가 어디를 이어 갔는지는 남지 않으므로, 도장판(다녀온 곳의 목록)은 웹과 같이 기기에만 저장한다. 성공하면 `slotId`로 `GET /trail/next`를 불러 다음 갈 곳을 권한다.

### POST /checkins/{code}/coupon

방문 확인을 남긴 기기에 근처 참여 상점의 쿠폰을 발급한다. `GET /checkins/{code}`의 `shops`에서 고른다. 본문:

| 항목 | 형식 | |
| --- | --- | --- |
| `token` | string | 방문 확인 때 보낸 기기 값 |
| `shopId` | string | 쿠폰을 받을 참여 상점 |

방문 확인 한 번에 쿠폰 한 장이다. 다시 요청하면 처음 받은 쿠폰이 `already: true`와 함께 온다(다른 가게를 골라도 바뀌지 않는다). 쿠폰은 그 밤이 끝날 때까지(다음 날 6시) 쓸 수 있다.

```jsonc
// 200
{ "ok": true, "data": {
  "code": "HMECVJ",                               // 화면에 보이는 6자리 코드
  "state": "ACTIVE",                              // ACTIVE 쓸 수 있음 | REDEEMED 사용함 | EXPIRED 기한이 지남
  "benefit": "음료 1,000원 할인",                  // 발급 시점의 혜택 문구
  "shop": { "id": "…", "name": "달빛 카페", "category": "CAFE", "address": "상점가 가운데 사거리" },
  "placeName": "건대 맛의거리",
  "issuedAt": "2026-12-06T19:10:00.000Z", "expiresAt": "2026-12-06T21:00:00.000Z", "redeemedAt": null,
  "sample": true, "already": false } }
// 409
{ "ok": false, "message": "먼저 현장 QR로 방문 확인을 해 주세요." }
```

### GET /coupons/{code}

쿠폰 한 장의 지금 상태. 위와 같은 모양이다(`already`는 없다). 없는 코드면 404.

### POST /coupons/{code}/redeem

사용 확인. 가게 직원이 손님 화면에 가게 번호 4자리를 입력한다. 본문: `{ "pin": "0420" }`. 한 번만 쓸 수 있다.

```jsonc
// 200: 사용 처리된 쿠폰("state": "REDEEMED", "redeemedAt": …)
// 400
{ "ok": false, "message": "가게 번호가 맞지 않아요." }
// 409
{ "ok": false, "message": "이미 사용한 쿠폰이에요." }   // 또는 "사용 기한이 지난 쿠폰이에요."
```

### GET /trail/next?from={slotId}

방금 다녀온 슬롯에서 이어 갈 곳이다. `from`이 공개된 일정이 아니면 404.

```jsonc
{ "ok": true, "data": {
  "from": { "slotId": "cmx4m0ocd00mgnw504wl1jles", "title": "한밤의 타로 상담", "placeName": "세로수길", "lat": 37.520774, "lng": 127.022579 },
  "near": [],                                     // 오늘 밤(NOW·SOON), 직선거리 2km 안. 가까운 순, 최대 8개
  "far": [ { …Event, "distanceM": 6005, "walkMin": 112 } ],    // 오늘 밤이지만 2km보다 먼 곳. near가 비었을 때 대신 보인다. 최대 6개
  "later": [ { …Event, "distanceM": 0, "walkMin": 1 } ]        // 이번 주에 2km 안에서 열리는 곳. 이른 순, 최대 6개
} }
```

`distanceM`은 직선거리(m), `walkMin`은 걸어서 걸리는 시간의 어림값(분)이다. 길찾기 결과가 아니므로 "직선거리 기준"이라고 적는다. 기기에서 이미 도장을 찍은 곳은 앱이 빼고 보인다.

### GET /trail/board

최근 7일의 동네(자치구) 순위다. 방문 확인이 많은 순.

```jsonc
{ "ok": true, "data": {
  "days": 7,
  "sample": true,                                 // true면 실제 운영의 집계가 없어 예시 운영의 집계를 보여 주는 것이다. "예시"로 표시해야 한다
  "board": [ { "district": "동작구", "checkins": 160, "runs": 8, "topPlace": "사당오락 달빛야장" }, { "district": "중랑구", "checkins": 137, "runs": 5, "topPlace": "상봉 먹자골목" } ]   // 모두 5개
} }
```

### GET /outside

서울의 다른 밤: 이 플랫폼의 일정이 아닌 **서울시 공공데이터**의 밤 즐길거리다. 화면에는 출처 배지를 붙이고 플랫폼 일정처럼 보이게 하지 않는다.
출처는 서울 열린데이터광장의 서울시 문화행사 정보(OA-15486, `culturalEventInfo`)와 서울시 야경명소 정보(OA-22579, `viewNightSpot`)이고, 둘 다 원천은 서울문화포털이며 공공누리 1유형(출처 표시)이다. 수집기가 6시간마다 받는다.

- `events`: 그 밤의 날짜(`day`, 새벽 6시 전이면 전날)에 기간이 걸치고 시간 표기에 저녁 시간이 있는 문화행사. 끝나는 날이 가까운 순, 최대 60건. 어린이·학생 대상 행사는 뺀다.
- `spots`: 야경명소 전부(약 50곳).

```jsonc
{ "ok": true, "data": {
  "day": "2026-12-04",
  "stamp": { "lastSuccessAt": "2026-12-04T19:24:01.895Z", "mode": "LIVE" },   // SAMPLE이면 저장된 샘플 스냅샷
  "sources": { "CULTURE_EVENT": { "service": "culturalEventInfo", "dataset": "OA-15486", "label": "서울시 문화행사 정보", "origin": "서울문화포털" }, "NIGHT_VIEW": { … } },
  "events": [ {
    "id": "…", "source": "CULTURE_EVENT", "category": "연극",          // 분류·이름·시간은 원문(한국어) 그대로
    "title": "[강동문화재단] 리트플레이 [겨울나그네]", "placeName": "강동아트센터 대극장 한강", "district": "강동구",
    "lat": 37.55, "lng": 127.14, "startDate": "2026-12-04", "endDate": "2026-12-05",
    "timeText": "12.04.(금) 19:30 / 12.05.(토) 15:00",                   // 원문. 화면이 해석하지 않는다
    "isFree": false, "imageUrl": "https://culture.seoul.go.kr/…", "url": "https://culture.seoul.go.kr/…", "sample": false
  } ],
  "spots": [ { "source": "NIGHT_VIEW", "category": "공공시설", "title": "반포대교 달빛무지개 분수", "startDate": null, "endDate": null, "timeText": "성수기(7~8월) 12:00, 19:30 …", "imageUrl": null, … } ]
} }
```

### GET /outside/{id}

한 건의 자세한 정보. 목록의 항목에 `address`, `feeText`, `description`(태그를 걷어 낸 원문 소개), `transit`(지하철·버스), `fetchedAt`, `sourceInfo`(목록의 `sources` 한 칸), `stamp`가 더해진다. 없으면 404.

### GET /score?gu=&category=&all=

야간 입지 점수의 순위와 지도다.

| 쿼리 | |
| --- | --- |
| `gu` | 자치구 이름(예: `마포구`). 없거나 모르는 값이면 서울 전체(상권 약 1,650곳) |
| `category` | `ALL`(기본) \| `FOOD` \| `SERVICE` \| `RETAIL` |
| `all` | `1`이면 표본이 적은 상권도 순위에 넣는다 |

```jsonc
{ "ok": true, "data": {
  "category": "FOOD", "gu": "마포구", "includeWeak": false,
  "rankedCount": 64,                              // 순위에 든 상권 수
  "top": [ { "trdarCd": "3110580", "name": "양원초등학교", "gu": "마포구", "type": "골목상권", "lat": 37.553244, "lng": 126.944965, "areaSqm": 39360, "radiusM": 112, "score": 91.7, "band": "top", "weak": false } ],   // 점수 높은 순 20개
  "points": [ { "trdarCd": "3110566", "name": "경의선책거리", "gu": "마포구", "type": "골목상권", "lat": 37.556254, "lng": 126.92853, "areaSqm": 156743, "radiusM": 223, "score": 53.4, "band": "mid", "weak": false } ]   // 지도에 그릴 모든 상권. 모두 77개
} }
```

- `band`: `low`(40 미만) \| `mid`(40~) \| `high`(60~) \| `top`(80~)
- `radiusM`: 지도에 그리는 원의 반지름(m). 원의 넓이가 상권 면적에 비례한다. 상권 경계가 아니라 근사 표시다.
- `weak`: 매출 데이터가 없거나 표본 점포가 적다. 순위에서는 빠지고(`all=1`이면 포함) `points`에는 있다.

### GET /score/{trdarCd}?category=

상권 점수 상세. 없는 상권이면 404.

```jsonc
{ "ok": true, "data": {
  "area": { "trdarCd": "3110580", "name": "양원초등학교", "gu": "마포구", "dong": "대흥동", "type": "골목상권", "lat": 37.553244, "lng": 126.944965, "areaSqm": 39360, "radiusM": 112 },
  "category": "FOOD",
  "scored": true,                                 // false면 유동인구 데이터가 없어 점수를 계산하지 못한 상권이고 아래 항목이 없다
  "score": 91.7, "baseScore": 95.7, "liveAdj": -4, "band": "top",
  "quarter": "20262", "computedAt": "2026-12-02T10:40:56.423Z",
  "components": {
    "demand": { "pct": 95.2, "nightPop": 237342, "totalPop": 798603, "densityPerHa": 60300, "nightPopShare": 0.2972 },
    "supply": { "pct": 96.4, "per10k": 0.1, "stores": 14, "nightStores": 2.4 },
    "gap": { "pct": 96.3, "diff": 0.095, "nightSalesShare": 0.202 },   // 매출 데이터가 없으면 nightSalesShare가 null
    "shortage": 96.3, "base": 95.7,
    "live": { "adj": -4, "applied": true, "samples": 12, "distanceM": 756, "hotspotCd": "POI040", "hotspotName": "신촌·이대역", "congestIdx": 0.2777777777777777, "cmrclIdx": 0.6388888888888888 },   // 1km 안에 실시간 장소가 없으면 null
    "topNightIndustries": [ { "name": "한식음식점", "nightShare": 0.213, "nightAmount": 41372690 }, { "name": "커피-음료", "nightShare": 0.002, "nightAmount": 25624 } ],
    "flags": { "noSales": false, "lowSample": false }
  },
  "hourly": { "bands": ["00-06", "06-11", "11-14", "14-17", "17-21", "21-24"], "popSharePct": [27.4, 20.9, 11, 11, 16, 13.7], "salesSharePct": [0.8, 20.8, 48.2, 10, 20.1, 0.1] },   // 하루 전체에서 차지하는 비중(%). 데이터가 없으면 null
  "formula": { "weightSupply": 0.6, "weightGap": 0.4, "liveMinSamples": 6 }
} }
```

산식은 `docs/data.md`에 있다. `pct`는 서울 전체 상권 안에서의 백분위(0~100), `*Share`와 `diff`는 0~1의 비율이다.

### POST /reports

신고 접수. 로그인하지 않아도 된다(로그인했으면 신고자로 기록된다). 본문:

| 항목 | 형식 | |
| --- | --- | --- |
| `targetType` | `SLOT` \| `PLACE` \| `USER` \| `REVIEW` | |
| `targetId` | string | |
| `reason` | string | `허위·과장 정보` \| `불법·위험 행위` \| `부적절한 표현` \| `사기·금전 요구` \| `기타` (저장되는 값이 이 한국어 문자열이다) |
| `detail` | string? | 500자 이하 |

```jsonc
// 201
{ "ok": true, "data": { "id": "cmx5zyube006to201pp5wqye3", "status": "OPEN" } }
```

## 5. 셀러

### GET /slots?type=&gu=&from=&to=&fee=&cat=

모집 중인 슬롯 검색. 로그인 없이도 볼 수 있다. 시작 시각순, 최대 60개.

| 쿼리 | |
| --- | --- |
| `type` | 콘텐츠 유형 키. 그 유형을 허용하는 슬롯만 |
| `gu` | 자치구 이름 |
| `from`, `to` | 시작일 범위. 한국 시각의 `YYYY-MM-DD`, `to`는 그날 끝까지 포함 |
| `fee` | `FREE` \| `SUBSIDY` \| `FEE` \| `REVENUE_SHARE` |
| `cat` | 자리 종류: `NIGHT_MARKET` \| `SHOPPING_STREET` \| `PUBLIC_SPACE` \| `CLOSED_SHOP` |

모르는 값의 조건은 무시한다. `filters`는 실제로 적용된 조건이다.

```jsonc
{ "ok": true, "data": {
  "filters": { "type": null, "gu": "동작구", "from": null, "to": null, "fee": "REVENUE_SHARE", "cat": null },
  "slots": [ {
    …Slot,                                        // "id": "cmx4m0oa500cinw50gtopmeff", "title": "골목 안쪽 조용한 자리", "status": "RECRUITING", …
    "applicantCount": 0,
    "place": { "id": "cmx4m0o6x000qnw508tcdbs9z", "name": "사당1동 먹자골목", "district": "동작구", "category": "SHOPPING_STREET", "isSample": true }
  } ]                                             // 모두 2개
} }
```

### GET /slots/{id}

슬롯 상세. 로그인 없이도 볼 수 있고, 로그인했으면 내 지원서와 지원 가능 여부가 채워진다. 거점이 공개 상태가 아니면 404.

```jsonc
{ "ok": true, "data": {
  "slot": { …Slot, "applicantCount": 0, "allowedTypesEnabled": ["GOODS", "PERFORMANCE"] },   // allowedTypesEnabled: 허용 유형 중 지금 고를 수 있는 것(꺼진 유형 제외)
  "place": {
    "id": "cmx5zytwz005io201y90sawye", "kind": "HUB", "category": "SHOPPING_STREET",
    "name": "문서용 달빛 골목 208169", "district": "마포구", "address": "서울 마포구 와우산로 일대", "lat": 37.5519, "lng": 126.9255, "isSample": false,
    "permitBasis": "상인회 자체 운영 구역",       // 이 자리에서 셀러를 받을 수 있는 근거
    "permitVerified": false,                      // 그 근거 서류를 운영자가 확인했는가("서류 확인됨" / "서류 확인 전")
    "rules": { "noise": "앰프는 소형 1대까지 쓸 수 있어요.", "closing": "22시까지 운영을 마쳐 주세요.", "cleanliness": "쓰레기는 되가져가 주세요.", "etc": null }
  },
  "terms": {
    "rulesText": "소음: 앰프는 소형 1대까지 쓸 수 있어요.\n마감 시간: 22시까지 운영을 마쳐 주세요.\n청결·원상복구: 쓰레기는 되가져가 주세요.",   // 지원하면서 동의하는 글. 이 원문이 동의 기록으로 남는다
    "extraTerms": null                            // 2단계(민간 공간)의 보증금·파손 책임 약관
  },
  "viewer": { "loggedIn": true, "hasProfile": true, "portfolioUrl": null },   // portfolioUrl: 내 프로필의 값(지원서의 기본값으로 쓴다)
  "myApplication": null,                          // 지원했으면 Application
  "weatherAlert": null,                           // 운영 시간에 비·눈·한파 예보가 있으면 "날씨 경고"
  "attendance": null,                             // 내가 확정된 셀러일 때: { "state": "RECONFIRM_DUE", "safetyItems": ["통행로와 비상구를 막지 않았어요", …], "emergencyContact": "상인회 사무실 02-…" }
                                                  // safetyItems는 도착 확인 때 점검할 항목, emergencyContact는 현장 비상 연락처(확정된 셀러에게만 보인다)
  "canApply": true,
  "cannotApplyReason": null                       // 지원할 수 없으면 이유(한국어 문장)
} }
```

`cannotApplyReason`의 예: `로그인이 필요해요.`, `셀러 계정으로만 지원할 수 있어요.`, `먼저 셀러 프로필을 만들어 주세요.`, `모집이 끝난 자리예요.`, `이미 지원한 자리예요.` 화면은 웹과 같이 `myApplication` → `viewer.loggedIn` → `viewer.hasProfile` → `canApply` 순서로 나눠 보이면 된다.

### POST /slots/{id}/applications

셀러(프로필이 있어야 한다). 본문:

| 항목 | 형식 | |
| --- | --- | --- |
| `contentType` | 유형 키 | 슬롯의 `allowedTypesEnabled` 중 하나. `FOOD`는 영업신고 서류가 확인된 셀러만 |
| `title` | string | 2~40자. 시민에게 보이는 콘텐츠 이름 |
| `intro` | string | 10~500자 |
| `plan` | string | 10~1000자 |
| `portfolioUrl` | string? | `http://` 또는 `https://` 주소, 300자 이하 |
| `targetAges` | string[]? | 추천 연령대. 빼면 전 연령 |
| `agreeRules` | boolean | 운영 규칙 동의. `true`여야 한다 |

```jsonc
// 201: Application
{ "ok": true, "data": { "id": "cmx5zytyh005po201jns7r1iz", "slotId": "cmx5zytxu005no201o4rlbtzm", "status": "SUBMITTED", "contentType": "PERFORMANCE", "title": "어쿠스틱 듀오 라이브", … } }
// 400
{ "ok": false, "message": "입력한 내용을 다시 확인해 주세요.", "fieldErrors": { "title": "콘텐츠 이름은(는) 2자 이상 적어 주세요.", "intro": "필수 항목이에요.", "plan": "필수 항목이에요.", "agreeRules": "운영 규칙에 동의해야 지원할 수 있어요." } }
// 403
{ "ok": false, "message": "이미 지원한 자리예요." }
```

같은 자리에는 한 번만 지원할 수 있다(취소한 뒤에도 다시 지원할 수 없다).

### POST /applications/{id}/withdraw

지원한 셀러 본인. 본문 없음. 접수 상태이고 슬롯이 모집중·심사중일 때만 된다(아니면 403).

```jsonc
{ "ok": true, "data": { "id": "cmx5zytyo005uo201mvpd8s34", "status": "WITHDRAWN" } }
```

### GET /operator/home

셀러만(다른 역할은 403). 웹의 "내 활동"이다.

```jsonc
{ "ok": true, "data": {
  "profile": { "displayName": "달빛 버스킹", "bio": "…", "contentTypes": ["PERFORMANCE"], "region": "동작구", "portfolioUrl": null, "isSample": true },   // 없으면 null
  "rating": { "avg": 4.6, "count": 10 },          // 거점에게 받은 별점
  "outcome": { "sample": true, "summary": { …CumulativeSummary } },   // 지난 운영의 누적 성과. sample이 true면 예시 운영의 집계다. summary.runs가 0이면 보이지 않는다
  "upcoming": [ { …지원 항목 } ],                 // 확정됐고 아직 끝나지 않은 일정, 가까운 순
  "toReportSales": [ { …지원 항목 } ],            // 수익 배분 자리 중 운영이 끝나고 정산 전인 것: 매출을 신고한다
  "toReview": [],                                 // 운영이 끝났고 아직 리뷰를 남기지 않은 자리
  "applications": {                               // 지원서 전체(최근 60건)
    "pending": [ { …지원 항목 } ],                // 결과를 기다리는 것(접수 상태, 슬롯이 모집중·심사중)
    "past": [ { …지원 항목 } ]                    // 그 밖의 모든 것(수락된 것도 여기 있다)
  },
  "receivedReviews": [ { "id": "cmx5zyua8006no2011xswtwtu", "slotId": "cmx5zytxu005no201o4rlbtzm", "rating": 4, "comment": "시간을 잘 지키고 정리도 깔끔했어요.", "createdAt": "2026-12-02T10:42:50.192Z", "isSample": false, "placeName": "문서용 달빛 골목 208169", "slotTitle": "금요일 골목 입구 자리" } ]   // 최근 5개
} }
```

**지원 항목**은 Application에 슬롯과 정산을 붙인 것이다. 아래는 매출을 신고한 뒤의 `toReportSales` 항목이다.

```jsonc
{
  "id": "cmx5zytyh005po201jns7r1iz", "slotId": "cmx5zytxu005no201o4rlbtzm", "status": "ACCEPTED",
  "contentType": "PERFORMANCE", "title": "어쿠스틱 듀오 라이브", "intro": "…", "plan": "…", "portfolioUrl": null, "targetAges": ["A20", "A30"],
  "decidedAt": "2026-12-02T10:42:49.921Z", "decisionNote": "잘 부탁드려요.", "isSample": false, "createdAt": "2026-12-02T10:42:49.769Z",
  "canWithdraw": false,                           // 지금 지원을 취소할 수 있는가
  "attendance": { "state": "ARRIVED", "safetyItems": ["통행로와 비상구를 막지 않았어요", …], "emergencyContact": null },   // 확정된 일정의 출석("출석 상태"). 확정되지 않은 지원서는 null
  "weatherAlert": null,                           // 운영 시간에 비·눈·한파 예보가 있으면 "날씨 경고"
  "slot": { …Slot },                              // "title": "금요일 골목 입구 자리", "status": "COMPLETED", "feeType": "REVENUE_SHARE", "sharePct": 7, "platformFeePct": 3, …
  "place": { "id": "cmx5zytwz005io201y90sawye", "name": "문서용 달빛 골목 208169", "district": "마포구", "isSample": false },
  "settlement": { "status": "PENDING", "feeType": "REVENUE_SHARE", "amount": 25000, "method": "MANUAL", "memo": null, "settledAt": null,
    "revenueSplit": { "salesAmount": 250000, "salesReportedAt": "2026-12-02T10:42:50.171Z", "placeSharePct": 7, "platformFeePct": 3, "placeShareAmount": 17500, "platformFeeAmount": 7500, "operatorNet": 225000 } },   // 확정 전이면 null
  "reviewed": true                                // 내가 이 자리에 리뷰를 남겼는가
}
```

### PUT /operator/profile

셀러. 프로필을 만들거나 고친다. 본문:

| 항목 | 형식 | |
| --- | --- | --- |
| `displayName` | string | 1~30자. 시민에게 보이는 활동명 |
| `bio` | string | 10~500자 |
| `contentTypes` | string[] | 하나 이상 |
| `region` | string? | 주 활동 자치구 |
| `portfolioUrl` | string? | `http(s)://` 주소 |

```jsonc
{ "ok": true, "data": { "displayName": "문서용 공방", "bio": "문서 예시를 만들려고 가입한 계정이에요. 곧 지워져요.", "contentTypes": ["GOODS", "CLASS"], "region": "마포구", "portfolioUrl": null, "isSample": false } }
```

### POST /operator/slots/{id}/sales

확정된 셀러 본인. 수익 배분 슬롯의 매출을 신고한다. 운영이 끝난 뒤(COMPLETED)에만 되고, 정산 전까지는 다시 신고할 수 있다. 본문:

| 항목 | 형식 | |
| --- | --- | --- |
| `salesAmount` | number | 원 단위 정수, 0 이상. 매출이 없었으면 0을 보낸다(빼면 400) |

```jsonc
// 200: 신고한 매출과 거점 몫, 플랫폼 수수료, 셀러에게 남는 금액(원). 원 미만은 버리고 셀러 몫에 남는다
{ "ok": true, "data": { "sales": 250000, "placeShare": 17500, "platformFee": 7500, "operatorNet": 225000 } }
// 409
{ "ok": false, "message": "운영이 끝난 뒤에 신고할 수 있어요." }
```

### POST /operator/slots/{id}/attendance

확정된 셀러 본인이 출석을 남긴다. 본문:

| 항목 | 형식 | |
| --- | --- | --- |
| `action` | `RECONFIRM` \| `ARRIVE` | 참석 확인(시작 24시간 전부터) 또는 현장 도착 확인(시작 2시간 전부터 끝날 때까지) |
| `safetyChecked` | boolean | `ARRIVE`일 때 필수. `GET /slots/{id}`의 `attendance.safetyItems`를 모두 확인했으면 true |

참석 확인은 호스트에게 알림이 가고, 도착 확인은 점검한 항목의 원문을 동의 기록으로 남기고 호스트에게 알린다. 이미 남겼으면 그 시각을 그대로 돌려준다.

```jsonc
// 200
{ "ok": true, "data": { "reconfirmedAt": "2026-12-07T10:12:00.000Z" } }   // ARRIVE면 { "arrivedAt": … }
// 409
{ "ok": false, "message": "참석 확인은 시작 24시간 전부터 할 수 있어요." }
// 400
{ "ok": false, "message": "안전 점검 항목을 모두 확인해 주세요." }
```

### POST /slots/{id}/reviews

그 슬롯을 운영한 셀러. 운영이 끝난 뒤 거점에 리뷰를 남긴다. 한 번만 쓸 수 있다. 본문:

| 항목 | 형식 | |
| --- | --- | --- |
| `rating` | number | 1~5 정수 |
| `comment` | string | 5~500자 |

```jsonc
// 201
{ "ok": true, "data": { "slotId": "cmx5zytxu005no201o4rlbtzm" } }
// 403
{ "ok": false, "message": "이미 리뷰를 남겼어요." }
```

## 6. 호스트

`/manage` 아래의 경로는 호스트(와 2단계의 공간 제공자, 운영자)만 부를 수 있다. 다른 역할은 403(`권한이 없어요.`), 남의 자리는 403(`내가 등록한 자리만 관리할 수 있어요.`)이다. 운영자는 모든 자리를 관리할 수 있다.

### GET /manage/home

```jsonc
{ "ok": true, "data": {
  "kind": "HUB",                                  // 이 계정이 다루는 자리 종류. HUB 거점 | PRIVATE_SPACE 민간 공간(2단계)
  "accountStatus": "ACTIVE",                      // PENDING이면 승인 대기 안내를 보인다
  "canCreatePlace": true,
  "todo": [ {                                     // 지금 할 일: 심사할 슬롯(가까운 일정순) 다음에 리뷰·정산이 남은 슬롯(최근 종료순). 최대 12개
    "slotId": "cmx4m0oha01ynnw50hz7dx9fw", "title": "금요일 중앙 무대 앞 자리", "status": "REVIEWING",
    "startAt": "2026-12-03T10:00:00.000Z", "endAt": "2026-12-03T13:00:00.000Z", "isSample": true, "sample": true,
    "placeName": "사당오락 달빛야장",
    "task": "REVIEW_APPLICANTS",                  // REVIEW_APPLICANTS 지원자 심사 | REVIEW_AND_SETTLE 리뷰와 정산 | SETTLE 정산만 남음
    "applicantCount": 3                           // 접수 상태의 지원서 수
  } ],
  "tonight": {                                    // 오늘 밤 내 자리의 운영(그 밤 18시부터 다음 날 6시까지)
    "from": "2026-12-04T09:00:00.000Z", "to": "2026-12-04T21:00:00.000Z",
    "checkins": 37,                               // 오늘 밤 방문 확인 수(모든 슬롯 합)
    "hourly": [0, 2, 5, 9, 12, 6, 3, 0, 0, 0, 0, 0], // from부터 1시간씩 12칸의 방문 확인 수
    "sample": true,                               // 예시 자리·예시 일정이 섞여 있다
    "slots": [ {                                  // 오늘 밤 구간에 걸친 확정(또는 끝난) 슬롯, 시작순
      "slotId": "…", "title": "금요일 중앙 무대 앞 자리", "status": "CONFIRMED",
      "startAt": "…", "endAt": "…", "placeId": "…", "placeName": "사당오락 달빛야장", "checkins": 21, "sample": true
    } ],
    "next": null                                  // 오늘 밤 운영이 없으면 다음 확정 일정 { slotId, title, startAt, endAt, placeName, sample, attendance, weatherAlert, rainPlan }
                                                  // slots와 next의 attendance는 확정된 셀러의 출석 상태, weatherAlert는 "날씨 경고", rainPlan은 우천 계획이다
  },
  "places": [ {
    "id": "cmx4m0o6q000onw50036hcvn6", "kind": "HUB", "category": "NIGHT_MARKET",
    "status": "PUBLISHED",                        // PUBLISHED 공개 | HIDDEN 신고 처리로 숨김 | DRAFT
    "name": "사당오락 달빛야장", "district": "동작구", "address": "서울 동작구 사당1동 일대 (사당역 10번 출구 상권 중심, 근사 위치)", "isSample": true,
    "slotCount": 45,
    "slotCounts": { "RECRUITING": 3, "REVIEWING": 1, "CONFIRMED": 30, "COMPLETED": 5, "SETTLED": 5, "CANCELLED": 1 }
  } ]
} }
```

### POST /manage/places

자리를 등록한다. 승인 대기(`PENDING`) 계정은 403. 본문:

| 항목 | 형식 | |
| --- | --- | --- |
| `name` | string | 2~40자 |
| `description` | string | 10~1000자 |
| `address` | string | 2~100자 |
| `district` | string | 자치구 이름(`meta.districts`) |
| `lat`, `lng` | number | 서울 안의 좌표 |
| `ruleNoise`, `ruleClosing`, `ruleCleanliness` | string | 운영 규칙(소음, 마감 시간, 청결·원상복구). 각 2~300자 |
| `ruleEtc` | string? | 500자 이하 |
| `emergencyContact` | string? | 현장 비상 연락처(이름과 전화번호). 80자 이하. 확정된 셀러에게만 보인다 |
| `category` | string | `NIGHT_MARKET` \| `SHOPPING_STREET` \| `PUBLIC_SPACE` (거점). `CLOSED_SHOP`은 2단계의 공간 제공자만 |
| `permitBasis` | string | 운영 근거. 2~200자 |
| `kitchenReady` | boolean? | 조리 설비와 영업신고가 있는 곳인가(호스트가 적는 값. 음식 유형을 여는 조건은 `PLACE_KITCHEN` 서류 확인이다) |
| `kitchenNote` | string? | 200자 이하 |
| `daytimeBusiness`, `landlordConsent`, `depositAmount` | | 2단계(민간 공간) 전용 |

```jsonc
// 201. 좌표에서 가장 가까운 상권과 실시간 장소가 자동으로 연결된다(멀면 null)
{ "ok": true, "data": { "id": "cmx5zytwz005io201y90sawye", "trdarCd": "3110565", "hotspotCd": "POI007" } }
// 400
{ "ok": false, "message": "입력한 내용을 다시 확인해 주세요.", "fieldErrors": { "name": "이름은(는) 2자 이상 적어 주세요.", "description": "필수 항목이에요.", "district": "자치구를 골라 주세요.", … } }
```

### PUT /manage/places/{id}

자리 정보를 고친다. 본문은 등록과 같고, 일부만 보낼 수 없다(모든 항목을 다시 보낸다). 응답도 등록과 같다(200).

### GET /manage/places/{id}

내 자리 상세. 등록 정보(수정 화면의 기본값), 사진, 서류 상태, 슬롯 목록.

```jsonc
{ "ok": true, "data": {
  "place": {
    "id": "cmx5zytwz005io201y90sawye", "kind": "HUB", "category": "SHOPPING_STREET", "status": "PUBLISHED",
    "name": "문서용 달빛 골목 208169", "description": "API 문서의 예시를 만들기 위한 거점이에요. 설명을 고쳤어요.",
    "address": "서울 마포구 와우산로 일대", "district": "마포구", "lat": 37.5519, "lng": 126.9255,
    "rules": { "noise": "앰프는 소형 1대까지 쓸 수 있어요.", "closing": "22시까지 운영을 마쳐 주세요.", "cleanliness": "쓰레기는 되가져가 주세요.", "etc": null },
    "permitBasis": "상인회 자체 운영 구역", "kitchenReady": false, "kitchenNote": null,
    "trdarCd": "3110565", "hotspotCd": "POI007",  // 연결된 상권 코드와 실시간 장소 코드. 없으면 null
    "daytimeBusiness": null, "landlordConsent": false, "depositAmount": null,
    "isSample": false,
    "photos": [ { "id": "cmx5zytxa005ko2011c8do07w", "url": "/uploads/mx5zytx9-d768e586e1db5b46.webp", "alt": "골목 입구의 저녁 풍경" } ]
  },
  "verifications": { "PLACE_PERMIT": { "id": "cmx5zytxg005lo201agud9h4m", "status": "PENDING", "reviewNote": null, "note": "상인회 확인서 2026-12호", "hasFile": true, "isSample": false } },
  "slots": [ { …Slot, "applicantCount": 0 } ]     // 최근 일정부터 150개. 상태별로 나누는 것은 앱이 한다
} }
```

수정할 때는 `place.rules.noise` → `ruleNoise`, `closing` → `ruleClosing`, `cleanliness` → `ruleCleanliness`, `etc` → `ruleEtc`로 옮겨 보낸다.

### POST /manage/places/{id}/shops

거점의 참여 상점(도장을 쿠폰으로 바꿔 주는 기존 골목 가게)을 등록한다. 거점마다 30곳까지다. `GET /manage/places/{id}`의 `shops`에 사용 확인 번호(`pin`), 쿠폰을 받는지(`active`), 발급·사용 쿠폰 수(`issued`, `redeemed`)와 함께 실린다.

| 항목 | 형식 | |
| --- | --- | --- |
| `name` | string | 가게 이름. 2~30자 |
| `category` | `FOOD` \| `CAFE` \| `BAR` \| `GOODS` \| `ETC` | 가게 종류 |
| `benefit` | string | 쿠폰 혜택. 2~60자 |
| `address` | string? | 위치 안내. 60자 이하 |
| `pin` | string | 사용 확인 번호. 숫자 4자리 |
| `active` | boolean? | false면 쿠폰을 더 받지 않는다(이미 받은 쿠폰은 쓸 수 있다) |

### PUT /manage/shops/{id}

참여 상점을 고친다. 본문은 등록과 같다(일부만 보낼 수 없다). 이미 발급한 쿠폰의 혜택 문구는 바뀌지 않는다.

### POST /manage/places/{id}/photos

거점 사진을 올린다. `multipart/form-data`:

| 항목 | |
| --- | --- |
| `file` | JPG, PNG, WebP. `meta.upload.maxBytes` 이하 |
| `alt` | 사진 설명(대체 텍스트). 2~100자 |

서버가 WebP로 다시 인코딩해 저장한다(위치 정보 등 메타데이터가 지워진다). 자리마다 `meta.upload.maxPhotosPerPlace`장까지다(넘으면 409).

```jsonc
// 201
{ "ok": true, "data": { "id": "cmx5zytxa005ko2011c8do07w", "url": "/uploads/mx5zytx9-d768e586e1db5b46.webp", "alt": "골목 입구의 저녁 풍경" } }
```

### DELETE /manage/photos/{photoId}

거점 사진을 지운다.

```jsonc
{ "ok": true, "data": { "placeId": "cmx5zytwz005io201y90sawye" } }
```

### POST /manage/places/{id}/slots

슬롯을 올린다. 본문(날짜와 시각은 한국 시각 기준):

| 항목 | 형식 | |
| --- | --- | --- |
| `title` | string | 자리 이름. 2~40자 |
| `date` | `YYYY-MM-DD` | 운영일 |
| `startTime`, `endTime` | `HH:MM` | `endTime`이 `startTime`보다 이르거나 같으면 다음 날로 본다(자정을 넘기는 운영) |
| `allowedTypes` | string[] | 하나 이상. `FOOD`는 "음식 가능" 서류가 확인된 거점만(아니면 403) |
| `areaSqm` | number | 1~2000 |
| `hasPower`, `hasWater` | boolean? | |
| `feeType` | `FREE` \| `FEE` \| `SUBSIDY` \| `REVENUE_SHARE` | |
| `amount` | number | `FEE`·`SUBSIDY`일 때 필수(원, 1 이상) |
| `sharePct` | number | `REVENUE_SHARE`일 때 필수. 거점 몫 0~`meta.fees.maxPlaceSharePct`(%) |
| `deadlineDate`, `deadlineTime` | `YYYY-MM-DD`, `HH:MM` | 모집 마감 |
| `note` | string? | 500자 이하 |
| `rainPlan` | `PROCEED` \| `POSTPONE` \| `CANCEL` | 비·눈이 올 때의 계획. 필수 |

운영 시간은 30분~12시간, 시작은 지금보다 뒤, 모집 마감은 지금보다 뒤이고 시작보다 앞이어야 한다(어긋나면 400과 `message`).

```jsonc
// 201: Slot
{ "ok": true, "data": { "id": "cmx5zytxu005no201o4rlbtzm", "placeId": "cmx5zytwz005io201y90sawye", "title": "금요일 골목 입구 자리", "status": "RECRUITING", "startAt": "2026-12-05T10:00:00.000Z", "endAt": "2026-12-05T13:00:00.000Z", "applyDeadline": "2026-12-03T14:59:00.000Z", … } }
// 400
{ "ok": false, "message": "입력한 내용을 다시 확인해 주세요.", "fieldErrors": { "title": "자리 이름은(는) 2자 이상 적어 주세요.", "date": "필수 항목이에요.", "allowedTypes": "허용할 콘텐츠 유형을 하나 이상 골라 주세요.", … } }
```

위 예시의 요청은 `{ "title": "금요일 골목 입구 자리", "date": "2026-12-05", "startTime": "19:00", "endTime": "22:00", "allowedTypes": ["GOODS", "PERFORMANCE"], "areaSqm": 12, "hasPower": true, "hasWater": false, "feeType": "REVENUE_SHARE", "sharePct": 7, "deadlineDate": "2026-12-03", "deadlineTime": "23:59", "note": "설치는 시작 30분 전부터 가능해요." }`다.

### GET /manage/slots/{id}

슬롯 심사 화면의 모든 것이다. 아래는 운영이 끝나고 매출 신고와 리뷰까지 들어온 수익 배분 슬롯이다.

```jsonc
{ "ok": true, "data": {
  "slot": { …Slot },                              // "status": "COMPLETED", "feeType": "REVENUE_SHARE", "sharePct": 7, …
  "place": { "id": "cmx5zytwz005io201y90sawye", "name": "문서용 달빛 골목 208169", "district": "마포구", "address": "서울 마포구 와우산로 일대", "isSample": false,
    "rules": { "noise": "…", "closing": "…", "cleanliness": "…", "etc": null },
    "rulesText": "소음: 앰프는 소형 1대까지 쓸 수 있어요.\n마감 시간: …" },   // 지금의 운영 규칙 원문
  "availableEvents": [],                          // 지금 할 수 있는 상태 변경. 모집중이면 ["CLOSE_RECRUITING", "CANCEL"]
  "overlapCount": 0,                              // 같은 거점에서 시간이 겹치고 취소되지 않은 다른 슬롯의 수
  "canAccept": false,                             // 수락할 수 있는 상태인가(심사중일 때만). 거절은 모집중에도 된다
  "candidates": [],                               // 접수 상태의 지원자. 아래 "지원자"
  "accepted": {                                   // 확정된 셀러. 없으면 null
    …Application,                                 // "id": "cmx5zytyh005po201jns7r1iz", "status": "ACCEPTED", "title": "어쿠스틱 듀오 라이브", "decisionNote": "잘 부탁드려요.", …
    "operatorId": "cmx4m0o680005nw501qng723f", "operatorName": "달빛 버스킹", "operatorBio": "통기타와 젬베로 골목을 채우는 2인조 버스킹 팀이에요. …",
    "rating": { "avg": 4.6, "count": 10 }, "verified": { "business": false, "food": false }, "history": null,
    "reliability": { "runs": 13, "noShows": 0 } },   // 출석 기록: 끝난 운영 수와 그 가운데 노쇼 수(지원자도 같다). 이 슬롯과 같은 종류(예시/실제)의 운영만 센다
  "attendance": { "state": "RECONFIRMED", "canMarkNoShow": false },   // 확정된 셀러의 출석 상태와, 지금 노쇼로 기록할 수 있는지. 확정 전이면 null
  "weatherAlert": null,                           // 운영 시간에 비·눈·한파 예보가 있으면 "날씨 경고"
  "others": [ { …Application, "status": "REJECTED", "decisionNote": "이번에는 공연 위주로 구성했어요.", "operatorName": "밤손 공방", … } ],   // 거절됐거나 지원을 취소한 지원서(지원자와 같은 모양)
  "agreements": [ { "userName": "정버스킹", "role": "OPERATOR", "agreedAt": "2026-12-02T10:42:49.924Z" } ],   // 확정 시점의 운영 규칙 동의 기록. 셀러와 호스트 두 건
  "agreementText": "소음: 앰프는 소형 1대까지 쓸 수 있어요.\n마감 시간: …",   // 그때 동의한 규칙 원문. 확정 전이면 null
  "checkin": { "code": "n3hAZJivy1g", "url": "http://localhost:3000/c/n3hAZJivy1g", "count": 3 },   // 방문 확인. 확정 전이면 null
  "runSummary": { "headcount": 40, "checkins": 3, "participationPct": 8, "forContent": { "k": 1, "n": 3, "rate": null }, "forContentSpend": { "k": 1, "n": 1, "rate": null }, "merchantReaction": "HELPED", "complaintCount": 0, "needsCheck": false },   // RunSummary. 확정 전이면 null
  "outcome": { "headcount": 40, "merchantReaction": "HELPED", "complaintCount": 0, "updatedAt": "2026-12-02T10:42:50.160Z" },   // 호스트가 적은 현장 기록. 없으면 null
  "canRecordOutcome": true,                       // 현장 기록을 적을 수 있는가(운영이 끝난 뒤)
  "reviews": {
    "mine": { "id": "cmx5zyua8006no2011xswtwtu", "rating": 4, "comment": "시간을 잘 지키고 정리도 깔끔했어요.", "authorName": "김상인", "isSample": false, "createdAt": "2026-12-02T10:42:50.192Z" },     // 호스트가 셀러에게 남긴 리뷰
    "theirs": { "id": "cmx5zyu9v006ko2016kjuo8ax", "rating": 5, "comment": "안내가 명확하고 자리가 좋았어요.", "authorName": "정버스킹", "isSample": false, "createdAt": "2026-12-02T10:42:50.179Z" },   // 셀러가 거점에 남긴 리뷰
    "canWrite": false },                          // 호스트가 리뷰를 쓸 수 있는가
  "settlement": { …Settlement },                  // 위 "정산"의 예시와 같은 값
  "awaitingSalesReport": false,                   // 수익 배분인데 셀러가 아직 매출을 신고하지 않았다
  "canSettle": true                               // 정산완료로 바꿀 수 있는가
} }
```

**지원자**(`candidates`의 항목)는 Application에 비교용 이력을 붙인 것이다.

```jsonc
{ …Application,
  "operatorId": "cmx4m0o680005nw501qng723f", "operatorName": "달빛 버스킹", "operatorBio": "…",
  "rating": { "avg": 4.7, "count": 9 },           // 거점들에게 받은 별점. 리뷰가 없으면 avg가 null, count가 0
  "verified": { "business": false, "food": false },   // 사업자등록, 영업신고 서류가 확인됐는가
  "history": { …CumulativeSummary } }             // 지난 운영의 누적 성과. 모집중·심사중일 때만 있고 그 뒤에는 null
```

`history`는 이 슬롯과 같은 종류(예시/실제)의 운영만 센다. 예시 계정의 수치가 실제 심사에 섞이지 않게 하려는 것이다. 처음 여는 셀러는 `runs`가 0이다.

`checkin.url`은 서버의 `APP_URL` 설정으로 만든 웹 주소다. 이 주소로 QR을 만들어 현장에 붙인다. 확정된 슬롯을 처음 열 때 코드가 만들어진다.

### POST /manage/slots/{id}/events

슬롯 상태를 바꾼다. 본문:

| 항목 | 형식 | |
| --- | --- | --- |
| `event` | `CLOSE_RECRUITING` \| `REOPEN` \| `COMPLETE` \| `CANCEL` | 모집 마감(→ 심사중) / 다시 모집(심사중 → 모집중, 마감일이 지나지 않았을 때) / 운영완료(종료 시각이 지난 확정 슬롯) / 취소(모집중·심사중, 시작 전의 확정) |
| `reason` | string? | 취소 사유. 200자 이하. 지원자에게 알림으로 간다 |

```jsonc
{ "ok": true, "data": { "id": "cmx5zytxu005no201o4rlbtzm", "status": "REVIEWING" } }
// 409
{ "ok": false, "message": "확정 상태에서는 할 수 없는 작업이에요." }
```

할 수 있는 것은 `GET /manage/slots/{id}`의 `availableEvents`에 있다. 모집 마감일이 지나면 심사중으로, 종료 시각이 지나면 운영완료로 서버가 알아서 바꾼다(조회할 때와 수집기가 1분마다).

### POST /manage/applications/{id}/decision

지원서를 수락하거나 거절한다. 본문:

| 항목 | 형식 | |
| --- | --- | --- |
| `decision` | `accept` \| `reject` | |
| `agreeRules` | boolean | 수락할 때 필수. 운영 규칙을 확인했다는 체크 |
| `note` | string? | 셀러에게 전하는 메모. 300자 이하 |

수락은 슬롯 확정이다. 심사중일 때만 되고(아니면 409), 같은 슬롯의 다른 접수 건은 함께 거절되며, 양쪽의 운영 규칙 동의가 기록되고, 시민 화면(`GET /events`)에 나온다. 거절은 모집중·심사중에 된다.

```jsonc
{ "ok": true, "data": { "id": "cmx5zytyh005po201jns7r1iz", "slotId": "cmx5zytxu005no201o4rlbtzm", "status": "ACCEPTED" } }
// 400. agreeRules 없이 수락
{ "ok": false, "message": "운영 규칙을 확인했다는 체크가 필요해요.", "fieldErrors": { "agreeRules": "확정하려면 체크해 주세요." } }
// 409. 모집중인데 수락
{ "ok": false, "message": "모집중 상태에서는 할 수 없는 작업이에요." }
```

### PUT /manage/slots/{id}/outcome

현장 기록을 저장한다. 운영이 끝난 뒤(COMPLETED, SETTLED)에만 된다(아니면 409). 다시 보내면 덮어쓴다. 본문(세 값 모두 비울 수 있다):

| 항목 | 형식 | |
| --- | --- | --- |
| `headcount` | number \| null | 현장 인원(가장 붐볐을 때 어림한 수). 0~100000 |
| `merchantReaction` | `HELPED` \| `NEUTRAL` \| `HURT` \| null | 주변 상인 반응 |
| `complaintCount` | number \| null | 소음·청결 민원 건수. 0~999 |

```jsonc
{ "ok": true, "data": { "slotId": "cmx5zytxu005no201o4rlbtzm", "headcount": 40, "merchantReaction": "HELPED", "complaintCount": 0 } }
```

### POST /manage/slots/{id}/no-show

확정된 셀러를 노쇼로 기록하거나 기록을 지운다. 본문: `{ "noShow": true }` 또는 `{ "noShow": false }`. 시작하고 30분이 지났는데 도착 확인이 없을 때만 기록할 수 있고(`GET /manage/slots/{id}`의 `attendance.canMarkNoShow`), 셀러에게 알림이 간다. 노쇼 기록은 그 셀러의 출석 기록(`reliability.noShows`)으로 다른 호스트의 심사 화면에 보인다.

```jsonc
// 200
{ "ok": true, "data": { "noShowAt": "2026-12-08T09:40:00.000Z" } }   // 지웠으면 null
// 409
{ "ok": false, "message": "시작하고 30분이 지났는데 도착 확인이 없을 때만 노쇼로 기록할 수 있어요." }
```

### POST /manage/slots/{id}/reviews

운영이 끝난 뒤 셀러에게 리뷰를 남긴다. 한 번만 쓸 수 있다. 본문은 `POST /slots/{id}/reviews`와 같다(`rating`, `comment`).

```jsonc
// 201
{ "ok": true, "data": { "slotId": "cmx5zytxu005no201o4rlbtzm" } }
```

### POST /manage/slots/{id}/settle

정산완료로 바꾼다(운영완료 → 정산완료). 본문:

| 항목 | 형식 | |
| --- | --- | --- |
| `memo` | string? | 200자 이하 |

```jsonc
{ "ok": true, "data": { "id": "cmx5zytxu005no201o4rlbtzm", "status": "SETTLED" } }
// 409. 수익 배분 슬롯인데 매출 신고 전
{ "ok": false, "message": "셀러가 매출을 신고한 뒤에 정산할 수 있어요." }
```

### GET /manage/places/{id}/report?days=&demo=

> 응답의 `livingPop`은 서울 생활인구(OA-23016, 행정동별)로 본 운영일과 비운영일이다. 거점에 연결된 상권의 행정동 값을 쓰고, 연결된 상권이 없거나 받아 둔 값이 없으면 null이다.
> `{ "dong": { "code": "11320514", "name": "창4동", "gu": "도봉구" }, "source": "LIVE", "lastDate": "2026-12-02", "nightly": [ { "date": "2026-11-27", "dow": 5, "samples": 7, "avgPop": 32490, "peakPop": 34012, "share2030": 24.8, "operated": true } ], "comparison": { …아래 comparison과 같은 모양(결제 값은 null) }, "enough": true, "share2030": { "op": 24.7, "nonOp": 24.8 } }`
> `nightly`는 날짜별 야간(17~24시) 평균이고 `share2030`은 20~39세 비중(%)이다. `demo`와 상관없이 실제 수집값만 쓴다. 자료는 닷새쯤 늦게 올라온다.

<!-- 아래는 기존 설명 -->

효과 리포트. `days`는 `14` \| `28`(기본) \| `56`. `demo=1`이면 실제 수집값 대신 시연용 합성 시계열로 계산한다.

```jsonc
{ "ok": true, "data": {
  "place": { "id": "cmx5zytwz005io201y90sawye", "name": "문서용 달빛 골목 208169", "isSample": false, "hotspotCd": "POI007", "trdarCd": "3110565" },
  "days": 14, "since": "2026-11-18T10:42:50.220Z", "until": "2026-12-02T10:42:50.220Z",
  "demo": false,                                  // true면 nightly와 comparison은 실제 값이 아니다. 화면에 "예시"로 표시하고 판단에 쓰지 않게 안내해야 한다
  "hotspot": { "areaCd": "POI007", "name": "홍대 관광특구" },   // 연결된 실시간 장소. null이면 야간 지표를 비교할 수 없다
  "snapshotCounts": { "live": 46, "demo": 0 },    // 기간 안의 스냅샷 수. demo가 0보다 크면 "예시 시계열로 미리 보기"를 권할 수 있다
  "nightly": [ { "date": "2026-12-01", "dow": 2, "samples": 6, "avgPop": 58000, "peakPop": 70000, "avgPayCnt": 171.16666666666666, "avgPayAmt": 5033333.333333333, "operated": false } ],   // 날짜(KST)별 야간 17~24시 평균. dow는 0=일요일. operated는 그날 콘텐츠를 운영했는지. 모두 2개
  "comparison": {
    "op": { "days": 1, "avgPop": 76000, "avgPayCnt": 345, "avgPayAmt": 8233333.333333333 },         // 운영일
    "nonOp": { "days": 1, "avgPop": 58000, "avgPayCnt": 171.16666666666666, "avgPayAmt": 5033333.333333333 },   // 비운영일
    "diffPct": { "pop": 31, "payCnt": 101.6, "payAmt": 63.6 },   // 운영일이 비운영일보다 몇 % 높은지. 한쪽이 없으면 null
    "sameDowPopDiffPct": null, "sameDowPairs": 0,                // 같은 요일끼리만 비교한 인구 변화율과 그 짝의 수
    "caveats": [ "표본이 적어요(운영일 1일, 비운영일 1일). 참고용으로만 봐 주세요.", "…" ]   // 함께 보여야 하는 안내 문장(한국어). 모두 3개
  },
  "enough": false, "minDaysForClaim": 3,          // 운영일과 비운영일이 각각 3일 이상이어야 비교를 말할 수 있다
  "runs": [ {                                     // 기간 안의 콘텐츠 운영 기록, 최근순
    "slotId": "cmx5zytxu005no201o4rlbtzm", "title": "어쿠스틱 듀오 라이브", "contentType": "PERFORMANCE", "operatorName": "달빛 버스킹",
    "status": "SETTLED", "startAt": "2026-12-02T06:42:50.140Z", "endAt": "2026-12-02T09:42:50.140Z", "isSample": false, "sample": false,
    "summary": { …RunSummary } } ],               // 운영이 끝나지 않았으면 null
  "byType": [ { "contentType": "PERFORMANCE", "summary": { …CumulativeSummary } } ],   // 콘텐츠 유형별 누적 성과
  "quarterly": { "quarter": "20262", "areaName": "홍익대", "gu": "마포구", "dong": "서강동", "areaSqm": 43573, "nightPop": 108333, "totalPop": 392275, "nightSales": 523781003, "totalSales": 1068412549 },   // 연결된 상권의 분기 참고 지표. 운영일과 비운영일을 구분할 수 없는 값이다. 없으면 null
  "dataStamp": { … }                              // GET /meta의 dataStamp와 같다
} }
```

인구는 실시간 인구 추정 범위의 중간값, 결제는 신한카드 내국인 결제 집계다. 실시간 장소는 거점보다 넓은 구역이라 거점 한 곳의 변화가 그대로 드러나지 않을 수 있다.

## 7. 공통 (로그인한 사용자)

### GET /notifications

```jsonc
{ "ok": true, "data": {
  "unread": 2,                                    // 안 읽은 알림의 전체 수
  "items": [ { "id": "cmx5zyj060056o201pg4tpejp", "type": "APPLICATION_ACCEPTED", "title": "확정됐어요! 오늘 밤 자리가 생겼어요", "body": "문서용 달빛 골목 208155 · 금요일 골목 입구 자리 (12.5(토) 19:00–22:00)에 \"어쿠스틱 듀오 라이브\"이(가) 확정됐어요. …", "href": "/operator", "readAt": null, "createdAt": "2026-12-02T10:42:35.574Z" } ]   // 최근 50건
} }
```

`title`과 `body`는 저장된 한국어 문장이다. `href`는 웹 화면의 경로이므로 앱은 `type`과 `href`로 이동할 화면을 고른다.

| `type` | 받는 사람 | `href` |
| --- | --- | --- |
| `APPLICATION_RECEIVED`, `RECRUITING_CLOSED`, `SLOT_CONFIRMED`, `SALES_REPORTED` | 호스트 | `/manage/slots/{slotId}` |
| `REVIEW_STARTED`, `APPLICATION_ACCEPTED`, `SLOT_CANCELLED`, `SLOT_SETTLED` | 셀러 | `/operator` |
| `APPLICATION_REJECTED` | 셀러 | `/slots` |
| `SLOT_COMPLETED` | 셀러 / 호스트 | `/operator` / `/manage/slots/{slotId}` |
| `REVIEW_RECEIVED` | 셀러 / 호스트 | `/operator` / `/manage/slots/{slotId}` |
| `VERIFICATION_REVIEWED` | 서류를 올린 사람 | `/operator/profile` / `/manage/places/{placeId}/edit` |
| `ACCOUNT_APPROVED`, `ACCOUNT_SUSPENDED` | 계정 주인 | `/me` |

### POST /notifications/read

모두 읽음으로 바꾼다. 본문 없음.

```jsonc
{ "ok": true, "data": { "updated": 2 } }
```

### POST /verifications

확인용 서류를 올린다. `multipart/form-data`:

| 항목 | |
| --- | --- |
| `kind` | `OPERATOR_BUSINESS` \| `OPERATOR_FOOD` (셀러) / `PLACE_PERMIT` \| `PLACE_KITCHEN` (거점을 관리하는 사람) |
| `file` | 서류 사진. JPG, PNG, WebP. `meta.upload.maxBytes` 이하 |
| `note` | 선택. 허가 번호, 발급처 등. 200자 이하 |
| `placeId` | 거점 서류일 때 필수 |

```jsonc
// 201
{ "ok": true, "data": { "id": "cmx5zytxg005lo201agud9h4m", "kind": "PLACE_PERMIT", "status": "PENDING", "placeId": "cmx5zytwz005io201y90sawye", "note": "상인회 확인서 2026-12호", "isSample": false } }
```

대상(셀러 또는 거점)과 종류마다 한 건이다. 다시 올리면 그 건이 새 파일로 바뀌고 확인 대기로 돌아간다. 확인과 반려는 운영자가 웹에서 하고, 결과는 알림(`VERIFICATION_REVIEWED`)으로 온다. 지금 상태는 `GET /me`(셀러)와 `GET /manage/places/{id}`(거점)의 `verifications`에 있다.

### GET /verifications/{id}/file

서류 이미지를 본다. 올린 사람과 운영자만 볼 수 있다. 성공하면 봉투 없이 이미지를 돌려준다.

```
200  Content-Type: image/webp   Cache-Control: private, no-store   (이미지 바이트)
404  { "ok": false, "message": "찾을 수 없어요." }      다른 사람의 서류이거나 없는 서류(있는지 없는지를 알려 주지 않는다)
401  { "ok": false, "message": "로그인이 필요해요." }
```

공개 주소(`/uploads/…`)로는 읽을 수 없다. `Authorization` 헤더를 붙여 받아야 하므로 이미지 컴포넌트에 주소만 넘기면 안 된다. 받은 이미지를 기기에 캐시하지 않는다.

## 8. 경로 요약

| 경로 | 누가 | |
| --- | --- | --- |
| `GET /meta` | 누구나 | 설정값, 데이터 기준 시각 |
| `GET /events`, `GET /events?ids=` | 누구나 | 오늘 밤·이번 주 콘텐츠, 찜 목록 |
| `GET /events/{slotId}` | 누구나 | 콘텐츠 상세 |
| `GET /places/{id}` | 누구나 | 거점 소개 |
| `GET /checkins/{code}`, `POST /checkins/{code}` | 누구나 | 방문 확인 |
| `POST /checkins/{code}/coupon`, `GET /coupons/{code}`, `POST /coupons/{code}/redeem` | 누구나 | 도장 쿠폰 발급, 조회, 사용 확인 |
| `GET /trail/next?from=`, `GET /trail/board` | 누구나 | 다음 갈 곳, 동네 순위 |
| `GET /outside`, `GET /outside/{id}` | 누구나 | 서울의 다른 밤(서울시 문화행사·야경명소, 공공데이터) |
| `GET /score`, `GET /score/{trdarCd}` | 누구나 | 야간 입지 점수 |
| `POST /reports` | 누구나 | 신고 |
| `POST /auth/login`, `POST /auth/signup` | 누구나 | 토큰 발급 |
| `POST /auth/logout`, `GET /me` | 로그인 | |
| `GET /notifications`, `POST /notifications/read` | 로그인 | 알림 |
| `POST /verifications`, `GET /verifications/{id}/file` | 로그인 | 서류 |
| `GET /slots`, `GET /slots/{id}` | 누구나(로그인하면 내 지원 정보 포함) | 슬롯 검색, 상세 |
| `POST /slots/{id}/applications`, `POST /applications/{id}/withdraw` | 셀러 | 지원, 지원 취소 |
| `GET /operator/home`, `PUT /operator/profile` | 셀러 | 내 활동, 프로필 |
| `POST /operator/slots/{id}/sales`, `POST /slots/{id}/reviews` | 셀러 | 매출 신고, 거점 리뷰 |
| `POST /operator/slots/{id}/attendance` | 셀러 | 참석 확인, 현장 도착 확인 |
| `GET /manage/home` | 호스트 | 관리 홈 |
| `POST /manage/places`, `GET·PUT /manage/places/{id}` | 호스트 | 자리 등록·상세·수정 |
| `POST /manage/places/{id}/photos`, `DELETE /manage/photos/{photoId}` | 호스트 | 사진 |
| `POST /manage/places/{id}/slots` | 호스트 | 슬롯 등록 |
| `GET /manage/slots/{id}` | 호스트 | 심사 화면 |
| `POST /manage/slots/{id}/events`, `POST /manage/applications/{id}/decision` | 호스트 | 상태 변경, 수락·거절 |
| `PUT /manage/slots/{id}/outcome`, `POST /manage/slots/{id}/reviews`, `POST /manage/slots/{id}/settle` | 호스트 | 현장 기록, 셀러 리뷰, 정산 |
| `POST /manage/slots/{id}/no-show` | 호스트 | 노쇼 기록·취소 |
| `POST /manage/places/{id}/shops`, `PUT /manage/shops/{id}` | 호스트 | 참여 상점 등록·수정 |
| `GET /manage/places/{id}/report` | 호스트 | 효과 리포트 |

요청에서 지정한 목록에 없지만 웹 화면에 있어서 함께 만든 것은 `POST /reports`(신고), `POST /manage/slots/{id}/reviews`(호스트의 리뷰), `DELETE /manage/photos/{photoId}`(사진 지우기), `GET /events?ids=`(찜 목록)다.

API에 없는 것: 운영자 기능(계정 승인, 서류 확인, 신고 처리), 찜과 도장판(웹과 같이 기기에만 저장한다), QR 이미지(앱이 `checkin.url`로 만든다).

기존 경로 `/api/health`(`{ "ok": true }`, 봉투의 `data` 없음), `/api/events`, `/api/places/{id}/photos`, `/api/verifications`는 웹 화면이 쓰는 것이고 그대로 있다.

## 9. 구현 위치

| 무엇 | 어디 |
| --- | --- |
| 라우트 핸들러 | `src/app/api/v1/**/route.ts` (인증 확인 → 서비스 호출 → 봉투) |
| 봉투, 오류 변환, 인증·권한, 요청 제한, 본문 검증 | `src/lib/api/http.ts`, `src/lib/api/uploads.ts` |
| 응답 모양 | `src/lib/services/api-shapes.ts`, `api-public.ts`, `api-operator.ts`, `api-manage.ts` |
| 웹 화면과 함께 쓰는 조회 | `src/lib/services/operator.ts`, `manage.ts`, `accounts.ts` |
| Bearer 토큰 | `src/lib/auth/session.ts`의 `getSessionToken`, `issueSession`, `revokeCurrentSession` |
| JSON 본문 검증 | `src/lib/validation.ts`의 `parseJson` |
| 테스트 | `tests/e2e/api.spec.ts`, `tests/unit/api-json.test.ts` |
