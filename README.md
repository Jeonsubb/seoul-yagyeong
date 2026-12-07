# 서울야경

공연이 끝난 밤, 청년 팝업으로 골목에 갈 이유를 만들고 코스와 도장으로 사람을 보내는 야간경제 서비스.

2026 서울 야간경제 활성화 해커톤(Dopamine Seoul 24) 출품작이다. **서울시 공식 서비스가 아니며**, 서울 열린데이터광장 공공데이터를 활용한 시범 서비스다.

![앱 화면: 오늘 밤 코스, 방문 확인 도장, 야간 입지 점수, 지원자 비교](docs/assets/screens/overview.jpg)

화면 속 거점·일정·셀러는 시연용 예시 데이터이고, 혼잡도·날씨·상권 수치는 서울 열린데이터광장에서 수집한 값이다.

- [시연 영상](https://drive.google.com/file/d/1KmatXT-siW_Uso-3WHf0B2divDRr5v4d/view) (3분 37초, 아이폰 시뮬레이터에서 앱을 직접 눌러 가며 녹화)
- [3분 시연 순서](docs/demo.md)
- [예선 기획안](docs/proposal/서울야경_예선기획안.docx)

## 무엇을 하나

골목에 갈 이유가 없으면 안내해도 가지 않는다. 그래서 갈 이유를 먼저 만들고, 그 골목으로 사람을 보낸다.

1. **갈 이유를 만든다.** 상인회·자치구(호스트)가 밤에 쓸 수 있는 자리를 하룻밤 "슬롯"으로 올린다. 청년 셀러가 마켓, 클래스, 공연 같은 콘텐츠로 지원하고, 호스트는 지원자의 지난 운영 성과를 비교해 확정한다.
2. **골목으로 보낸다.** 걸어서 이을 수 있는 자리를 "오늘 밤 코스"로 묶어 보여 준다. 서울시 문화행사 화면에서 알림을 켜 두면 행사가 끝나는 시각에 근처 골목의 열린 자리를 알린다. 현장 QR로 방문을 확인하면 도장이 찍히고, 그 골목 참여 가게의 쿠폰을 받는다.
3. **결과를 남긴다.** 방문 확인과 현장 기록이 운영마다 남고, 효과 리포트가 서울 생활인구로 운영일과 비운영일을 비교한다.

## 누가 쓰나

### 시민: 오늘 밤 갈 곳을 찾는 사람

로그인 없이 쓴다. 오늘 밤과 이번 주에 열리는 콘텐츠를 지도와 목록으로 보고, 혼잡도와 날씨를 확인한다. 현장의 QR로 방문 확인을 남기면 밤 도장판에 도장이 찍히고, 이어 갈 곳을 추천받는다. 한국어·영어·일본어로 볼 수 있다.

![시민 화면: 오늘 밤, 오늘 밤 코스, 콘텐츠 상세, 방문 확인 도장, 도장 쿠폰](docs/assets/screens/citizen.jpg)

### 셀러: 하룻밤 자리를 빌려 여는 청년

야간 입지 점수로 골목을 고르고, 유형·날짜·지역·비용으로 슬롯을 찾아 지원한다. 수익 배분 자리에서는 운영 뒤 매출을 신고한다. 지난 운영의 성과를 본다.

![셀러 화면: 홈, 야간 입지 점수, 점수의 근거, 자리 찾기, 지원서](docs/assets/screens/seller.jpg)

### 호스트: 자리를 내주는 상인회·자치구

거점과 슬롯을 등록하고, 지원자를 지난 운영의 성과와 함께 비교해 확정한다. 운영 후 현장 기록을 남기고 효과 리포트를 본다.

![호스트 화면: 홈, 슬롯 올리기, 지원자 비교, 방문 확인 QR, 효과 리포트](docs/assets/screens/host.jpg)

운영자(플랫폼 운영팀)는 운영 웹(`/admin`)에서 계정 승인, 서류 확인, 신고 처리, 데이터 수집 상태와 플랫폼 수익을 본다. 운영자 화면은 앱에 없다.

## 쓰는 공공데이터

모두 서울 열린데이터광장의 OpenAPI다.

| 데이터 | 번호 | 쓰임 |
| --- | --- | --- |
| 서울시 상권분석서비스 4종 (영역, 길단위인구, 추정매출, 점포) | OA-15560, OA-15568, OA-15572, OA-15577 | 상권별 야간 입지 점수 |
| 서울시 실시간 도시데이터 | OA-21285 | 혼잡도, 날씨와 예보, 효과 리포트 |
| 서울시 문화행사 정보 | OA-15486 | 서울의 다른 밤, 오늘 밤 코스, 행사 종료 알림 |
| 서울시 야경명소 정보 | OA-22579 | 서울의 다른 밤 |
| 행정동별 서울 생활인구 | OA-23016 | 효과 리포트의 운영일·비운영일 비교 |

스키마와 점수 산식, 한계는 [docs/data.md](docs/data.md)에 있다. 인증키가 없으면 저장소에 들어 있는 샘플 스냅샷으로 뜬다.

## 빠른 실행

Docker만 있으면 된다.

```bash
cp .env.example .env
# .env에서 SEOUL_OPENAPI_KEY에 서울 열린데이터광장 인증키를 넣는다 (비워 두면 샘플 스냅샷 모드)
docker compose up
```

`http://localhost:3000`을 연다. DB, 앱, 수집기가 함께 뜨고, 처음 실행하면 마이그레이션·샘플 데이터 적재·예시 데이터 시드가 자동으로 이루어진다. 처음 화면이 뜨기까지는 이미지 빌드 시간을 빼고 10초 안팎이다. 인증키가 있으면 수집기가 약 1분 30초에 걸쳐 실제 데이터로 교체한다.

휴대폰으로 볼 때는 같은 네트워크에서 `http://<PC의 IP>:3000`으로 접속하고, `.env`의 `APP_URL`도 같은 주소로 맞춘다. "내 위치"와 홈 화면 설치는 HTTPS에서만 동작하므로 심사용으로는 [배포](docs/deploy-aws.md)를 권장한다.

### 데모 계정

시드된 예시 계정이며 비밀번호는 모두 `yagyeong1234`다. 로그인 화면에도 안내가 나온다.

| 역할 | 이메일 | 비고 |
| --- | --- | --- |
| 셀러 | `operator@yagyeong.example` | `operator2`~`operator6`도 있다 |
| 호스트 | `manager@yagyeong.example` | 사당오락 달빛야장, 사당1동 먹자골목 |
| 호스트 | `manager2@yagyeong.example` | 건대 맛의거리, 세로수길, 창동역 상점가, 상봉 먹자골목 |
| 운영자 | `admin@yagyeong.example` | |
| 승인 대기 | `pending@yagyeong.example` | 운영 웹의 승인 흐름 확인용 |
| 공간 제공자 | `provider@yagyeong.example` | 2단계. 플래그가 꺼져 있으면 "준비 중" 화면 |

로그인 화면의 "바로 체험하기" 버튼을 누르면 예시 계정으로 한 번에 들어간다.

3분 시연 순서는 [docs/demo.md](docs/demo.md)에 있다. 앱을 처음부터 끝까지 보여 주는 영상은 [시연 영상](https://drive.google.com/file/d/1KmatXT-siW_Uso-3WHf0B2divDRr5v4d/view)이다(3분 37초). 이름을 바꾸기 전의 웹 화면 영상은 [docs/media/bamjari-walkthrough.mp4](docs/media/bamjari-walkthrough.mp4)에 남아 있다(2분 44초, 샘플 스냅샷 상태).

## 네이티브 앱

`mobile/`에 React Native(Expo) 앱이 있다. 시민·셀러·호스트 화면을 모두 담고, 웹과 같은 서버와 데이터를 쓴다. 웹은 그대로 함께 운영한다. 운영자 화면(운영 웹, `/admin`)은 앱에 없다.

```bash
docker compose up        # 서버(웹과 API)를 먼저 띄운다
cd mobile && npm install
npm run ios              # iOS 시뮬레이터의 Expo Go로 연다
```

- 앱은 서버의 JSON API(`/api/v1`)를 부른다. 명세는 [docs/api.md](docs/api.md)에 있다. 앱은 로그인하면 받는 토큰(14일)을 요청마다 붙이고, 웹은 지금처럼 쿠키를 쓴다. 둘 다 같은 서비스 로직과 권한 검사를 거친다.
- 계산 규칙(`src/lib/domain`), 번역 사전(`src/lib/i18n`), 날짜 함수, 야치 그림은 앱이 웹의 파일을 그대로 가져다 쓴다. 한쪽에서 고치면 다른 쪽에도 반영된다.
- 앱에서만 되는 것: 카메라로 QR 찍기, 서류·사진을 카메라나 사진첩에서 바로 올리기, iOS의 시스템 유리 효과.
- 실행 방법, 폴더 구조, 검증한 것과 남은 일은 [mobile/README.md](mobile/README.md)에 있다.

## 로컬 개발

Node.js 22 이상과 Docker(DB용)가 필요하다.

```bash
npm install
cp .env.example .env          # SEOUL_OPENAPI_KEY 입력
npm run db:up                 # PostgreSQL (호스트 5440 포트)
npm run db:migrate
npm run collect:once          # 분기·실시간 데이터 수집 + 점수 계산 (키가 없으면 샘플 적재)
npm run db:seed               # 예시 데이터
npm run dev                   # http://localhost:3000
npm run collector             # (다른 터미널) 주기 수집
```

| 명령 | 설명 |
| --- | --- |
| `npm test` | 단위 테스트 (Vitest, 251개) |
| `npm run test:e2e` | E2E 테스트 (Playwright, 65개). 실행 중인 앱과 시드가 필요하다. 처음에는 `npx playwright install chromium` |
| `npm run typecheck` | 타입 검사 |
| `npm run collect:samples` | 실제 API를 호출해 `data/samples`의 샘플 스냅샷을 다시 만든다 |
| `npm run icons` | 야치 SVG에서 아이콘·미리보기 이미지를 다시 만든다 |
| `npm run db:reset` | DB를 비우고 다시 시드한다 |

E2E는 `E2E_BASE_URL`(기본 `http://localhost:3000`)의 앱을 대상으로 한다. 예시 데이터를 조금씩 소비하므로(리뷰 작성, 승인 등) 깨끗한 상태로 되돌리려면 `docker compose down -v` 후 다시 띄운다.

## 환경변수

`.env.example`에 모두 있다.

| 이름 | 기본값 | 설명 |
| --- | --- | --- |
| `DATABASE_URL` | 로컬 5440 포트 | PostgreSQL 접속 주소 |
| `APP_URL` | `http://localhost:3000` | 앱의 외부 주소. `https://`로 시작하면 세션 쿠키에 `Secure`가 붙는다 |
| `SESSION_SECRET` | (바꿔야 함) | 세션 토큰 해시에 쓰는 비밀값. 운영에서는 32자 이상 임의 문자열 |
| `SEOUL_OPENAPI_KEY` | 빈 값 | 열린데이터광장 인증키. 비우면 샘플 스냅샷 모드 |
| `SEOUL_API_MIN_INTERVAL_MS` | `300` | API 호출 사이 최소 간격 |
| `SEOUL_API_DAILY_BUDGET` | `12000` | 하루 호출 상한(자체 제한) |
| `REALTIME_INTERVAL_MIN` | `30` | 실시간 121곳 수집 주기(분, 최소 10) |
| `FEATURE_PRIVATE_SPACES` | `false` | 2단계: 민간 공간 제공자 기능 |
| `FEATURE_FOOD_CONTENT` | `true` | 음식 콘텐츠 유형. 켜져 있어도 조리 설비와 영업신고가 확인된 거점에서만 열 수 있다. `false`면 전체에서 끈다 |
| `SEED_ON_START` | `true` | 컨테이너 시작 시 사용자 테이블이 비어 있으면 예시 데이터를 넣는다 |
| `DEMO_ROLLING_SCHEDULE` | `true` | 수집기가 예시 일정을 매시간 확인해 7일 앞까지 채운다 |
| `UPLOAD_DIR` / `UPLOAD_MAX_MB` | `./uploads` / `5` | 사진 저장 위치와 용량 제한 |
| `POSTGRES_PASSWORD`, `DB_PORT`, `APP_PORT` | | docker compose 전용 |

## 구조

```
prisma/schema.prisma        데이터 모델, 마이그레이션, 시드 진입점
data/samples/               인증키 없이 쓰는 샘플 스냅샷(실제 응답을 정규화한 값)
src/app/                    화면(App Router), 서버 액션, API
src/components/             UI, 지도, 차트, 폼, 야치(pamini/)
src/lib/domain/             순수 규칙: 점수 산식, 상태 전이, 권한, 오늘 밤 분류, 효과 비교, 야간 성과(outcome.ts)
src/lib/seoul/              OpenAPI 클라이언트(간격 제한·재시도), 응답 정규화, 장소 코드
src/lib/collector/          수집·저장·점수 계산
src/lib/services/           슬롯·지원·확정·리뷰·정산의 DB 처리
src/lib/auth/               비밀번호 해시, 세션, 접근 제어
src/collector/main.ts       수집기 진입점
tests/unit, tests/e2e       단위·E2E 테스트
docs/                       계획, 데이터 스키마·산식, 시연, 캐릭터, 배포
```

| 문서 | 내용 |
| --- | --- |
| [DESIGN.md](DESIGN.md) | 디자인 시스템: 색, 글꼴, 간격, 모서리, 모션, 쓰지 않는 패턴 |
| [docs/plan.md](docs/plan.md) | 데이터 명세 요약, 데이터 모델, 화면 목록 |
| [docs/data.md](docs/data.md) | 확인한 OpenAPI 스키마와 야간 입지 점수 산식, 한계 |
| [docs/demo.md](docs/demo.md) | 3분 시연 시나리오 |
| [docs/api.md](docs/api.md) | 앱용 JSON API(`/api/v1`) 명세 |
| [mobile/README.md](mobile/README.md) | 네이티브 앱 실행 방법과 구조 |
| [docs/designs/night-outcome-loop.md](docs/designs/night-outcome-loop.md) | 야간 성과 루프의 설계 문서. 검토 기록과 구현 대조 보고서는 `docs/designs/_egm/`에 있다 |
| [docs/character.md](docs/character.md) | 야치 캐릭터 가이드 |
| [docs/deploy-aws.md](docs/deploy-aws.md) | AWS 배포 가이드(컨테이너 기반) |
| [docs/decisions.md](docs/decisions.md) | 문제와 접근, 설계 결정(역할, 스택, 슬롯 흐름, 서류 확인, 수익 배분, 야간 성과, 골목 연결 등) |
| [docs/limitations.md](docs/limitations.md) | 알려진 한계: 구현하지 않은 것, 임시로 처리한 것, 데이터의 한계 |

## 더 읽을 것

- [문제와 접근, 설계 결정](docs/decisions.md): 어떤 자리를 다루는지, 역할 이름, 슬롯 흐름, 서류 확인, 수익 배분, 야간 성과, 골목 연결을 왜 이렇게 정했는지.
- [알려진 한계](docs/limitations.md): 구현하지 않은 것, 임시로 처리한 것, 데이터의 한계, 확인하지 못한 것.

## 이름

이름 **서울야경**은 두 가지 뜻이다. 서울의 밤 풍경인 야경(夜景), 그리고 야간경제(夜間經濟)를 줄인 야경(夜經). 서울의 야경이 야간경제가 되게 하자는 이름이다. 영어로는 Seoul Yagyeong, 일본어로는 ソウル夜景으로 적는다. 처음 이름은 "밤자리"였고, 코드 안의 식별자(`bamjari:*` 저장소 키, `bamjari_lang` 쿠키, 패키지 이름, 컨테이너와 DB 이름)는 기기에 저장된 값과 기존 DB를 깨지 않으려고 그대로 두었다.
