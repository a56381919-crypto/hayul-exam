# 오늘의 공부 — 하율 초졸 검정고시 학습계획

2028년 4월 **초졸 검정고시**를 준비하는 하율의 학습 플래너입니다.
2026-12-24 사용자가 첨부한 시안 『오늘의 공부』를 그대로 옮겨 전면 개편했습니다 — **연하늘 배경 `#e9f1f7` · 흰 카드 · 딥네이비 잉크 `#1d3150` · 리프 그린 `#2f7d5b` · 썬 옐로우 `#ffe27a` · 레이트 코랄 `#b4472f`**, 제목 `Jua` + 본문 `Gowun Dodum`(둘 다 자체 호스팅), 다크 모드(`prefers-color-scheme: dark`) 지원.

- 배포 주소: **https://hayul-exam.vercel.app**
- GitHub 저장소: https://github.com/a56381919-crypto/hayul-exam (`main` 브랜치에 push하면 Vercel 자동 배포)
- 데이터: Supabase `nwvnwhucpfjuplectnij` 프로젝트의 **`hy_` 접두사 테이블/RPC + 비공개 버킷 `hy-english-audio`** 만 씁니다(『함께챌린지』·『마음자람홈스쿨』 객체와 분리).
- 피클 로그인 없이 독립 URL로 열리며, 앱 안은 **가족 아이디/비밀번호 로그인**으로 보호됩니다. 로그인 전에는 어떤 학습 기록도 보이지 않습니다.

## 화면과 기능 (시안 『오늘의 공부』)

하단 고정 탭 4개: **`오늘` / `과목` / `오답` / `부모`**. 탭바 바로 위에는 하단 고정 오디오 플레이어 바(`#pl`, `#au` 컨트롤)가 있고, 본문(`main`) 하단 여백은 `210px + safe-area`로 넉넉하게 둡니다. 체크 원은 시안대로 **20×20px**.

| 탭 | 내용 |
| --- | --- |
| **오늘** | `주간 보기`/`월간 보기` 전환 달력(월간은 일~토 머리 + 1일 앞 빈칸 정렬). 완료한 날은 `✅`, 오늘 이전 미완료가 있으면 **빨간 점**. 선택 날짜의 할 일을 체크(완료 시 취소선·`on`), 영어 집중듣기·MTH 일정 줄에는 **`▶ 듣기`**, 자동 생성 일정에는 **`일정 조정`** 요청 버튼(누르면 `조정 요청함 ✓`). 오늘(`sel == T`)이면 **최근 14일 `밀린 것`** 섹션에 지난 미완료 할 일을 날짜와 함께 따로 모아 보여 줍니다. 하단에 `※ 2028년 출제 계획 확정 시 2015·2022 개정 단원·교재 재확인` 작은 메모 |
| **과목** | 상단 `영어 / 수학 / 국어 / 과학 / 사회` 선택. **영어**는 하위 탭 `원서 / 단어 / 문법 / 독해 / 미국교과서` — `원서`는 `Nate the Great`(8권)·`Magic Tree House`(1~3권 기본 + 4~40권 날짜 지정) 시리즈별 **`[완독]`** 체크, 권별 **MP3 올리기·파일 바꾸기·삭제·▶ 듣기**, 날짜를 고르고 `저장`을 누르면 달력(`mv`·`plan`)에 반영. `단어/문법/독해/미국교과서`는 교재·분량을 적고 `넣기` → 완료 체크. **수학·국어·과학·사회**는 `1~6단계` select 드롭다운, `★ 핵심 단원 (수학은 금요일에 심화 문제가 더해져요)`, 단원 완료 체크 + 자가평가(`잘함/보통/어려움`) + 단원평가 점수(0~100, 수학 1~5단계는 그 단원의 **토요일 날짜**에 저장) |
| **오답** | 과목(`수학/국어/과학/사회/영어` + 선택과목), 이유(`개념/계산 실수/문제를 잘못 읽음`), 교재 쪽수·문제 번호를 적고 `오답 넣기` → 목록에 최신순 표시(**`지우기`** 가능). 넣은 지 **3일·7일 뒤** `오늘 할 일`에 `오답 복습: <과목> <내용>` 자동 노출 |
| **부모** | 상단 **일정 조정 요청 카드**(`새 날짜` 선택 → `옮기기` / `그대로 하기`), 월간 달력 + 선택 날짜의 할 일마다 `다른 날로 옮기기`·`옮기기`·`원래 날짜로` 되돌리기, **토요일 `단원평가 점수`**(80점 미만이면 월요일에 오답 풀이가 생겨요), `선택과목` 드롭다운(`도덕/체육/음악/미술/실과`). `부모` 탭 버튼에는 요청이 있으면 **빨간 점 + 개수** |
| 상단 바 | 가족 아이디(👤) · `저장 중…/저장됨/저장 실패` 칩 · `로그아웃` (로그인 전엔 로그인 화면만) |

### 오늘 할 일 자동 규칙 (시안 로직 그대로)

- **영어**: 2026-12-24부터 Nate the Great 8권 → Magic Tree House 1~3권까지 하루 한 권 `집중듣기`·`워크북` 두 항목(11일). 4~40권은 과목→영어→원서에서 날짜를 저장한 날에 `Magic Tree House N권 집중듣기/워크북`.
- **쎈 연산**: 2026-12-28~2027-07-19, 일요일 제외 하루 2일차(4쪽) — `쎈 연산 4-2 1~2일차 (4쪽)` 형식(5권 각 35일).
- **수학·국어·과학·사회**: 2027-01-04~2028-04-08, 일요일 휴식. 1~5단계는 **단원 하나 = 월~토 한 주**(6주에 단원 전부), 6단계 기출은 **월별 8개 항목**(2027년 8월 … 2028년 3~4월). 월·수·금은 과학, 화·목·토는 사회. 월요일 시작 전 토요일 단원평가가 **80점 미만**이면 월요일 `단원평가 오답 다시 풀기`가 생기고, 그 주 금요일에는 `수학 심화`가 빠집니다. 핵심 단원(★)은 금요일에 `수학 심화 · <단원>`이 더해집니다(1~4단계, 직전 토 점수 ≥80).
- **선택과목**: 부모 탭에서 고르면 학습일마다 `<선택과목> (선택과목)` 항목이 붙습니다.
- **오답 복습**: 오답을 넣은 날 +3일, +7일에 자동으로 붙습니다.

## 서버 동기화 (기존 아키텍처 유지)

- 로그인·세션·권한 구조는 기존 그대로입니다(가족 아이디/비밀번호 → bcrypt 해시, 세션 토큰 SHA-256 해시 60일, 클라이언트는 `/api/auth`·`/api/data`·`/api/audio`만 호출, `service_role` 키는 서버에만).
- 시안의 상태 객체 `S`(`done`, `mv`, `wrong`, `score`, `self`, `req`, `el`, `eng`, `plan`)는 **`hy_planner_state`**(가족당 1행, `state jsonb`)에 저장하고, 새로고침·다른 기기·창 포커스 시 서버에서 다시 불러옵니다. 변경은 즉시(연속 변경은 합쳐서) `action: "state_save"` → RPC `hy_state_save`로 저장합니다.
- 기존 사용자 계정 2개(`maeumjaram`, `aaa`)와 기존 `hy_*` 데이터는 그대로 보존합니다. `hy_planner_state` 행이 없는 계정이 처음 로그인하면 기존 `hy_unit_progress`·`hy_english_progress`·`hy_wrong_notes`(안 푼 것)·`hy_ssen_progress`를 읽어 자연스럽게 S로 이관하고 한 번만 저장합니다(원본 테이블은 손대지 않음; 푼 오답·책 단위 쎈 완료·심화 토글은 새 시안에 대응 항목이 없어 원본에만 남깁니다).
- **MP3**는 IndexedDB가 아니라 기존 비공개 버킷 `hy-english-audio`를 그대로 씁니다 — `/api/audio`의 `upload_url`(서명 업로드) → `commit` → 서명 URL 재생(10분, 만료 임박 시 자동 갱신, 재생 오류 시 자동 한 번 갱신 후 안내). 책 키는 안전한 day id로 매핑합니다: Nate 1~8권 `d01`~`d08`, MTH 1~3권 `d09`~`d11`, MTH 4~40권 `m04`~`m40`.

### Supabase (프로젝트 `nwvnwhucpfjuplectnij`)

| 이름 | 역할 |
| --- | --- |
| `hy_families` / `hy_sessions` | 가족 계정 · 세션(기존) |
| **`hy_planner_state`** | **가족 단위 플래너 상태 S (jsonb, 1행)** — v3 신규 |
| `hy_unit_progress` / `hy_ssen_progress` / `hy_wrong_notes` / `hy_english_progress` / `hy_english_audio` | 기존 진행·오답·영어 체크·MP3 메타(원본 보존, 첫 로그인 이관 원본) |
| 버킷 `hy-english-audio` | 비공개 MP3 저장소(50MB) |
| RPC | `hy_auth_*`, `hy_load`(state 포함), **`hy_state_save`**, 기존 `hy_unit_save`·`hy_ssen_save`·`hy_wrong_*`·`hy_eng_save`·`hy_audio_*` |

- v3 마이그레이션: `supabase/hy-migration-v3-study-planner.sql`(여러 번 실행해도 안전) — `hy_planner_state` 생성·RLS·`service_role` 권한, `hy_state_save(text, jsonb)`(객체·크기 500KB 제한), `hy_load`에 `state` 필드 추가(시그니처 동일). `supabase/hy-schema.sql`도 갱신했습니다.
- `studies`·`profiles` 등 다른 앱 객체는 건드리지 않습니다.

## 폴더 구성

```
index.html                 앱 껍데기(로그인 화면·상단 바·플레이어 바·탭바·토스트·파일 입력)
manifest.json              PWA 앱 정보(연하늘 테마)
assets/app.js              앱 본체 (시안 엔진·렌더·저장·MP3 플레이어·로그인)
assets/curriculum.js       교육과정 데이터(수학·국어·과학·사회 6단계 단원, 쎈 연산, 영어 15일)
assets/styles.css          『오늘의 공부』 디자인(색·다크모드·달력·탭바·플레이어·로그인)
assets/fonts/fonts.css     Jua · Gowun Dodum self-hosted @font-face (gf/ woff2 182개)
api/_lib.js                서버리스 공용(Supabase RPC·Storage 서명)
api/auth.js                가입·로그인·로그아웃·세션 확인
api/data.js                load / state_save (+ 기존 세부 저장 액션)
api/audio.js               MP3 서명 URL·서명 업로드·교체·삭제
supabase/hy-schema.sql     전체 스키마(v3 포함)
supabase/hy-migration-v3-study-planner.sql  v3 마이그레이션
screenshots/               대표 스크린샷(v3-*.png)
```

## 홈 화면에 추가하기

- **iPhone·iPad (Safari)**: https://hayul-exam.vercel.app 을 연 뒤 공유(⬆️) → `홈 화면에 추가`.
- **Android (Chrome)**: 오른쪽 위 메뉴(⋮) → `홈 화면에 추가` / `앱 설치`.

## 운영 메모

- 새 배포 뒤에는 홈 화면 앱을 닫았다가 다시 열면 반영됩니다.
- Supabase 무료 프로젝트는 오래 쓰지 않으면 일시 정지될 수 있습니다. 그때는 대시보드에서 프로젝트를 다시 켜면 데이터는 그대로 살아납니다.
- 테스트 계정·기록·MP3는 검증이 끝난 뒤 모두 삭제했습니다.

## 검증 결과 (v3 · 2026-12-24)

- **로컬 Playwright `work/hayul_v3_verify.py local` 306/306 통과** (실제 Supabase, 로컬 서버가 `/api/*`를 같은 계약으로 구현).
  - 비로그인 차단(`/api/data`·`/api/audio` `unauthorized`, 로그인 전 기록 비노출), 가입→로그인 유지→로그아웃→재로그인, `hy_planner_state` 생성.
  - 오늘 탭: 주간/월간 전환(월간 일~토 정렬·빈칸), 빨간 점·✅, 체크 20×20px·서버 저장, `오늘 끝! 🌱`, `▶ 듣기`, `일정 조정`, 최근 14일 `밀린 것`(2027-01-11 가짜 날짜).
  - 부모 탭: 요청 카드(옮기기/그대로 하기), 월간 달력 날짜 선택·옮기기·원래 날짜로, 부모 탭 빨간 점+개수, 토요일 단원평가 점수 저장, 선택과목 반영·해제.
  - 토요일 70점 → 월요일 `단원평가 오답 다시 풀기` 자동 생성, 90점으로 올리면 사라짐, 75점 → 다음 월요일 다시 생성, 핵심 단원 금요일 `수학 심화`(직전 토 ≥80).
  - 과목 탭: 수학/국어/과학/사회 6단계 select·단원 체크·자가평가·점수(수학 1~5단계 토요일 날짜 키, 6단계 단원 키), 1단계 1단원=토요일 단원평가, 영어 원서 Nate 8권·MTH 40권(4~40 날짜 지정 37개), 날짜 저장→달력 반영(12/26·2027-01-10), `[완독]`, 단어·문법·독해·미국교과서 추가·체크.
  - MP3: `.mp3` 아닌 파일 거부 → 업로드(서버 기록·버튼 ▶듣기/파일 바꾸기/삭제) → 하단 플레이어 재생(2.2초 실시간 진행) → 일시정지 → 할 일 줄 ▶ 듣기 → 교체(test-b.mp3, 중복 없음) → 삭제(서버·버튼 복귀) → 없는 권 안내 문구.
  - 오답: 빈 값 거부, 과목·이유·쪽수 저장, 3일 뒤(12/27)·7일 뒤(12/31) 오늘 할 일 자동 복습, 2일 뒤(12/26)엔 없음, 지우기.
  - 기기 간 동기화: 다른 기기 로그인 즉시 반영, 창 포커스 시 서버 재조회, 새로고침 유지, 로그아웃→재로그인.
  - 기존 기록 이관: 기존 API로 만든 `hy_unit_progress`(완료·심화·자가평가·점수)·`hy_english_progress`·`hy_wrong_notes`(안 푼 것만)·`hy_ssen_progress`를 첫 로그인에 S로 옮기고, 한 번 옮긴 뒤에는 원본에서 다시 시드하지 않음. 원본 행(2+2+2+1) 변경 없음.
  - 반응형 390/768/1024px: 가로 넘침 0, `main` 하단 여백 210px, 맨 끝까지 스크롤 후 마지막 내용이 탭바 위로 **140px 이상**(짧은 화면은 더 큼), 390px 플레이어가 떠 있을 때 플레이어 바 위로 여유 확보, 플레이어 바 `bottom` = 탭바 `top`(1024: 830.0=830.0).
  - 다크 모드: 배경 `rgb(20,32,51)`=`#142033`, 카드 `rgb(30,45,69)`=`#1e2d45`, 잉크 `rgb(238,244,251)`=`#eef4fb`, Jua 제목 유지. 콘솔·페이지 오류 0.
  - 테스트 계정 20개·MP3 1개 정리 후 남은 가족 계정 `['aaa','maeumjaram']`, 기존 `hy_unit_progress` 2행(수학 1단계 u1·u2, done=false) 그대로, `hy_planner_state`·`hy_ssen_progress`·`hy_wrong_notes`·`hy_english_progress`·`hy_english_audio` 0행, 버킷 객체 0개, 기존 세션 3개 유지.
- **커밋·배포**: `7c8347f` → `origin/main` push, Vercel 자동 배포 확인(https://hayul-exam.vercel.app, 2026-12-24).
- **배포본 검증**:
  - 배포 URL에서 내려받은 정적 파일 **196개** 모두 저장소와 SHA-256 일치 — `index.html f4a6d464…43511`, `manifest.json 52895969…7815a`, `assets/app.js fb8858c3…a0e0`, `assets/curriculum.js 149b0f56…62ee`, `assets/styles.css 3a73144d…7e82`, `assets/fonts/fonts.css 24934bb5…3f7d`, `assets/fonts/gf/*.woff2` 182개 포함(불일치 0, 누락 0).
  - 배포 URL의 실제 Vercel 서버리스 함수(`/api/auth`·`/api/data`·`/api/audio`)와 실제 Supabase로 같은 E2E **`work/hayul_v3_verify.py mirror` 306/306 통과**. 종료 시 테스트 계정 5개 정리, 남은 가족 계정 `['aaa','maeumjaram']`, `hy_*` 기록 0행·버킷 0개·기존 세션 3개 유지.
  - 배포본 미러 스크린샷: `screenshots/deploy-v3-today.png`, `deploy-v3-parent.png`, `deploy-v3-subjects-eng.png`, `deploy-v3-subjects-math.png`, `deploy-v3-english-player.png`, `deploy-v3-wrong.png`, `deploy-v3-dark.png`, `deploy-v3-today-mobile.png` (원본 `work/hayul-v3-mirror-shots/`).
- **대표 스크린샷** (`screenshots/`): `v3-today.png`(1024 오늘), `v3-today-mobile.png`(390), `v3-parent.png`(요청 카드+월간 달력), `v3-subjects-math.png`(수학 1단계 체크·자가평가 85점), `v3-subjects-eng.png`(영어 원서 Nate 8권·MP3), `v3-english-player.png`(하단 플레이어 바), `v3-wrong.png`(오답), `v3-dark.png`(다크모드), `v3-today-fakedate.png`(2027-01-11 밀린 것).
