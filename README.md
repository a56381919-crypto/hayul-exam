# 투플 (Today Plan) — 가족 학습 플래너

2026-12-24 앱 이름을 **『투플』(Today Plan)** 로 바꾸고, 가족 계정 안에 **아이 프로필(`하율` / `하민`) 전환 · `부모` 탭 4자리 PIN 잠금(+ 아이 프로필별 선택 PIN) · 가족 계정 비밀번호 변경**을 더했습니다(v6). 로그인 화면·상단 헤더에서 특정 아이 이름·검정고시 문구를 걷어내 다른 가족도 쓸 수 있는 범용 플래너로 정리했습니다.

- 로고 표기: 윗줄 `Today Plan`(작은 영문) · 아랫줄 `투 플`(큰 Jua 타이틀, 가운데 정렬)
- 기존 `maeumjaram` 계정의 하율 검정고시 학습계획 데이터(`hy_planner_state` 평면 state, `hy_unit_progress` 등)는 **하율 프로필로 100% 그대로** 이어집니다.

처음(2026-12-24)에는 시안 『오늘의 공부』를 그대로 옮겨 개편했습니다 — **연하늘 배경 `#e9f1f7` · 흰 카드 · 딥네이비 잉크 `#1d3150` · 리프 그린 `#2f7d5b` · 썬 옐로우 `#ffe27a` · 레이트 코랄 `#b4472f`**, 제목 `Jua` + 본문 `Gowun Dodum`(둘 다 자체 호스팅), 다크 모드(`prefers-color-scheme: dark`) 지원.

2026-12-24 저녁(v4)에는 **오른쪽 가장자리 펼침 탭(핸들)**을 달아, 누르면 오른쪽에서 열리는 **`일정` 드로어**에서 학원·운동 같은 외부 스케줄을 추가·수정·삭제하고 오늘/요일별로 볼 수 있게 했습니다. 기존 `오늘 할 일`·달력·할 일 로직(`base`·`tasks`·`full`)과는 완전히 분리되어 있습니다.

2026-12-24 저녁(v8)에는 ① 달력(주간·월간)에서 일정이 있는 날에 **파란 점**, ② 드로어 제목과 문구를 **`일정`**으로 통일, ③ 주간 시간표에 **날짜(MM/DD(요일))**·이전/다음 주 이동·**특정 날짜 일정** 함께 시간순 표시, ④ 오늘 카드 아래에 작고 조밀한 **`내일` 일정** 섹션, ⑤ **하율 프로필 오늘 탭에서도 직접 할 일 추가**(체크·일정 조정·삭제), ⑥ **부엉이 아이콘(`TuPl` → 학사모 부엉이)**·제목 `투플` 통일을 적용했습니다.

- 배포 주소: **https://hayul-exam.vercel.app**
- GitHub 저장소: https://github.com/a56381919-crypto/hayul-exam (`main` 브랜치에 push하면 Vercel 자동 배포)
- 데이터: Supabase `nwvnwhucpfjuplectnij` 프로젝트의 **`hy_` 접두사 테이블/RPC + 비공개 버킷 `hy-english-audio`** 만 씁니다(『함께챌린지』·『마음자람홈스쿨』 객체와 분리).
- 피클 로그인 없이 독립 URL로 열리며, 앱 안은 **가족 아이디/비밀번호 로그인**으로 보호됩니다. 로그인 전에는 어떤 학습 기록도 보이지 않습니다.

## 화면과 기능 (시안 『오늘의 공부』)

하단 고정 탭 4개: **`오늘` / `과목` / `오답` / `부모`**. 탭바 바로 위에는 하단 고정 오디오 플레이어 바(`#pl`, `#au` 컨트롤)가 있고, 본문(`main`) 하단 여백은 `210px + safe-area`로 넉넉하게 둡니다. 체크 원은 시안대로 **20×20px**.

| 탭 | 내용 |
| --- | --- |
| **오늘** | `주간 보기`/`월간 보기` 전환 달력(월간은 일~토 머리 + 1일 앞 빈칸 정렬). 완료한 날은 `✅`, 오늘 이전 미완료가 있으면 **빨간 점**, 그 날 `S.sched` 일정(매주 반복+특정 날짜)이 있으면 **파란 점**(빨간 점과 나란히, v8). 선택 날짜의 할 일을 체크(완료 시 취소선·`on`), 영어 집중듣기·MTH 일정 줄에는 **`▶ 듣기`**, 자동 생성 일정에는 **`일정 조정`** 요청 버튼(누르면 `조정 요청함 ✓`). **하율·하민 모두** 과목 목표 아래 `＋ 직접 할 일 추가` 입력칸에서 그 날의 특별한 학습을 바로 추가·체크(`✕` 삭제)할 수 있습니다(v8 — 하민은 예전처럼 교육과정 없이 직접 추가 항목만). 오늘(`sel == T`)이면 **최근 14일 `밀린 것`** 섹션에 지난 미완료 할 일을 날짜와 함께 따로 모아 보여 줍니다. 하단에 `※ 2028년 출제 계획 확정 시 2015·2022 개정 단원·교재 재확인` 작은 메모 |
| **과목** | 상단 `영어 / 수학 / 국어 / 과학 / 사회` 선택. **영어**는 하위 탭 `원서 / 단어 / 문법 / 독해 / 미국교과서` — `원서`는 `Nate the Great`(8권)·`Magic Tree House`(1~3권 기본 + 4~40권 날짜 지정) 시리즈별 **`[완독]`** 체크, 권별 **MP3 올리기·파일 바꾸기·삭제·▶ 듣기**, 날짜를 고르고 `저장`을 누르면 달력(`mv`·`plan`)에 반영. `단어/문법/독해/미국교과서`는 교재·분량을 적고 `넣기` → 완료 체크. **수학·국어·과학·사회**는 `1~6단계` select 드롭다운, `★ 핵심 단원 (수학은 금요일에 심화 문제가 더해져요)`, 단원 완료 체크 + 자가평가(`잘함/보통/어려움`) + 단원평가 점수(0~100, 수학 1~5단계는 그 단원의 **토요일 날짜**에 저장) |
| **오답** | 과목(`수학/국어/과학/사회/영어` + 선택과목), 이유(`개념/계산 실수/문제를 잘못 읽음`), 교재 쪽수·문제 번호를 적고 `오답 넣기` → 목록에 최신순 표시(**`지우기`** 가능). 넣은 지 **3일·7일 뒤** `오늘 할 일`에 `오답 복습: <과목> <내용>` 자동 노출 |
| 상단 바 | 로고(`Today Plan` / `투 플`) · `저장 중…/저장됨/저장 실패` 칩 · 가족 아이디(👤) · **그 옆 작은 프로필 칩** · `로그아웃` (로그인 전엔 로그인 화면만). 프로필 칩은 평소 현재 프로필 이름만 작게(`하율 ▾`, PIN이 설정된 프로필이면 `🔒 하율 ▾`) 보이고, 누르면 드롭다운(하율/하민, PIN 설정 시 🔒·현재 프로필 ✓)이 열립니다(바깥 클릭·ESC·선택 시 닫힘) — v7 |
| **부모** | 부모 4자리 PIN 잠금(처음엔 설정, 이후 탭에 들어갈 때마다 입력 · 다른 탭으로 나가거나 새로고침·로그아웃하면 자동 잠금 · 5번 틀리면 5분 잠금). 잠금을 풀면 기존 부모 기능(일정 조정 요청·월간 달력·옮기기·토요일 단원평가 점수·선택과목)과 함께 **`PIN 관리`(부모 PIN 변경 · 하율/하민 프로필 PIN 설정/변경/해제)**, **`가족 계정 비밀번호 변경`**이 보입니다 |
| **오른쪽 펼침 탭(🧷 일정)** | 로그인 후 화면 오른쪽 가장자리 세로 중앙쯤에 붙는 리프 그린 손잡이(`◀` + 세로 `일정`, 로그인 화면에서는 숨김). 누르면 `일정` 드로어가 오른쪽에서 슬라이드로 열리고, 핸들은 드로어 왼쪽 바깥의 `▶ 닫기` 탭으로 이동합니다. 닫힘: `✕` · `Escape` · 핸들 재클릭 · 어두운 백드롭 클릭. 좁은 화면에서는 본문 오른쪽 여백을 54px 둬서 핸들이 본문·버튼을 가리지 않고, 하단 탭바·오디오 바와도 겹치지 않습니다(세로 45% 위치). |

### 일정 드로어 (v4 · v8 · `S.sched`)

- **맨 위 `오늘의 스케줄`**: 오늘 요일에 해당하는 매주 반복 일정 + 오늘 날짜의 특정 날짜 일정을 시간순으로 표시. 지금 진행 중이면 `지금` 배지와 썬 옐로우 강조, 이어질 첫 일정은 `다음` 배지, 맨 위 요약줄에도 `지금/다음`을 한눈에 표시합니다(종료 시간이 없으면 시작 후 60분까지 `지금`으로 봅니다).
- **그 아래 `내일` 섹션(v8)**: `내일 · 12/25(금)`처럼 작은 제목·조밀한 간격으로 내일의 매주 반복+특정 날짜 일정을 시간순(`시간–종료 제목`, 특정 날짜엔 작은 `특정` 배지)으로 보여 줍니다. 없으면 `예정된 일정이 없어요.` 한 줄.
- **주간 시간표(v8)**: `◀ 12/21 – 12/27 ▶` 주 이동(다른 주로 이동하면 `이번 주로` 버튼) 아래 `전체 / 월 / 화 / 수 / 목 / 금 / 토 / 일` 칩(그 주에 일정이 있는 만큼의 개수). 목록은 요일이 아니라 **날짜(`12/24(목)`) 묶음**으로 나오고, 그 날의 매주 반복 일정과 특정 날짜 일정을 **시간순**으로 함께 표시합니다(특정 날짜 일정엔 `특정` 배지). 오늘·내일 묶음엔 `오늘`·`내일` 표시. 특정 날짜 일정을 저장하면 그 날짜가 있는 주로 자동으로 보여 줍니다.
- **일정 추가/수정 폼**: 이름(필수), 반복 유형(`매주 반복` 요일 복수 선택 / `특정 날짜` date), 시작 시간(필수)·종료 시간(선택), 메모·장소(선택). 예시 문구 `예: 피아노, 병원, 독서모임`. 빈 이름·요일 미선택·날짜 없음·종료<시작이면 저장하지 않고 안내합니다. 삭제는 확인 모달을 거칩니다. 시간 칸은 휴대폰 폭(480px 미만)에서 **시작·종료를 세로로 한 줄씩** 쌓고, 480px 이상(태블릿·PC, 드로어 폭 420px)에서만 2열로 나란히 둡니다. iOS Safari가 `input[type=time]`/`date`에 `box-sizing: content-box`를 강제해 칸을 넘치게 하던 문제를 막으려고 `-webkit-appearance: none` + flex stretch(`width: auto; align-self: stretch`)를 씁니다(2026-12-24 v5).
- **달력 파란 점(v8)**: `오늘` 탭 주간·월간 달력에서 그 날 `S.sched` 일정이 하나라도 있으면 날짜 아래 **파란 점**(라이트 `#2b7fff` / 다크 `#60a5fa`)을 표시합니다. 기존 빨간 점(미완료 할 일)과 `gap:3px`로 나란히 놓여 겹치지 않고, 일정을 지우거나 프로필(하율↔하민)을 바꾸면 바로 갱신됩니다.
- **저장 구조**: `S.sched` 배열(없으면 `[]`) — 항목은 `{ id, name, kind: 'weekly'|'date', days: [0=일…6=토], date, start: 'HH:MM', end: 'HH:MM', memo }`. 기존 `hy_planner_state`의 `state jsonb` 안에 함께 저장되므로 **DB 스키마·마이그레이션 변경 없이** 기존 `state_save`/`hy_load`로 가족 기기 간 동기화되고, 서버에서 읽을 때 `normalizeS`가 형식을 정리합니다.
- 기존 `done·mv·wrong·score·self·req·el·eng·plan`과 `base`·`tasks`·`full` 로직은 유지했고, 일정은 여전히 `오늘 할 일` 자동 목록엔 섞이지 않습니다(달력 파란 점·드로어에서만 표시). v8부터 직접 추가한 할 일 `S.todo`(`{ i, d, t }`)는 **하율·하민 두 프로필 모두**에서 쓰며 `profiles.hayul.todo` / `profiles.hamin.todo`로 따로 저장됩니다(기존 v1 평면 state 이관 시 하율 `todo`는 빈 배열로 시작).

### 오늘 할 일 자동 규칙 (시안 로직 그대로)

- **영어**: 2026-12-24부터 Nate the Great 8권 → Magic Tree House 1~3권까지 하루 한 권 `집중듣기`·`워크북` 두 항목(11일). 4~40권은 과목→영어→원서에서 날짜를 저장한 날에 `Magic Tree House N권 집중듣기/워크북`.
- **쎈 연산**: 2026-12-28~2027-07-19, 일요일 제외 하루 2일차(4쪽) — `쎈 연산 4-2 1~2일차 (4쪽)` 형식(5권 각 35일).
- **수학·국어·과학·사회**: 2027-01-04~2028-04-08, 일요일 휴식. 1~5단계는 **단원 하나 = 월~토 한 주**(6주에 단원 전부), 6단계 기출은 **월별 8개 항목**(2027년 8월 … 2028년 3~4월). 월·수·금은 과학, 화·목·토는 사회. 월요일 시작 전 토요일 단원평가가 **80점 미만**이면 월요일 `단원평가 오답 다시 풀기`가 생기고, 그 주 금요일에는 `수학 심화`가 빠집니다. 핵심 단원(★)은 금요일에 `수학 심화 · <단원>`이 더해집니다(1~4단계, 직전 토 점수 ≥80).
- **선택과목**: 부모 탭에서 고르면 학습일마다 `<선택과목> (선택과목)` 항목이 붙습니다.
- **오답 복습**: 오답을 넣은 날 +3일, +7일에 자동으로 붙습니다.

## 서버 동기화 (기존 아키텍처 유지)

- 로그인·세션·권한 구조는 기존 그대로입니다(가족 아이디/비밀번호 → bcrypt 해시, 세션 토큰 SHA-256 해시 60일, 클라이언트는 `/api/auth`·`/api/data`·`/api/audio`만 호출, `service_role` 키는 서버에만).
- 시안의 상태 객체 `S`(`done`, `mv`, `wrong`, `score`, `self`, `req`, `el`, `eng`, `plan`, `sched`)는 **`hy_planner_state`**(가족당 1행, `state jsonb`)에 저장하고, 새로고침·다른 기기·창 포커스 시 서버에서 다시 불러옵니다. 변경은 즉시(연속 변경은 합쳐서) `action: "state_save"` → RPC `hy_state_save`로 저장합니다.
- 기존 사용자 계정 2개(`maeumjaram`, `aaa`)와 기존 `hy_*` 데이터는 그대로 보존합니다. `hy_planner_state` 행이 없는 계정이 처음 로그인하면 기존 `hy_unit_progress`·`hy_english_progress`·`hy_wrong_notes`(안 푼 것)·`hy_ssen_progress`를 읽어 자연스럽게 S로 이관하고 한 번만 저장합니다(원본 테이블은 손대지 않음; 푼 오답·책 단위 쎈 완료·심화 토글은 새 시안에 대응 항목이 없어 원본에만 남깁니다).
- **MP3**는 IndexedDB가 아니라 기존 비공개 버킷 `hy-english-audio`를 그대로 씁니다 — `/api/audio`의 `upload_url`(서명 업로드) → `commit` → 서명 URL 재생(10분, 만료 임박 시 자동 갱신, 재생 오류 시 자동 한 번 갱신 후 안내). 책 키는 안전한 day id로 매핑합니다: Nate 1~8권 `d01`~`d08`, MTH 1~3권 `d09`~`d11`, MTH 4~40권 `m04`~`m40`.

### Supabase (프로젝트 `nwvnwhucpfjuplectnij`)

| 이름 | 역할 |
| --- | --- |
| `hy_families` / `hy_sessions` | 가족 계정 · 세션(기존) |
| **`hy_planner_state`** | **가족 단위 플래너 상태 S (jsonb, 1행)** — v3 신규, v6부터 `profiles: { hayul, hamin }` + 최상위 키는 하율 미러 |
| **`hy_family_pins`** | **가족 PIN 해시 (v6)** — 부모·하율·하민 PIN 각각 pgcrypto bcrypt 해시(`crypt(pin, gen_salt('bf', 10))`)만 저장, 대상별 실패 횟수·5분 잠금 시각. 평문 PIN 미저장 |
| `hy_unit_progress` / `hy_ssen_progress` / `hy_wrong_notes` / `hy_english_progress` / `hy_english_audio` | 기존 진행·오답·영어 체크·MP3 메타(원본 보존, 첫 로그인 이관 원본) |
| 버킷 `hy-english-audio` | 비공개 MP3 저장소(50MB) |
| RPC | `hy_auth_*`, `hy_load`(state·pins 포함), `hy_state_save`, **`hy_pin_status`·`hy_pin_try`·`hy_parent_pin_setup`·`hy_parent_pin_verify`·`hy_parent_pin_change`·`hy_child_pin_verify`·`hy_child_pin_set`·`hy_child_pin_remove`·`hy_change_password`**(v6), 기존 `hy_unit_save`·`hy_ssen_save`·`hy_wrong_*`·`hy_eng_save`·`hy_audio_*` |

- v3 마이그레이션: `supabase/hy-migration-v3-study-planner.sql`(여러 번 실행해도 안전) — `hy_planner_state` 생성·RLS·`service_role` 권한, `hy_state_save(text, jsonb)`(객체·크기 500KB 제한), `hy_load`에 `state` 필드 추가(시그니처 동일). `supabase/hy-schema.sql`도 갱신했습니다.
- v6 마이그레이션: `supabase/hy-migration-v6-profiles-pin-pw.sql`(여러 번 실행해도 안전) — `hy_family_pins` 생성·RLS(`service_role`만). PIN 함수는 모두 `security definer` + 세션 토큰 검증, `anon`·`authenticated` 권한 0. `hy_load`에 `pins`(불리언 3개 — 해시 미노출) 추가. 아이 PIN 설정·해제는 서버에서 부모 PIN을 한 번 더 확인합니다. 두 아이 프로필은 `hy_planner_state.state.profiles`에 따로 저장하므로 DB 스키마 변경은 없습니다. `supabase/hy-schema.sql`도 갱신했습니다.
- `studies`·`profiles` 등 다른 앱 객체는 건드리지 않습니다.

## 폴더 구성

```
index.html                 앱 껍데기(로그인 화면·상단 바·작은 프로필 칩+드롭다운·플레이어 바·탭바·토스트·파일 입력)
manifest.json              PWA 앱 정보(투플 · 연하늘 테마)
assets/app.js              앱 본체 (시안 엔진·프로필·PIN 잠금·렌더·저장·MP3 플레이어·로그인)
assets/curriculum.js       교육과정 데이터(수학·국어·과학·사회 6단계 단원, 쎈 연산, 영어 15일)
assets/styles.css          『투플』 디자인(색·다크모드·달력·프로필 칩/드롭다운·PIN 잠금·탭바·플레이어·로그인)
assets/fonts/fonts.css     Jua · Gowun Dodum self-hosted @font-face (gf/ woff2 182개)
api/_lib.js                서버리스 공용(Supabase RPC·Storage 서명)
api/auth.js                가입·로그인·로그아웃·세션 확인 · 비밀번호 변경(change_password)
api/data.js                load / state_save / PIN 액션 (+ 기존 세부 저장 액션)
api/audio.js               MP3 서명 URL·서명 업로드·교체·삭제
supabase/hy-schema.sql     전체 스키마(v6 포함)
supabase/hy-migration-v3-study-planner.sql  v3 마이그레이션
supabase/hy-migration-v6-profiles-pin-pw.sql  v6 마이그레이션
screenshots/               대표 스크린샷(v3-*.png, v4-*.png, v5-*.png, v6-*.png)
```

## v6 기능 (2026-12-24) — 투플 · 프로필 · PIN 잠금 · 비밀번호 변경

- **이름·로고**: `오늘의 공부` → **`투플`(Today Plan)**. 로그인 화면·상단 헤더 로고는 윗줄 `Today Plan`(작게) · 아랫줄 `투 플`(크게, Jua, 가운데 정렬). `<title>` `투 플 · Today Plan`, PWA `name` `투데이 플랜 (투플)` · `short_name` `투플`. 로그인 화면의 `하율 초졸 검정고시 학습계획 · 최종 목표 …` 문구와 헤더 부제 `하율 검정고시`를 제거했습니다.
- **아이 프로필 전환 (`하율` / `하민`)**: 상단 바 아래 프로필 바. 마지막으로 고른 프로필은 기기별 `localStorage(hy.profile.v1)`에 기억합니다.
  - **하율**: 기존 데이터(`done·mv·wrong·score·self·req·el·eng·plan·sched`)를 그대로 사용. 기존 평면 state(v1)는 읽을 때 자동으로 `profiles.hayul`로 취급하고, 저장부터는 `{ v: 2, profiles: { hayul, hamin }, 최상위 키 = hayul 미러 }` 형식으로 저장합니다(구버전 클라이언트도 하율 데이터는 그대로 읽음).
  - **하민**: 독립된 빈 상태로 시작. `오늘` 탭에 **할 일 직접 추가 입력칸**(고른 날짜에 추가 · 체크 · `일정 조정` · ✕ 지우기), `과목` 탭은 하율 교육과정과 섞이지 않는 **과목별 교재·분량 직접 넣기 체크리스트**, `오답`·`부모`(일정 옮기기)·오른쪽 `학원 일정` 드로어 모두 하민 데이터만 따로 저장(`S.todo`, `S.subj`).
- **부모 탭 PIN (필수)**: 처음 부모 탭을 누르면 4자리 PIN 설정(숫자 4자리 + 확인). 이후 부모 탭을 열 때마다 PIN 입력, 다른 탭으로 나가거나 새로고침·로그아웃하면 자동 잠금. 부모 탭 안 `PIN 관리`에서 **부모 PIN 변경**(현재 PIN → 새 PIN + 확인), **하율/하민 프로필 PIN 설정·변경·해제**.
- **아이 프로필 PIN (선택)**: PIN이 설정된 프로필로 전환할 때(또는 로그인 직후 그 프로필이 마지막이면) 4자리 PIN 게이트. 게이트 중에는 하단 탭·본문·일정 핸들을 숨겨 데이터를 보여 주지 않습니다. 부모 탭 PIN을 푼 상태에서의 전환은 PIN 없이 바로. 부모가 해제하면 곧바로 열립니다.
- **보안**: PIN은 평문 저장 없이 Supabase `hy_family_pins`에 pgcrypto bcrypt 해시(`crypt(pin, gen_salt('bf', 10))`)로만 저장. 검증은 `service_role` 전용 `security definer` RPC. 대상별 5회 연속 실패 시 5분 잠금. 아이 PIN 설정·해제 RPC는 부모 PIN을 서버에서 한 번 더 확인합니다. `hy_load`·`hy_pin_status`는 설정 여부(불리언)만 내보냅니다.
- **가족 계정 비밀번호 변경**: 부모 탭(PIN 해제 후)에서 현재 비밀번호 + 새 비밀번호(4자 이상) + 확인. 서버 `/api/auth` `change_password` → `hy_change_password`가 `crypt(old, password_hash)`로 확인 후 새 bcrypt 해시로 교체하고, 다른 기기 세션은 로그아웃(현재 기기 세션은 유지).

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

## 검증 결과 (v4 · 2026-12-24)

- **로컬 Playwright `work/hayul_v4_verify.py mock` 147/147 통과** (저장소 파일 + 같은 계약의 메모리 mock API, 대표 스크린샷 생성용)
  - 비로그인: 로그인 화면만, 핸들·드로어 숨김, `/api/data` 차단. 로그인 후: 핸들이 오른쪽 가장자리(오른쪽 끝 1024 밀착)·세로 45% 위치·본문 내용/하단 탭바/오디오 바와 겹침 0, `elementFromPoint`가 핸들.
  - 열기/닫기: 핸들 클릭 → 드로어 오른쪽 슬라이드·백드롭·스크롤 잠금·핸들이 드로어 왼쪽 `▶ 닫기` 탭으로 이동, `✕`·핸들 재클릭·`Escape`·백드롭 클릭 각각 닫힘, 다른 탭에서도 핸들 유지.
  - 매주 반복 일정(요일 복수 선택·시작/종료·메모) 저장 → `S.sched` 필드·`오늘의 스케줄`·주간 목록 반영, 빈 이름/요일 미선택/종료<시작 오류 안내, 새로고침 후 서버 동기화 유지.
  - 다른 브라우저 컨텍스트(390px)에서 로그인 즉시 반영·두 번째 일정 추가 → A 새로고침에 반영(2개), 오늘 일정 시간순(15:00→17:00).
  - 특정 날짜 일정(날짜 입력 전환·기본값 오늘·저장) → `kind=date`, `days=[]`, 날짜 표시, `전체/월~일` 요일 칩 개수·필터(빈 요일 안내 포함).
  - 수정 폼 기존 값·요일 선택 표시, 이름/시간/메모 수정 → 서버·`오늘의 스케줄`·목록 반영, 취소. 삭제 확인 모달(취소/확정)·드로어 유지·스크롤 잠금 유지·새로고침 후 유지.
  - 가짜 시각 15:30 KST: `지금 피아노 교실 15:30 – 16:30`·`다음 수영 17:00 – 18:00`, 첫 줄 `지금` 강조(썬 옐로우)·둘째 줄 `다음` 배지.
  - 반응형 390×844·768×1024·1024×900: 닫힘/열림/폼 열림 모두 가로 넘침 0, 드로어 내부 가로 넘침 0, 핸들·드로어 화면 안. 다크모드 390: 배경 `#142033`, 드로어 `#1e2d45`, 잉크 `#eef4fb`, Gowun Dodum 유지. 콘솔·페이지 오류 0.
  - 기존 `오늘 할 일` 목록·개수·기존 S 키(`done·mv·wrong·score·self·req·eng·plan`)가 일정 추가/수정/삭제 뒤에도 그대로(학원 일정과 분리).
- **로컬 Playwright `work/hayul_v4_verify.py local` 157/157 통과** (실제 Supabase, 로컬 서버가 `/api/*`를 같은 계약으로 구현). 테스트 계정 3개 정리 후 가족 계정 `['aaa','maeumjaram']`, `hy_families` 2·`hy_planner_state` 2·`hy_unit_progress` 2·`hy_sessions` 3 등 모든 `hy_*` 행의 개수와 SHA-256이 검증 전과 일치.
- **기존 v3 기능 회귀** `work/hayul_v3_verify.py local` **305/306** — 유일한 실패는 예전 기대값인 `hy_planner_state 정리 후 0행` 한 항목뿐(현재 기존 가족 2개가 실제로 쓰는 planner 행 2개가 있어 그대로 보존됨). v3 기능 체크 305개 모두 통과.
- **커밋·배포**: `5d1357a6a859264a8b8ab4361de4fcf23d6db104` (`5d1357a`) → `origin/main` push, Vercel 자동 배포 확인(https://hayul-exam.vercel.app, 2026-12-24).
- **배포본 검증**:
  - 배포 URL에서 내려받은 정적 파일 **196개** 모두 저장소와 SHA-256 일치(불일치 0, 누락 0) — `index.html 7c17e348…88de`, `assets/app.js 5c95ca35…2fd9`, `assets/styles.css 83009454…910c`, `manifest.json 52895969…815a`, `assets/curriculum.js`·`fonts.css`·`fonts/gf/*.woff2` 182개 포함.
  - 배포 URL의 실제 Vercel 서버리스 함수(`/api/auth`·`/api/data`)와 실제 Supabase로 같은 E2E **`work/hayul_v4_verify.py mirror` 157/157 통과**. 종료 시 테스트 계정 3개 정리, 가족 계정 `['aaa','maeumjaram']`·`hy_*` 모든 행 개수·SHA-256 원상복구 확인.
  - 배포본 미러 스크린샷: `screenshots/deploy-v4-handle.png`, `deploy-v4-drawer.png`, `deploy-v4-drawer-mobile.png`, `deploy-v4-drawer-dark.png` (원본 `work/hayul-v4-mirror-shots/`).
- **대표 스크린샷** (`screenshots/`): `v4-handle.png`(1024 오른쪽 펼침 핸들), `v4-drawer.png`(1024 드로어 — 지금/다음·오늘의 스케줄·주간 시간표), `v4-drawer-mobile.png`(390 모바일), `v4-drawer-dark.png`(390 다크모드).

## 검증 결과 (v5 · 2026-12-24) — 학원 일정 시작·종료 칸 겹침 수정

- **원인**: `input[type="time"]` 두 칸이 `display:flex` 2열(`flex:1; min-width:0`)로 들어가 있었는데, iOS Safari(WebKit `RenderThemeIOS::adjustInputElementButtonStyle()`)는 날짜·시간 네이티브 입력칸의 너비가 고정 길이가 아니면 CSS를 이긴 뒤 **`box-sizing: content-box`를 강제**합니다. 그래서 입력칸이 `width:100%` + 좌우 패딩 24px + 테두리 4px 만큼 넓어져 옆 칸을 덮고 드로어 밖으로 넘쳤습니다(모바일 드로어 폭 266~336px에서 2열 각 칸은 100~135px뿐). `-webkit-appearance` 기본값이 이 보정을 켜 둡니다.
- **수정** (`assets/styles.css` `.sd-times`·`.sd-field` 시간/날짜 입력칸만):
  - `.sd-times`를 CSS grid `minmax(0, 1fr)` 1열로 두어 **휴대폰 폭(<480px)에서는 시작·종료를 세로로 한 줄씩** 배치(간격 10px + 라벨). `@media (min-width: 480px)`에서만 `repeat(2, minmax(0, 1fr))`·gap 12px 2열.
  - `.sd-field input[type="time"], input[type="date"]`에 `-webkit-appearance: none; appearance: none`(iOS의 content-box 강제를 끔) + `width: auto; align-self: stretch; min-width: 0; max-width: 100%`(flex 칸에 border-box로 꽉 채움) + `::-webkit-date-and-time-value` 정렬·`::-webkit-calendar-picker-indicator` 고정.
  - app.js·DB·기존 데이터는 변경 없음(UI CSS만).
- **로컬 Playwright `work/hayul_v5_verify.py mock` 81/81 통과** (Chromium, `ko-KR`·Asia/Seoul, 인메모리 mock API, 실제 Supabase·배포 데이터 미접촉). 실패 0, 콘솔·페이지 오류 0.
  - 폭별 `getBoundingClientRect()` (시작·종료 칸 겹침 면적/간격):
    - 320×640: 드로어 54→320, 폼 70→306, 시작 84→292, 종료 84→292 (**세로**, 겹침 면적 0.0 · 아래 간격 **33.5px**)
    - 360×740: 드로어 54→360, 폼 70→346, 시작·종료 84→332 (**세로**, 겹침 0.0 · 간격 **33.5px**)
    - 390×844: 드로어 54→390, 폼 70→376, 시작·종료 84→362 (**세로**, 겹침 0.0 · 간격 **33.5px**)
    - 768×1024: 드로어 348→768, 폼 364→754, 시작 378→553 · 종료 565→740 (**2열**, 겹침 0.0 · 가로 간격 **12.0px**)
    - 1024×900: 드로어 604→1024, 폼 620→1010, 시작 634→809 · 종료 821→996 (**2열**, 겹침 0.0 · 가로 간격 **12.0px**)
  - 5개 폭 모두: 입력칸이 각 label·폼·드로어 안에 들어가고, 가로 넘침 0(`docSW == vw`, `.sd-body scrollWidth == clientWidth`), 시간칸 내용 잘림 0(`clientWidth == scrollWidth`), computed `appearance: none`·`box-sizing: border-box`.
  - `특정 날짜`로 전환했을 때 `#sd-date`(type=date)도 5개 폭 모두 폼 안·잘림 0.
  - **iOS content-box 강제 시뮬**: `#sd-start,#sd-end,#sd-date { box-sizing: content-box !important }`를 주입해도 5개 폭 모두 겹침 0·폼 안 유지(320: right 292 = inner 292, 768: 553/740 ≤ 740).
  - 추가·수정 폼 390px: 이름·요일(오늘 목) 클릭 → 시작 15:30·종료 17:00·메모 저장 → 목록 `15:30 ~ 17:00 피아노 학원 매주 목 · 빛가람동 상가 2층`, `오늘의 스케줄` 15:30 – 17:00, 서버 `S.sched`에 `start/end/name/days` 저장, 새로고침 후 유지. 수정 폼에 기존 값 표시·겹침 0, 종료 18:00 저장 반영, 종료 비운 채 저장(`19:00 독서 모임`) 정상.
  - 다크모드 390: 드로어 `#1e2d45`, 폼 `#142033`, 입력칸 `#1e2d45`, 글자 `#eef4fb`, 겹침 0·간격 33.5px, 가로 넘침 0.
- **커밋·배포**: `1a22ed6` (래스터 수정 `assets/styles.css`) → `origin/main` push, Vercel 자동 배포 확인(https://hayul-exam.vercel.app, 2026-12-24). 배포본 `assets/styles.css` SHA-256 `dfd4b8c1be83809e15bdb25a013d227e04de0f27908d5d40cd73b4c0095ac38c`.
- **배포본 검증**:
  - 배포 URL에서 내려받은 정적 파일 **196개** 모두 저장소와 SHA-256 일치(불일치 0, 누락 0) — `index.html 7c17e348…88de`, `assets/app.js 5c95ca35…2fd9`, `assets/styles.css dfd4b8c1…c38c`, `manifest.json 52895969…815a`, `assets/curriculum.js`·`fonts.css`·`fonts/gf/*.woff2` 182개 포함(`work/hayul_v5_mirror_download.py` → `work/hayul-v5-mirror-sha.json`).
  - 배포본 미러(위 196개 파일) + 인메모리 mock API로 `work/hayul_v5_verify.py mirror` **81/81 통과**(mock과 같은 항목 전부).
  - 배포본 미러 스크린샷: `screenshots/deploy-v5-sched-form-mobile.png`(390), `deploy-v5-sched-form-320.png`(320), `deploy-v5-sched-form-tablet.png`(768), `deploy-v5-sched-form-dark.png`(390 다크) — 원본 `work/hayul-v5-mirror-shots/`.
- **대표 스크린샷** (`screenshots/`): `v5-sched-form-mobile.png`(390 추가 폼), `v5-sched-form-320.png`(320 추가 폼), `v5-sched-form-tablet.png`(768 2열), `v5-sched-form-desktop.png`(1024), `v5-sched-form-dark.png`(390 다크), `v5-sched-edit-390.png`(수정 폼), `v5-sched-saved-390.png`(저장 후 오늘의 스케줄·목록).

## 검증 결과 (v6 · 2026-12-24) — 투플 · 프로필 · PIN 잠금 · 비밀번호 변경

- **로컬 Playwright `work/hayul_v6_verify.py mock` 196/196 통과** (저장소 파일 + 같은 계약의 메모리 mock API, 대표 스크린샷 생성)
- **로컬 Playwright `work/hayul_v6_verify.py local` 209/209 통과** (실제 Supabase + 로컬 서버가 `/api/*`를 같은 계약으로 구현)
- **배포본 미러 `work/hayul_v6_verify.py mirror` 209/209 통과** (배포 URL에서 내려받은 196개 정적 파일 + 배포 URL의 실제 Vercel 함수 + 실제 Supabase)
- 회귀: `work/hayul_v5_verify.py mock` **81/81**, `work/hayul_v4_verify.py mock` **147/147** 통과. 콘솔·페이지 오류 0.
- 검증 항목 요약:
  - **로그인·이름/로고**: 로그인 화면 `Today Plan`(13px, 작게) / `투 플`(44px, 크게, 가운데 정렬) · `<title> 투 플 · Today Plan` · 로그인 화면에서 `하율`·`초졸 검정고시`·`오늘의 공부` 문구 0 · `.login-goal` 제거 · 상단 헤더 `Today Plan / 투 플`, `하율 검정고시` 부제 제거. 비로그인 `/api/data`·`parent_pin_setup`·`change_password` 차단.
  - **기존 데이터 호환(v1 → 하율)**: 기존 앱이 저장해 둔 평면 state(`done·mv·wrong·score·self·req·el·eng·plan·sched`)를 그대로 넣고 로그인 → 하율 프로필에 완료 체크·오답 3일 뒤 복습·학원 일정·점수 85·자가평가 `잘함`·영어 `단어 10개`·MTH 4권 날짜·선택과목 `도덕` 모두 유지. 저장부터 `{ v: 2, profiles: { hayul, hamin }, 최상위 키 = hayul 미러 }`로 바뀌며 기존 키 값 100% 보존, 하민은 빈 상태로 시작.
  - **하율 ↔ 하민 분리**: 하민 오늘 할 일 직접 추가·체크·일정 조정·✕ 지우기, 하민 학원 일정(드로어에 프로필명 표시), 하민 오답, 하민 과목별 계획(`S.subj`) — 하율의 교육과정·일정·오답과 서로 보이지 않고 `profiles.hayul`/`profiles.hamin`에 따로 저장. 새로고침 후 마지막 프로필 유지(localStorage).
  - **부모 탭 PIN**: 최초 설정(PIN 불일치·숫자만 4자리 검증) → 다른 탭 갔다 오면 자동 잠금 → 틀린 PIN 거부(남은 횟수 안내, 4회) → 맞는 PIN 해제 → 새로고침 후 재잠금 → 부모 PIN 변경(틀린 현재 PIN 거부 → 새 PIN 성공) → 새 PIN으로 해제·예전 PIN 거부.
  - **아이 프로필 PIN**: 부모 탭에서 하민 2468 설정 → 부모 탭을 나간 뒤 하민 전환 시 PIN 게이트(하단 탭·본문·일정 핸들 숨김, 하민 데이터 비노출) → 오답 거부 → 정답 열림 → 새로고침 시 잠긴 마지막 프로필이라 바로 게이트 → 부모 PIN 해제 중에는 PIN 없이 바로 전환 → 하민 해제(모달 확인) 후 PIN 없이 바로 전환, 하율도 같은 흐름으로 설정·해제. 서버가 틀린 부모 PIN의 아이 PIN 설정·해제를 거부.
  - **가족 계정 비밀번호 변경**: 틀린 현재 비번 거부 · 확인 불일치 거부 · 4자 미만 거부 → 변경 성공(“가족 계정 비밀번호를 바꿨어요…”) → 현재 세션 유지 → 예전 비번 로그인 거부 · 새 비번 로그인 성공(UI·API 둘 다).
  - **보안(실서버)**: DB `hy_family_pins.parent_pin_hash`가 `$2a$`/`$2b$` bcrypt 해시, 평문 미저장. 5회 연속 실패 → `locked=true`, 잠금 중에는 맞는 PIN도 거부(5분). `hy_parent_pin_setup` 덮어쓰기 거부(`already_set`). `pin_status` 응답은 불리언 3개만. 모든 PIN·비밀번호 함수 `service_role`만 execute(`anon`·`authenticated` false).
  - **반응형·다크**: 320·390·768·1024px 로그인·오늘·하민 오늘·부모 PIN 설정·부모 설정(PIN 관리 박스 4개·입력칸) 가로 넘침 0. 프로필 버튼 2개 화면 안·겹침 0, 프로필 바가 본문 제목을 가리지 않음. 하민 할 일 입력칸·추가 버튼 한 줄에 화면 안. 320px 프로필 PIN 게이트 화면 안. 다크 390: 배경 `#142033`, 잉크 `#eef4fb`, 선택 프로필 버튼 `#6b5a17`, `Gowun Dodum` 유지, 넘침 0.
- **커밋·배포**: `3bb8e5b27c21980161a65292ed1508b97745c5bf` (`3bb8e5b`) → `origin/main` push, Vercel 자동 배포 확인(https://hayul-exam.vercel.app, 2026-12-24).
  - 배포 URL에서 내려받은 정적 파일 **196개 모두 저장소와 SHA-256 일치**(불일치 0, 누락 0) — `index.html 254754030bed69173cb01a4405b5bfabb9273ba7c3035c22ac4cf1648b1d8bef`, `assets/app.js 2a11a7cf07bcb2644a2308a46278921d2ff8533f40326cce10d6027f638df950`, `assets/styles.css 23f2d09b9ba9dbfa1af505c81f070a899433025744c28b32099e7ac124a5ef35`, `manifest.json c9d48a62969af92a16e9763fbdcb0774cb533dd565e7dc12007c9032c36c547e`, `curriculum.js`·`fonts.css`·`fonts/gf/*.woff2` 182개 포함(`work/hayul_v6_mirror_download.py` → `work/hayul-v6-mirror-sha.json`).
  - 배포본 미러 스크린샷(`work/hayul-v6-mirror-shots/` → `screenshots/deploy-v6-*.png`): `deploy-v6-login.png`, `deploy-v6-profile-switch.png`, `deploy-v6-hamin-today.png`, `deploy-v6-parent-pin-lock.png`, `deploy-v6-parent-settings.png`, `deploy-v6-dark.png`.
- **대표 스크린샷** (`screenshots/`): `v6-login.png`(390 로그인 — Today Plan / 투 플), `v6-profile-switch.png`(1024 프로필 바), `v6-hamin-today.png`(390 하민 오늘 할 일 추가), `v6-parent-pin-lock.png`(390 부모 PIN 잠금), `v6-parent-settings.png`(1024 PIN 관리·비밀번호 변경), `v6-dark.png`(390 다크모드).
- **DB·계정 정리**:
  - v6 마이그레이션 `supabase/hy-migration-v6-profiles-pin-pw.sql` 적용(2회 실행으로 재실행 안전 확인).
  - 사용자 요청으로 **`aaa` 계정 삭제**: `hy_families`에서 `aaa` 1행 삭제(연결된 `hy_sessions` 1·`hy_planner_state` 1 cascade 삭제, 나머지 `hy_*` 행 0·버킷 객체 0). 삭제 후 `hy_families`에는 **`maeumjaram`만** 남음.
  - `maeumjaram` 계정과 데이터는 보존: 테스트 전후 `hy_families` 1·`hy_sessions` 2·`hy_planner_state` 1·`hy_unit_progress` 2 행의 개수·SHA-256 일치. (`maeumjaram`의 `hy_planner_state`는 v1 평면 state 그대로이며 `done: {"2026-12-24|e1": true}` 등 현재 사용 기록이 유지됨. 다음 저장 때 하율 프로필로 자동 호환 이관.)
  - 테스트 계정 전부 삭제, `hy_family_pins` 0행, 버킷 객체 0개.

## v7 변경 (2026-12-24) — 큰 프로필 바 제거 · 헤더의 계정 옆 작은 프로필 칩

- **요청**: "하민 하율 이름이 너무 크고 그냥 자신의 이름만 보이면 좋겠거든 그래서 마음자람 계정 옆에 작게 보였으면 좋겠어"
- **상단 바 아래 큰 프로필 바(`#profile-bar` / `.profile-bar`, `하율 | 하민` 큰 알약 버튼 2개) 삭제** — `index.html`에서 제거, 관련 CSS 삭제. 본문이 헤더 바로 아래에서 시작합니다(390px 헤더 54px, 이전 큰 바 포함 ~104px → 본문이 약 50px 위로 올라감).
- **헤더의 가족 아이디(`👤 maeumjaram`) 바로 오른쪽에 작은 프로필 칩** — 평소에는 현재 프로필 이름만 `하율 ▾`처럼 작게 보이고(13~14px Jua, 높이 28~30px, 썬 옐로우 알약·리프 그린 테두리, PIN 설정 시 `🔒 하율 ▾`), 다른 아이 이름은 화면에 보이지 않습니다(메뉴가 닫혀 있으면 DOM에도 없음).
  - 칩을 누르면 작은 드롭다운(`#profile-menu`, `role=menu` · 항목 `role=menuitemradio`)이 칩 아래 오른쪽 정렬로 열려 `하율`/`하민` 중 전환합니다(현재 프로필 ✓, PIN 설정 프로필 🔒). 바깥 클릭 · `Escape`(칩으로 포커스 복귀) · 선택 시 닫힘.
  - 전환 로직은 v6 그대로: `requestProfile()` → PIN 게이트(게이트 중엔 하단 탭·본문·일정 핸들 숨김), 부모 탭 PIN 해제 중엔 바로 전환, `localStorage(hy.profile.v1)` 기억, `profiles.hayul`/`profiles.hamin` 데이터 분리, `학원 일정` 드로어의 `#sd-prof` 표시. 게이트·부모 탭·비밀번호 변경·로그인 로직 변경 없음.
- **좁은 화면**: `@media (max-width: 420px)`에서 헤더 여백·간격·칩/저장 칩/로그아웃 크기를 줄여 390px은 한 줄(54px)로 유지, 320px은 브랜드 윗줄 + 우측 컨트롤 아랫줄(오른쪽 정렬, 91.5px)로 자연스럽게 줄바꿈. 가로 넘침 0·요소 겹침 0.
- **다크모드**: 칩 `#6b5a17` 배경 / `#eef4fb` 글자 / `#6fcf9f` 테두리, 드롭다운 `#1e2d45` 배경, 선택 항목 `#6b5a17`·`#eef4fb`.

### 검증 결과 (v7 · 2026-12-24)

- **로컬 Playwright `work/hayul_v7_verify.py mock` 131/131 통과** (저장소 파일 + 인메모리 mock API, 실제 Supabase·`maeumjaram` 미접촉)
  - 큰 `.profile-bar`/`#profile-bar` DOM 0, 계정 옆 칩 `하율 ▾`(글자 13px·높이 28px)·계정과 간격 5px·로그아웃과 겹침 0, 평소 화면에 `하민` 텍스트 0, 드롭다운 닫힘 상태(빈 DOM·`aria-expanded=false`), 헤더 아래 0 여백(`topbar.b == main.t`).
  - 칩 클릭 → 드롭다운 열림(하율 ✓·하민, 항목 2개, 본문 위 z-index), 바깥 클릭 닫힘, `Escape` 닫힘+포커스 복귀, 같은 프로필 선택 시 닫힘만, `하민` 전환 → 칩 `하민 ▾`·`hy.profile.v1=hamin`·하민 안내 문구, 새로고침 후 하율/하민 각각 마지막 프로필 유지.
  - 데이터 분리·드로어: 하민 할 일 추가, 드로어 `#sd-prof=하민`에 `하민 피아노` 일정 저장 → 하율 화면·하율 드로어에 안 섞임(하율 `Nate the Great` 할 일 그대로).
  - PIN: 하민 PIN 2468 설정 → 드롭다운 항목 `🔒 하민` → 선택 시 게이트(탭·핸들·데이터 비노출, 칩 `🔒 하민 ▾`) → 오답 거부 → 2468 통과(칩 `🔒 하민 ▾`), 새로고침 시 바로 게이트, 게이트 중 드롭다운으로 하율 선택 시 PIN 없이 하율, 부모 PIN 해제 중 하민 바로 전환(부모 탭 유지), 부모 탭 밖 재선택 시 다시 게이트, 하민 PIN 해제 후 🔒 없이 바로 전환. 320px 게이트에서도 넘침 0·칩 헤더 안.
  - 반응형 320·390·768·1024: 가로 넘침 0(`docSW==vw`), 헤더 요소(brand·저장 칩·계정·칩·로그아웃) 겹침 0·화면 안, 상단 바가 본문 안 가림, 드롭다운 화면 안(칩 아래)·항목 세로 배치·열림 시 넘침 0. 헤더 높이 320:91.5(2줄) / 390·768·1024:54(1줄).
  - 다크 390: 배경 `#142033`, 칩 `#6b5a17`·`#eef4fb`·테두리 `#6fcf9f`, 드롭다운 `#1e2d45`, 선택 항목 `#6b5a17`. 콘솔·페이지 오류 0.
  - 회귀: `work/hayul_v5_verify.py mock` **81/81**, `work/hayul_v4_verify.py mock` **147/147** 통과.
- **커밋·배포**: `9acf81c96b450ef900cafe5dfa0f728f80eeaad0` (`9acf81c`) → `origin/main` push, Vercel 자동 배포 확인(https://hayul-exam.vercel.app, 2026-12-24).
- **배포본 확인**: 배포 URL에서 내려받은 정적 파일 **196개 모두 저장소와 SHA-256 일치**(불일치 0, 누락 0) — `index.html bfba78fb…1a16`, `assets/app.js f297e5b4…3de9`, `assets/styles.css 0976ef3d…4f38`, `manifest.json c9d48a62…547e`, `curriculum.js`·`fonts.css`·`fonts/gf/*.woff2` 182개 포함(`work/hayul_v7_mirror_download.py` → `work/hayul-v7-mirror-sha.json`). 배포 환경의 `SUPABASE_SERVICE_ROLE_KEY`가 이번 세션 env에 없어 실서버 미러 E2E는 생략하고, 배포 정적 파일 196개 SHA-256 일치 + mock E2E로 동등 확인(`maeumjaram` 계정·데이터 미접촉).
- **대표 스크린샷** (`screenshots/`): `v7-header-mobile.png`(390 평소 — `maeumjaram` 옆 `하율 ▾`), `v7-header-dropdown.png`(390 드롭다운 열림), `v7-header-tablet.png`(1024), `v7-header-dark.png`(390 다크모드).

## v8 변경 (2026-12-24) — 달력 파란 점 · `일정` 문구 · 날짜별 주간 시간표 · 내일 일정 · 하율 직접 할 일 · 부엉이 아이콘

- **요청(1)**: "달력에 일정이 있는 날은 파란색으로 점을 표시해줘" → `cal()` 날짜 칸 아래 `.cal-dots`에 빨간 점(`data-cal-dot="task"`, 미완료 할 일)과 파란 점(`data-cal-dot="sched"`, `S.sched` 일정 있음)을 `gap:3px`로 나란히 배치. 주간·월간 달력 모두, 현재 프로필(`S.sched`) 기준. 라이트 `--sched #2b7fff` / 다크 `#60a5fa`. 기존 `.dot.mark.task` 클래스가 `.task` 카드 스타일에 겹치지 않도록 `undone`으로 이름을 바꿈. 일정 삭제·프로필 전환 시 `draw()`가 다시 그려 바로 반영.
- **요청(2)**: "학원 일정이라고 나오는데 그냥 일정이라고 수정해줘" → `index.html` 드로어 제목·`aria-label`, 핸들 `aria-label`(`일정 열기/닫기`), 하민 프로필 안내 문구(`계획·일정·오답`), 빈 상태 안내, 이름 placeholder(`예: 피아노, 병원, 독서모임`), 주석까지 `학원` 표현 제거(앱 코드·`index.html`·`styles.css`·`manifest.json`에 `학원` 0).
- **요청(3)**: "주간 시간표에 요일만 나오지 않고 날짜까지 나와서 특정한 일정도 같이 보이도록" → 주간 시간표를 **주 단위**로 재구성:
  - `◀ 12/21 – 12/27 ▶` 주 범위 이동(`data-sd-week="-1|1"`), 이번 주가 아니면 `이번 주로` 버튼.
  - `전체 / 월~일` 칩 개수는 그 주에 그 요일에 있는 일정 수(반복+특정 합산).
  - 목록은 `12/24(목)` 날짜 머리글 묶음(오늘·내일 태그), 그 날의 **매주 반복 일정과 특정 날짜 일정(`kind:'date'`)을 시간순**으로 함께 표시. 특정 날짜 일정엔 `특정` 배지. 특정 날짜 일정을 저장하면 그 날짜가 있는 주로 자동 이동.
  - 필터 칩으로 한 요일만 고르면 그 날짜 한 묶음만 표시(일정이 없으면 `이 날에는 일정이 없어요.`).
- **요청(4)**: "오늘의 스케줄뿐만 아니라 내일의 스케줄도 작게 표시" → 오늘 카드 바로 아래 `[data-sd-tomorrow]` 섹션: `내일 · 12/25(금)` 제목(Jua 15px), 시간+제목만 조밀하게(13px, `09:00–10:00 수영`), 특정 날짜 일정엔 작은 `특정` 배지, 없으면 `예정된 일정이 없어요.` 한 줄. 매주 반복+특정 날짜 모두 시간순.
- **요청(5)**: "오늘의 할 일을 내가 추가하고 싶은 학습이 있을 수 있잖아. 과목의 목표가 아니더라도 오늘의 할일에서 바로 추가가 가능하도록" → `S.todo`(`{ i, d, t }`)를 **하율 프로필에서도** 사용하도록 `emptyS()`·`normalizeS()`(todo 정규화 공통화)·`base()`(교육과정 뒤에 `d|td{i}` 항목 추가)·`renderToday()`(두 프로필 모두 `＋ 직접 할 일 추가` 입력칸) 수정. 기존 하율 데이터(`done·mv·wrong·score·self·req·el·eng·plan·sched`)·v1 평면 state 이관 100% 유지, `profiles.hayul.todo`/`profiles.hamin.todo` 분리 저장. 직접 추가한 할 일도 `tasks(d)`에 들어가 달력 빨간 점·`일정 조정`(부모 탭 날짜 이동)·`✕` 삭제·완료 체크·새로고침 유지가 그대로 동작.
- **요청(6)**: 홈 화면 아이콘을 첨부 2×2 격자 이미지의 **왼쪽 아래(학사모 쓰고 연필 든 부엉이)**로 교체. `work/hayul_v8_icons.py`: 사분면 내용 경계(576×579)를 정사각형으로 자르고, 바깥 흰 여백·둥근 모서리 빈 곳은 가장자리 안티앨리어싱 7px까지 덮어 안쪽의 따뜻한 노랑/살구 배경을 바깥으로 이어 채워 **네 모서리까지 노란 정사각형**으로 만든 뒤 LANCZOS로 1024/512/192/180/64/32 PNG 생성(`assets/icon-*.png`, `assets/apple-touch-icon.png`, `assets/favicon-64.png`, `assets/favicon-32.png`). 옛 `favicon.svg` 삭제. 제목 통일: `manifest.json` `short_name "투플"`·`name "투플 · Today Plan"`, `index.html` `<title>투플 · Today Plan</title>`·`apple-mobile-web-app-title "투플"`. 아이콘 링크·manifest 아이콘에 `?v=3` 캐시 버스팅.
- **스크린샷**: `screenshots/v8-icon-owl.png`(부엉이 정사각형+둥근 마스크+180/192/64/32 미리보기), `v8-calendar-week.png`, `v8-calendar-month.png`, `v8-drawer-schedule.png`, `v8-drawer-dark.png`, `v8-hayul-custom-todo.png`.

### 검증 결과 (v8 · 2026-12-24)

- **로컬 Playwright `work/hayul_v8_verify.py mock` 191/191 통과** (저장소 파일 + 인메모리 mock API, 실제 Supabase·`maeumjaram` 미접촉, 약 36초)
  - **달력 파란 점**: 일정 등록 전 0개 → 하율 일정(매주 목 16:00 피아노, 매주 금 09:00 수영, 특정 12/24 치과, 특정 12/25 병원, 특정 12/31 겨울 특강) 등록 후 주간 보기 파란 점 날짜 `12/24(목)·12/25(금)`, 월간 보기에서는 그 달의 목·금 전체+12/31. 오늘 칸에 빨간 점(`rgb(229,50,45)`)·파란 점(`rgb(43,127,255)`)이 7px·간격 3px로 한 줄 나란히(겹침 0, 칸 안). 하민 프로필은 하율 일정 파란 점 0 → 하민 일정(매주 목 19:00 태권도) 추가 시 오늘만 파란 점, 하율 복귀 시 하율 기준으로 복귀. 내일 일정 중 하나만 지우면 파란 점 유지·둘 다 지우면 즉시 사라짐, 다시 추가하면 복귀.
  - **`일정` 문구**: 드로어 제목 `일정`, `aria-label="일정"`, 핸들 `일정 열기/닫기`, 이름 placeholder `예: 피아노, 병원, 독서모임`, `index.html`·`app.js`·`styles.css`·`manifest.json`에 `학원` 0.
  - **주간 시간표**: 이번 주 `12/21 – 12/27`·`이번 주`, 7일 묶음 머리글이 `12/21(월) … 12/27(일)` 날짜로 표시. 오늘 묶음 `10:00 치과[특정] → 16:00 하율 피아노(매주 목)` 시간순, 내일 묶음 `09:00 수영 → 14:30 병원[특정]`. 다음 주 `▶` → `12/28 – 1/3`·`이번 주로` 버튼, 같은 요일에 `14:30 겨울 특강[특정] → 16:00 하율 피아노(매주)`가 함께 시간순이고 이번 주 특정 일정(치과·병원)은 없음. `이전 주 ◀` → `12/14 – 12/20`. 필터 칩 `전체 4 · 목 2 · 금 2`(그 주 개수), 요일 칩 → 그 날짜 한 묶음, 일정 없는 요일 → `이 날에는 일정이 없어요.`.
  - **내일 섹션**: 오늘 카드 아래(내일 top ≥ 오늘 bottom), 추가 버튼 위. 제목 `내일 · 12/25(금)`(15px < 오늘 제목 21px), 행 `09:00–10:00 수영` → `14:30–16:00 병원[특정]` 13px, 카드 높이가 오늘 카드보다 작음. 일정 없는 프로필(하민)은 `예정된 일정이 없어요.` 한 줄.
  - **하율 직접 할 일**: 오늘 탭 `＋ 직접 할 일 추가` 입력칸·추가 버튼 표시, 전날(12/23)에 `국어 문제집 10쪽` 추가 → 과목 목표 아래 표시·`일정 조정`·`✕` 버튼·달력 12/23 빨간 점 반영. 오늘 `하율 특별 학습: 한자 8급 20자` 추가 → 완료 체크(`done`), 새로고침 후 유지, 서버 `profiles.hayul.todo` 2개·`profiles.hamin.todo` 0개. `일정 조정` → `조정 요청함 ✓` → 부모 탭 요청 카드 → `옮기기`(12/25로 이동·오늘 목록에서 빠짐·옮긴 날 표시) → `원래 날짜로` 복귀. `✕` 삭제 후 목록·달력 빨간 점·서버 todo 모두 반영.
  - **v1 평면 state 호환**: 평면 `done·wrong·score·self·el·eng·plan·sched` 그대로 넣고 로그인 → 파란 점·드로어 일정·오답 복습·`done` 체크·교육과정 유지. 하율 직접 할 일 추가 후 저장 → `v2 profiles`로 이관되며 기존 키 전부 보존, `profiles.hayul.todo` 저장, 하민 todo 0, 최상위 미러 유지. 새로고침 후 유지.
  - **반응형 320/390/768/1024**: 달력 가로 넘침 0·점이 칸 안·빨간/파란 점 겹침 0, 드로어 화면 안·본문/폼 가로 넘침 0·일정 카드가 드로어 밖으로 안 나감, 내일 카드 안, 시간 입력칸 겹침 0(320·390 세로 배치 / 768·1024 가로 2열).
  - **다크 390**: 배경 `#142033`, 드로어 `#1e2d45`, 파란 점 `rgb(96,165,250)`(카드 대비 5.4:1·배경 6.4:1), 빨간 점 `#e5322d`, `특정` 배지 `#223a5c`·`#cfe3ff`, 제목 `#eef4fb`, 가로 넘침 0.
  - **아이콘·제목**: `index.html` `<title>투플 · Today Plan</title>`·`apple-mobile-web-app-title=투플`, `manifest.json` `short_name=투플`·`name=투플 · Today Plan`·아이콘 `?v=3`, `index.html`에 `apple-touch-icon.png?v=3`·`favicon-64.png?v=3`·`favicon-32.png?v=3`·`icon-192.png?v=3`(favicon.svg 참조 제거). `apple-touch-icon.png`(180×180)·`icon-192`·`icon-512`·`favicon-64`·`favicon-32` 모두 규격 일치, 모서리 8곳이 따뜻한 노랑(흰 여백 0; 32px은 네 모서리 노랑·4px 안쪽 일부는 책 그림), 가운데 부엉이(어두운 픽셀 9144개)·아래쪽 푸른 책 표지 확인. 콘솔·페이지 오류 0.
- **회귀**: `work/hayul_v7_verify.py mock` **131/131**, `work/hayul_v5_verify.py mock` **81/81** 통과. `work/hayul_v4_verify.py mock`은 **139/147** — 깨진 8개는 모두 v8에서 의도적으로 바꾼 옛 기대값(제목 `학원 일정`, 평면 목록의 `전체` 개수=전체 일정 수, 주와 무관하게 모든 `.sd-item` 개수 세기 등)이며 기능 오류 아님.
- **커밋·배포**: `46c734c2c0549fc2688c42d2763ce2412d9cf1f3` (`46c734c`) → `origin/main` push, Vercel 자동 배포 확인(https://hayul-exam.vercel.app, 2026-12-24). 배포 URL에서 내려받은 정적 파일 **197개 모두 저장소와 SHA-256 일치**(불일치 0, 누락 0, `work/hayul_v8_mirror_download.py` → `work/hayul-v8-mirror-sha.json`) — `index.html abbd7ace…c5fc1`, `assets/app.js 782f279f…6d8e`, `assets/styles.css 8991eee9…e8e`, `manifest.json c833b596…8332`, `assets/apple-touch-icon.png bcb279a3…6e70`, `assets/icon-192.png 5eb6abbc…b981`, `assets/favicon-64.png b925123f…7110`, `assets/favicon-32.png f50c54a2…5980`, `icon-512.png`·`icon-1024.png`·`curriculum.js`·`fonts.css`·`fonts/gf/*.woff2` 포함.
- **실서버 무사 확인**: 테스트는 전부 인메모리 mock 서버에서만 실행(실서버 write 0). 읽기 전용으로 Supabase를 조회해 보니 `hy_families` 1행(`maeumjaram`)·`hy_planner_state` 1행(`v2`, `updated_at 2026-12-24T10:02:08Z` = 19:02 KST, 작업 전 사용자 저장 시각 그대로)·일정 6개 그대로이며 변경 없음.
- **대표 스크린샷** (`screenshots/`): `v8-icon-owl.png`(부엉이 아이콘 미리보기), `v8-calendar-week.png`(390 주간 달력 — 오늘 빨간 점+파란 점, 내일 파란 점), `v8-calendar-month.png`(390 월간 달력 파란 점), `v8-drawer-schedule.png`(390 폭 — `일정` 제목·오늘·작은 내일·날짜별 주간 시간표·`특정` 배지), `v8-drawer-dark.png`(390 다크모드), `v8-hayul-custom-todo.png`(390 — 하율 직접 할 일 추가·체크·삭제 버튼·입력칸).
- **검증 스크립트·로그**: `work/hayul_v8_verify.py`, `work/hayul-v8-report-mock.json`, `work/hayul_v8_verify.log`, `work/hayul_v8_icons.py`.
