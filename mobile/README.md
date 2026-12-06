# 서울야경 앱 (React Native)

서울야경의 네이티브 앱이다. 서울의 밤을 둘러보는 시민, 하룻밤 자리를 빌려 마켓·팝업·클래스를 여는 셀러, 공간을 내어 주는 호스트의 화면을 담는다.
플랫폼을 운영하는 운영자의 도구는 운영 웹에만 있다. 백엔드는 저장소 루트의 Next.js 앱이고, 앱은 그 JSON API(`/api/v1`, 문서는 `docs/api.md`)를 부른다.
웹과 같은 서버, 같은 데이터, 같은 규칙을 쓰고, 웹은 그대로 함께 운영한다.

## 역할별 앱

로그인한 사용자의 역할마다 탭 묶음이 따로 있다. 로그인하면 그 역할의 탭으로, 로그아웃하면 시민의 탭으로 바뀐다.
역할 값(`OPERATOR` 등)과 경로, API 주소는 예전 그대로이고, 화면에 적는 이름만 바뀌었다.

| 역할(화면 이름) | 코드 값 | 탭 | 그 밖에 열 수 있는 화면 |
| --- | --- | --- | --- |
| 시민 | 로그인 안 함 | 오늘 밤 / 도장판 / 찜 / 더보기 | 콘텐츠 상세, 거점, QR 찍기와 방문 확인, 상권 점수 상세, 앱 가이드, 맞춤 설정, 로그인·가입 |
| 셀러 | `OPERATOR` | 홈(다음 일정까지 남은 시간, 해야 할 일, 지원 현황, 나에게 맞는 자리, 성과) / 자리 찾기 / 입지 점수 / 알림 / 내 정보 | 슬롯 상세와 지원, 프로필과 서류, 오늘 밤 둘러보기 |
| 호스트 | `VENUE_MANAGER` | 홈(지금 할 일, 오늘 밤 내 거점의 방문 확인 수, 내 거점) / 내 거점 / 입지 점수 / 알림 / 내 정보 | 거점, 거점 등록·수정(사진, 서류), 슬롯 올리기, 심사·확정, 방문 확인 QR, 현장 기록, 정산, 리뷰, 효과 리포트, 오늘 밤 둘러보기 |
| 운영자 | `ADMIN` | 탭 없음. "운영은 운영 웹에서 해요" 화면 하나(운영 웹 `{서버}/admin` 열기, 계정과 로그아웃, 오늘 밤 둘러보기) | 오늘 밤 둘러보기 |
| 공간 제공자(2단계) | `SPACE_PROVIDER` | 운영자와 같은 화면을 그 역할에 맞는 문구로 보인다(웹 `{서버}/provider` 열기) | 오늘 밤 둘러보기 |

- 승인 전의 호스트(`PENDING`)도 호스트 탭을 보고, 홈과 내 거점 위에 승인 대기 안내가 나온다.
- 시민이 일하는 화면(`/manage/**`, `/operator/profile`)을 열면 로그인 화면으로 간다. 슬롯 상세(`/slots/[id]`)는 공유된 링크로 열 수 있게 로그인 없이 보이고, "로그인하고 지원하기"·"셀러로 가입"을 보인다.
- 시민의 오늘 밤은 야경 카드(지금의 상태를 말하는 헤드라인 "지금 4곳에 불이 켜졌어요"와, 지붕 위에 초롱을 문 야치가 앉은 서울 풍경) 아래에 한 줄 시간표, 유형 칩, "지금 열린 곳" 큰 그림 카드(가로로 넘김, "지도로 보기"로 지도를 편다), "이번 주" 썸네일 목록 순서다. 사진이 없는 콘텐츠는 유형별 밤 풍경 그림(`components/NightArt.tsx`)을 쓴다.
- 콘텐츠 상세는 위쪽을 큰 그림(거점 사진이 있으면 사진)으로 채우고, 뒤로·공유·찜을 그 위의 동그란 버튼으로 둔다. 아래에 길 찾기와 QR 방문 확인을 붙인다.
- 상단 바 왼쪽에는 글자 없이 야치만 둔다(누르면 그 역할의 첫 탭으로 간다). 밤에는 초롱을 가장 밝게 켠다.
- 시민 첫 화면의 상단 바는 검색창이다(`features/citizen/Search.tsx`). 누르면 검색 화면(`/search`)이 열린다. 검색어가 없으면 동네(자치구) 칩을 보여 주고, 검색어를 넣으면 동네, 이번 주 콘텐츠, 서울의 다른 밤을 함께 찾는다(받아 둔 목록 안에서 찾는다). 동네를 고르면 첫 화면(제목, 오늘 밤, 서울의 다른 밤, 이번 주)이 그 동네로 걸러지고, 검색창에 동네 이름과 지우기 버튼이 보인다. 고른 동네는 기기에만 저장한다(`stores/area.ts`).
- 시민의 오늘 밤에는 걸어서 이을 수 있는 자리를 묶은 "오늘 밤 코스"(`features/citizen/Course.tsx`), 날짜를 고르는 "이번 주" 타임라인(`WeekTimeline.tsx`)이 있고, 18시부터 다음 날 6시까지는 앱 전체가 밤 테마로 바뀐다(`components/Night.tsx`). 새 화면을 만들 때 노란 면이나 흰 면 위에 글자를 얹으면 `<Day>`로 감싸야 밤에도 읽힌다.
- 방문 확인을 마치면 도장 찍는 순간 화면(`features/citizen/StampMoment.tsx`)이 한 번 뜬다: 몇 번째 도장인지, 오늘 밤 등불, 연속으로 나온 밤 수, 다음 자리.
- "오늘 밤 둘러보기"(`/tonight`)는 시민의 오늘 밤과 같은 화면을 탭 위에 띄운다. 시민에게만 뜻이 있는 처음 안내·함께하기·QR 버튼은 뺀다.
- 골목 연결: 콘텐츠 상세의 "근처 가게"(`features/citizen/Shops.tsx`), 도장 찍는 순간의 "쿠폰 받기" → 가게 고르기(`app/coupons/pick/[code].tsx`) → 쿠폰 화면(`app/coupons/[coupon].tsx`, 직원이 가게 번호 4자리를 입력), 도장판의 "내 쿠폰"(`stores/coupons.ts`, 기기에만 저장). 문화행사 화면의 "끝나면 골목 알려 주기"(`features/citizen/EndAlertButton.tsx`)는 기기의 예약 알림을 쓴다(`expo-notifications`). 호스트는 거점 화면의 "참여 상점"(`features/manage/Shops.tsx`)에서 가게와 혜택을 등록한다.
- 운영 안전장치(`features/safety/`): 날씨 경고 배너(`WeatherAlert.tsx`)는 셀러 홈, 슬롯 상세, 호스트 홈과 슬롯 화면, 시민의 콘텐츠 상세에 같은 모습으로 나온다. 셀러의 출석(`Attendance.tsx`)은 홈의 다음 일정 카드와 슬롯 상세에서 "참석 확인", "도착 확인"(안전 점검 시트)으로 남기고, 호스트는 슬롯 화면에서 출석 상태를 보고 노쇼를 기록한다. 슬롯을 올릴 때 우천 계획을 반드시 고르고, 거점 정보에 현장 비상 연락처를 적을 수 있다.

시민 화면은 한국어·영어·일본어로, 셀러·호스트의 일하는 화면은 웹과 같이 한국어로만 나온다. 탭 이름, 내 정보, 운영자 화면은 언어를 고르는 곳이라 언어 설정을 따른다.

- Expo SDK 58 (관리형), React Native 0.88, React 19.3, TypeScript strict, Expo Router(파일 기반 경로)
- iOS와 Android가 한 코드다. 확인은 iOS 시뮬레이터에서만 했다.
- Expo Go에서 돈다. 네이티브 빌드가 필요 없다.

## 실행

먼저 저장소 루트에서 웹 서버를 띄운다(`npm run dev`, http://localhost:3000). 앱의 첫 화면에 서버 상태가 보인다.

```bash
cd mobile
npm install
npm run ios        # Metro를 띄우고 iOS 시뮬레이터의 Expo Go에서 연다(Expo Go가 없으면 설치한다)
npm run android    # Android 에뮬레이터
npm start          # Metro만 띄운다. 터미널의 QR 코드를 휴대폰의 Expo Go로 찍는다
```

시뮬레이터가 여러 대 떠 있으면 `npm run ios`가 고르는 기기가 원하는 기기가 아닐 수 있다. 기기를 정해서 열려면 `npm start`로 Metro를 띄운 뒤 다음처럼 한다(Expo Go가 그 기기에 설치돼 있어야 한다).

```bash
xcrun simctl launch <UDID> host.exp.Exponent --initialUrl exp://127.0.0.1:8081
```

`xcrun simctl openurl <UDID> exp://…`로 열면 "'Expo Go'에서 열겠습니까?"라는 시스템 창이 뜨고, 손으로 눌러야 한다.

### 휴대폰에서

1. 휴대폰에 Expo Go(SDK 58)를 설치한다. 휴대폰과 Mac이 같은 Wi-Fi에 있어야 한다.
2. `mobile/.env`를 만들고 Mac의 LAN 주소를 적는다. 휴대폰의 `localhost`는 휴대폰 자신이라서 기본값으로는 서버에 닿지 않는다.
   ```
   EXPO_PUBLIC_API_URL=http://192.168.0.12:3000
   ```
3. 웹 서버는 평소처럼 띄운다(`npm run dev`). 기본으로 LAN에서도 접속된다. 닿지 않으면 Mac의 방화벽을 확인한다.
4. `npm start` 뒤에 QR 코드를 찍는다. 환경 변수를 바꾸면 Metro를 다시 띄운다.

### 환경 변수

| 이름 | 기본값 | 뜻 |
| --- | --- | --- |
| `EXPO_PUBLIC_API_URL` | `http://localhost:3000` | API 서버 주소. iOS 시뮬레이터는 기본값 그대로, Android 에뮬레이터는 `http://10.0.2.2:3000`, 휴대폰은 Mac의 LAN 주소 |

`EXPO_PUBLIC_`으로 시작하는 값은 앱 묶음에 그대로 들어간다. 비밀 값을 넣지 않는다. 예시는 `.env.example`에 있다.

### 명령

| 명령 | 하는 일 |
| --- | --- |
| `npm run typecheck` | `tsc --noEmit`. 공유하는 웹 파일도 함께 검사한다 |
| `npm run lint` | `expo lint` (ESLint, eslint-config-expo) |
| `npm run assets` | 야치 SVG에서 앱 아이콘과 스플래시 그림을 다시 만든다(`scripts/gen-assets.ts`) |

## 폴더

```
mobile/
  app.json              이름, 식별자(kr.seoulyagyeong.app), scheme(seoulyagyeong), 아이콘, 스플래시
  metro.config.js       웹과 공유하는 폴더를 Metro가 보게 한다
  tsconfig.json         경로 별칭
  scripts/gen-assets.ts 아이콘·스플래시 생성
  assets/images/        생성된 그림(직접 고치지 않는다)
  src/
    app/                경로. 파일 하나가 화면 하나다(Expo Router)
      _layout.tsx         뿌리: 기기 저장소 읽기, 로그인 되살리기, 역할별 탭 묶음을 고르는 Stack(Stack.Protected)
      (citizen)/          시민의 탭: index(오늘 밤) stamps(도장판) favorites(찜) more(더보기)
      (seller)/           셀러의 탭: index(홈) slots(자리 찾기) score(입지 점수) notifications(알림) me(내 정보)
      (host)/             호스트의 탭: index(홈) places(내 거점) score notifications me
      (ops)/index.tsx     운영자·공간 제공자의 화면(탭 없음)
      tonight.tsx         오늘 밤 둘러보기(셀러·호스트·운영자)
      events/ places/ c/ scan.tsx score/ slots/ manage/ operator/   탭 밖의 상세·작성 화면(어느 역할이든 지금 탭 위에 열린다)
      login.tsx signup.tsx guide.tsx  로그인, 가입, 앱 가이드(탭 밖)
      settings.tsx        맞춤 설정(시트)
    features/           화면을 이루는 부품. 영역별로 나눈다
      citizen/            시민 화면(TonightScreen은 오늘 밤 탭과 오늘 밤 둘러보기가 함께 쓴다), 점수의 부품과 API
      operator/           셀러 화면(OperatorHome = 셀러의 홈 탭)
      manage/             호스트 화면(HostHome = 홈 탭, HostPlaces = 내 거점 탭)
      score/              입지 점수 탭(셀러와 호스트가 함께 쓴다)
      account/            로그인한 역할이 함께 쓰는 것: 계정 카드, 내 정보, 알림 탭, 운영자 화면
      settings/           맞춤 설정 카드(설정 시트, 더보기, 내 정보가 함께 쓴다)
      auth/               로그인, 가입
    components/         기본 컴포넌트(디자인 시스템). '@/components'에서 불러 쓴다. RoleTabs가 역할의 탭 묶음을 그린다
    api/                client.ts(요청, 오류), query.ts(TanStack Query), auth.ts, health.ts
    auth/               AuthProvider(useAuth), roles.ts(역할 → 탭 묶음, 첫 화면, useGoHome)
    i18n/               useT, useLocale, 앱 전용 문구(messages.ts)
    stores/             기기에만 두는 값: 언어, 맞춤 설정, 찜, 도장, 방문 확인 토큰
    lib/dates.ts        웹의 날짜 함수 중 앱에서 못 쓰는 것 하나를 대신한다
    theme.ts            색, 간격, 모서리, 글자 크기, 그림자
```

## 웹과 코드를 공유하는 방법

순수 코드는 복사하지 않고 저장소 루트의 `src/`에 있는 파일을 그 자리에서 불러온다.

| 별칭 | 가리키는 곳 | 예 |
| --- | --- | --- |
| `@/*` | `mobile/src/*` | `import { Screen } from '@/components'` |
| `@shared/*` | `../src/lib/*` | `import { formatKstRange } from '@shared/time'` |
| `@pamini/*` | `../src/components/pamini/*` | 야치 SVG. `Yachi` 컴포넌트가 쓰므로 화면에서 직접 불러올 일은 없다 |

- 별칭은 `tsconfig.json`의 `paths`에 있고 Expo가 그대로 읽는다. `metro.config.js`의 `watchFolders`는 `../src/lib`와 `../src/components/pamini`만 본다. 그 밖의 웹 폴더는 앱에서 불러올 수 없다.
- 불러와도 되는 것: `@shared/i18n/{config,ko,en,ja,labels,translate}`, `@shared/domain/*`, `@shared/time`, `@shared/districts`, `@shared/geo`. 타입 검사와 실행을 모두 확인했다.
- 불러오면 안 되는 것: `@shared/i18n/index`(`next/headers`를 쓴다), `@shared/db`, `@shared/services/*`, `@shared/auth/*`, `@shared/env` 등 prisma나 Node API를 쓰는 파일.
- 앱의 `@/`는 `mobile/src`이고 웹의 `@/`는 저장소의 `src`다. 공유하는 파일 안에서 `@/…`로 불러오면 앱에서 찾지 못한다. 지금 공유하는 파일은 모두 상대 경로로 불러온다.
- 공유 파일은 웹의 것이다. 앱 때문에 고쳐야 하면 웹 담당자와 맞춘다.

**알려진 문제 하나.** `@shared/time`의 `relativeDayLabel(now, d, 'en' | 'ja')`는 `Intl.RelativeTimeFormat`을 쓰는데, React Native의 JS 엔진(Hermes)에는 이것이 없어서 오류가 난다("undefined cannot be used as a constructor"). 한국어는 괜찮다. 앱에서는 `@/lib/dates`의 `relativeDay`를 쓴다. `@shared/time`의 나머지 함수(`Intl.DateTimeFormat`을 쓰는 것 포함)는 세 언어 모두 동작한다.

## 화면을 추가하는 방법

1. **경로를 만든다.** `src/app/` 아래에 파일을 만들면 그 경로가 생긴다.
   - 탭의 화면은 역할의 묶음 폴더(`(citizen)`, `(seller)`, `(host)`)에 있다. 그 파일을 고친다. 탭을 더하는 법은 아래 "역할에 탭을 더하는 방법".
   - 그 밖의 화면(상세, 작성, 방문 확인)은 묶음 밖에 만든다. 예: `src/app/events/[id].tsx` → `/events/abc`. 탭 밖의 화면은 어느 역할이든 지금 탭 위에 쌓이고, 탭 바가 보이지 않는다.
   - 로그인한 사람만 쓰는 화면이면 뿌리 `_layout.tsx`의 `Stack.Protected guard={status !== 'signedOut'}` 안에 `Stack.Screen`을 더한다(로그인하지 않았으면 로그인 화면으로 간다).
   - 화면을 여는 법: `router.push('/events/abc')`. 경로 문자열은 타입으로 검사된다(Metro가 떠 있을 때 `.expo/types`가 갱신된다).
   - 탭으로 가는 주소에는 묶음 이름을 붙인다: `router.navigate('/(seller)/slots')`. 네 묶음이 모두 `/`를 첫 화면으로 쓰고 셀러와 호스트는 `/score`, `/me`도 함께 쓰므로, 묶음 이름이 없으면 다른 역할의 탭을 가리킬 수 있다.
   - 탭 밖의 화면에서 역할의 첫 탭으로 돌아갈 때는 `useGoHome()`(`@/auth/roles`)을 쓴다. 탭이 아래에 있으면 그 위를 걷고, 없으면(로그인 직후, 앱 링크로 연 화면) 지금 화면을 탭으로 바꾼다.
2. **`Screen`으로 시작한다.** 노치, 홈 표시 막대, 떠 있는 바와 겹치지 않게 여백을 잡아 준다.
   ```tsx
   import { Button, Card, Screen, Text } from '@/components';
   import { useT } from '@/i18n';

   export default function EventScreen() {
     const t = useT();
     return (
       <Screen title="제목" backLabel={t('nav.tonight')} footer={<Button title="방문 확인" />}>
         <Card>
           <Text>본문</Text>
         </Card>
       </Screen>
     );
   }
   ```
   - 탭의 첫 화면은 `backLabel`을 주지 않는다(브랜드가 있는 상단 바가 된다).
   - 시트는 뿌리 `_layout.tsx`의 `Stack.Screen`에 `presentation: 'modal'`을 주고 `<Screen bar="none" sheet>`로 쓴다.
   - `Screen`을 쓰지 않는 화면(지도 등)은 `useScreenInsets()`로 비워야 할 높이를 얻는다.
3. **글자는 `@/components`의 `Text`만 쓴다.** react-native의 `Text`를 쓰면 큰 글씨 설정이 적용되지 않는다.
4. **부품은 `src/features/<영역>/`에 둔다.** 탭 파일은 대개 그 화면 컴포넌트를 그리기만 한다(예: `(seller)/index.tsx` → `features/operator/OperatorHome.tsx`, `(host)/index.tsx` → `features/manage/HostHome.tsx`). 두 역할이 함께 쓰는 탭(입지 점수, 알림, 내 정보)은 화면을 `features`에 두고 두 묶음의 탭 파일이 같은 컴포넌트를 그린다.
5. **예시 데이터에는 `SampleBadge`를 붙인다.** API 응답의 `sample`(또는 `isSample`)이 참이면 반드시 붙인다.

### 역할에 탭을 더하는 방법

예: 셀러에게 "정산" 탭을 더한다.

1. `src/app/(seller)/settlements.tsx`를 만든다. 묶음 폴더에는 탭 파일과 `_layout.tsx`만 둔다(그 밖의 파일도 탭이 된다). 상세 화면은 묶음 밖에 만든다.
2. `src/app/(seller)/_layout.tsx`의 목록에 한 줄을 더한다. 목록의 순서가 탭의 순서이고, 첫 줄(`index`)이 그 역할의 첫 화면이다.
   ```tsx
   { name: 'settlements', title: t('m.tab.settlements'), icon: 'list' },
   ```
3. 탭 이름은 `src/i18n/messages.ts`의 `m.tab.*`에 ko·en·ja로 넣는다. 아이콘은 `src/components/Icon.tsx`의 선 아이콘이고, 없으면 같은 굵기(24칸, 선만)로 더한다.
4. 안 읽은 수 같은 숫자는 `badge`로, 그 숫자를 읽어 줄 이름은 `accessibilityLabel`로 넘긴다(알림 탭 참고).

탭 바는 `components/RoleTabs.tsx`가 그린다. 탭 화면을 react-native-screens의 화면으로 떼었다 붙이지 않게(`detachInactiveScreens={false}`) 해 두었다. 떼어 두면 로그인·로그아웃으로 묶음이 바뀔 때 새 묶음의 첫 탭이 가끔 그려지지 않는다(탭 바만 보인다).

새 역할 묶음을 만들 때는 `auth/roles.ts`의 `AppRole`, `ROLE_HOME`과 뿌리 `_layout.tsx`의 `Stack.Protected`를 함께 고친다.

### 디자인

기준은 저장소 루트의 `DESIGN.md`다. 값은 `src/theme.ts`에 있다(웹의 `src/app/globals.css`와 같은 값).

- 색은 흰색, 남색, 노랑뿐이다. 회색을 쓰지 않는다. 옅은 면과 선은 `tint(0.08)`처럼 남색의 투명도로 만든다. 어두운 테마는 없다.
- 노란 버튼(`Button`의 기본)은 화면마다 하나다. 나머지는 `variant="secondary"`.
- 유리(`GlassBar`)는 떠 있는 상단 바와 탭 바에만 쓴다. 카드에는 쓰지 않는다.
- 야치의 표정은 `docs/character.md`를 따른다. 빈 화면은 `sleepy`, 오류는 `surprised`, 완료는 `celebrate`.

### API를 부르는 법

경로는 `docs/api.md`처럼 `/api/v1`을 뺀 부분만 적는다.

```tsx
import { useQuery } from '@tanstack/react-query';
import { api, isApiError } from '@/api/client';

const { data, error, isPending, refetch } = useQuery({
  queryKey: ['events'],
  queryFn: ({ signal }) => api.get<EventsResponse>('/events', { signal }),
});

try {
  await api.post(`/slots/${id}/applications`, { message });
} catch (e) {
  if (isApiError(e)) {
    e.status;        // 400, 401, 403 … 서버에 닿지 못했으면 0
    e.message;       // 서버가 준 문장(e.hasServerMessage가 true일 때 그대로 보여 준다)
    e.fieldErrors;   // { email: '이메일 형식을 확인해 주세요.' } → TextField의 error로 넘긴다
    e.isOffline;     // 서버에 닿지 못함
  }
}
```

- 성공하면 `data`만 돌려주고, 실패하면 `ApiError`를 던진다.
- 로그인돼 있으면 토큰을 자동으로 붙인다. 401이 오면 자동으로 로그아웃된다.
- 응답 타입은 `docs/api.md`를 보고 영역별 파일(`features/<영역>/api.ts`)에 적는다.

### 로그인 상태

```tsx
const { user, status, signIn, signOut } = useAuth();   // '@/auth/AuthProvider'
user?.role;   // 'OPERATOR'(셀러) | 'VENUE_MANAGER'(호스트) | 'SPACE_PROVIDER'(공간 제공자) | 'ADMIN'(운영자)

const role = useAppRole();   // '@/auth/roles': 'citizen' | 'seller' | 'host' | 'ops'
const goHome = useGoHome();  // 그 역할의 첫 탭으로
```

로그인이 필요한 동작에서는 `router.push('/login')`으로 로그인 화면을 연다. 로그인하면 뿌리 Stack이 시민 탭을 닫고 그 역할의 탭을 연다(`Stack.Protected`의 `guard`와 `redirectTo`). 로그인 화면은 그 아래에 다른 화면(예: 슬롯 상세)이 있으면 그리로 돌아가고, 없으면 그 역할의 첫 탭으로 간다. 로그인 상태를 되살리는 동안에는 시민 탭이 깔리고, 스플래시 화면은 그 역할의 탭으로 바뀐 뒤에 걷힌다. 토큰은 기기의 보안 저장소(`expo-secure-store`)에 있다.

### 기기에만 두는 값

서버로 보내지 않는 값이다. `@/stores`에서 불러 쓴다.

| 값 | 쓰는 법 |
| --- | --- |
| 찜 | `const { ids, has, toggle } = useFavorites()` |
| 밤 도장 | `const { stamps, clear } = useStamps()`, `recordStamp(stamp)` |
| 연령대, 큰 글씨 | `const { prefs, setAge, setBigText } = usePrefs()` |
| 언어 | `useLocale()`, `setLanguage('en')` |
| 방문 확인 토큰 | `checkinTokenFor(code)`, `markCheckinDone(code)`, `useCheckin(code)` |

새 값이 필요하면 `stores/createStore.ts`의 `createDeviceStore(키, 기본값, 검증 함수)`로 만든다. 앱이 뜰 때 한 번 읽어 두므로 화면에서는 동기로 읽는다.

## 문구를 추가하는 방법

```tsx
const t = useT();
t('nav.tonight');                 // 웹과 함께 쓰는 문구
t('count.spots', { n: 3 });       // 자리표시 {n}
t('m.login.title');               // 앱에만 있는 문구
```

- **웹에도 있는 문구**는 저장소 루트의 `src/lib/i18n/ko.ts`, `en.ts`, `ja.ts`에 있다. 이미 있는 키를 먼저 찾아 쓴다. 새 키를 넣는 것은 웹 파일을 고치는 일이므로 웹 담당자와 맞춘다.
- **앱에만 있는 문구**는 `src/i18n/messages.ts`에 넣는다. 키는 `m.`으로 시작한다. `mobileKo`에 넣고 `mobileEn`, `mobileJa`에도 같은 키를 넣는다. 하나라도 빠지면 타입 오류가 난다.
- 언어는 기기에 저장한다. 저장된 값이 없으면 기기 언어가 아니라 한국어다(웹과 같은 규칙).
- 날짜와 요일은 `@shared/time`의 함수에 `useLocale()`의 값을 넘겨 만든다.
- 웹에서 셀러·호스트 화면의 문구는 한국어뿐이다(사전에 없다). 앱에서 그 화면을 번역할지는 정해지지 않았다. 탭 이름(`m.tab.*`), 내 정보(`m.me.*`), 운영자 화면(`m.ops.*`)은 번역돼 있다.
- 역할의 화면 이름은 시민·셀러·호스트·운영자다(en: citizen, seller, host, operations team / ja: 市民, セラー, ホスト, 運営者). 역할 칩은 `m.role.*`에 있다. "운영"이 한 번의 운영을 뜻하는 말(운영 규칙, 운영완료, 운영일 등)은 그대로 둔다.

## 검증한 것 (2026-12-04, 역할별 앱으로 나눈 뒤, iPhone 17 시뮬레이터, Expo Go)

화면은 앱 안의 임시 이동 장치와 임시 로그인 경로로 열었고, 확인이 끝난 뒤 모두 지웠다.

- **시민**: 오늘 밤, 도장판, 찜, 더보기를 한국어와 영어로 캡처했다. 콘텐츠 상세가 시민 탭 위에 열렸다. 일하는 화면(`/manage/slots/…`, `/operator/profile`)을 열면 로그인 화면으로 갔다.
- **셀러**: 홈, 자리 찾기, 입지 점수, 알림(안 읽은 수 배지), 내 정보(일본어 포함). 슬롯 상세, 프로필, 오늘 밤 둘러보기, 그 안의 콘텐츠 상세, 상권 점수 상세가 셀러 탭 위에 열렸다.
- **호스트**: 홈(지금 할 일), 내 거점, 입지 점수, 알림, 내 정보. 슬롯 심사 화면이 호스트 탭 위에 열렸다.
- **운영자**: 탭 없는 운영자 화면(운영 웹 주소, 계정, 오늘 밤 둘러보기). 오늘 밤 둘러보기와 콘텐츠 상세가 그 위에 열렸다.
- **바뀜**: 로그인하면 그 역할의 탭으로, 로그아웃하면 시민 탭으로 바뀌었다. 바뀔 때마다 뿌리 Stack에 묶음이 하나만 남는 것을 내비게이션 상태로 확인했다. 로그인된 채로 앱을 다시 열면 스플래시 다음에 바로 그 역할의 탭이 나왔다.
- Metro 로그에 오류와 경고가 없었다.

## 검증한 것 (2026-12-02, iPhone 17 시뮬레이터, Expo Go)

시뮬레이터를 손으로 누를 도구가 없어서, 화면은 앱 안의 임시 이동 장치로 열고 동작은 앱의 실제 함수를 코드로 불러 확인했다. 확인이 끝난 뒤 임시 장치는 모두 지웠다.

- **화면**: 시민 13개, 셀러 8개, 호스트 12개 화면을 열어 캡처했다. 모두 오류 없이 그려졌고 Metro 로그에도 오류가 없었다.
- **언어와 설정**: 시민 화면을 영어·일본어로, 큰 글씨와 연령대(20대) 필터를 켠 상태로 확인했다.
- **방문 확인**: 호스트가 받은 QR 코드로 앱이 방문 확인을 보내면 서버의 건수가 0에서 1로 늘었다. 같은 기기로 다시 보내면 "이미 확인했어요"로 처리됐고, 도장판에 도장·불 켠 동네·지나온 길·다음 갈 곳이 나왔다.
- **운영 흐름**: 앱의 함수로 호스트 슬롯 등록(모집중) → 셀러 지원(접수) → 모집 마감(심사중) → 확정 → 시민 목록에 노출 → 취소하면 목록에서 빠짐까지 돌렸다.
- **올리기**: 거점 사진 올리기와 지우기, 서류 올리기와 인증된 다시 보기가 됐다. 기기 파일은 Blob으로 읽어서 보낸다(Expo SDK 58의 fetch가 `{ uri }` 형식을 받지 않는다).

## 아직 안 된 것

**확인하지 못한 것**

- 손으로 누르는 동작 자체(버튼 반응, 키보드, 스와이프). 동작의 결과는 위처럼 코드로 확인했다.
- 카메라로 QR 찍기. 시뮬레이터에 카메라가 없어 코드 직접 입력으로 확인했다.
- 앱 밖의 링크로 화면 열기(`seoulyagyeong://c/{코드}`). Expo Go에서는 이 주소를 쓸 수 없고 개발 빌드부터 쓸 수 있다. 로그인한 역할로 링크를 열면 아래에 깔린 시민 탭이 빠지고, 뒤로 가기가 그 역할의 탭으로 가도록 만들었지만 확인하지 못했다.
- 승인 전 호스트의 안내. 시드의 `pending@yagyeong.example`이 이미 승인돼 있어 화면으로 보지 못했다(안내를 띄우는 조건은 예전과 같다).
- 운영자 화면의 "운영 웹 열기"를 실제로 눌러 브라우저가 열리는 것.
- Android, 실제 휴대폰, 개발 빌드와 배포 빌드. 한 번도 실행하지 않았다.
- iOS 26보다 낮은 버전의 흐림 유리와 "투명도 줄이기" 설정.

**만들지 않은 것**

- 앱의 자동 테스트.
- 푸시 알림. 알림은 앱 안의 알림 화면으로만 본다.
- 야치의 움직임(통통 뛰기 등). 그림만 나온다.
- 언어별 앱 이름(일본어 "ソウル夜景").

**배포하려면**

- 서버가 HTTPS여야 한다. 배포 빌드에서는 iOS와 Android가 `http://` 주소를 막는다. `EXPO_PUBLIC_API_URL`을 HTTPS 주소로 둔다.
- Android 빌드에서 지도를 쓰려면 Google 지도 키가 필요하다. 빌드할 때 `GOOGLE_MAPS_ANDROID_API_KEY` 환경변수로 넣는다(`app.config.ts`). iOS는 Apple 지도라 키가 필요 없다.
- 카메라·사진첩·위치 권한의 안내 문구는 `app.json`에 한국어로 들어 있다. Android의 마이크 권한은 쓰지 않아서 막아 두었다.
- 시민이 휴대폰 카메라로 QR을 찍으면 웹의 방문 확인 화면이 열린다. 앱이 설치된 휴대폰에서 바로 앱이 열리게 하려면 도메인을 정한 뒤 유니버설 링크(iOS)와 앱 링크(Android)를 설정해야 한다.
- 앱스토어·구글 플레이 개발자 계정과 심사가 필요하다.

**알아 둘 것**

- Expo Go에서는 오른쪽 위에 Expo의 파란 톱니 버튼이 떠서 상단 바의 버튼을 가린다. 끌어서 옮길 수 있다. 앱의 일부가 아니다.
- `react-native-gesture-handler`, `react-native-reanimated`, `react-native-worklets`는 템플릿에 있던 것을 남겨 뒀다. 지금 코드는 쓰지 않는다.
- 앱 아이콘과 스플래시의 바탕은 첫 화면 야경 카드의 하늘색(`#E3E8FF`)이다. 노랑 바탕에서는 야치의 초롱 불빛이 묻혀서 바꿨다. `npm run assets`로 다시 만든다.
