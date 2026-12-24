/* 하율 초졸 검정고시 학습계획 — 교육과정 데이터
 * 단원명 기준: 2022 개정 교육과정 초등 5~6학년 (2026년부터 5·6학년 적용)
 * 수학 일정: 5-1 2027-01-04~02-13 / 5-2 02-15~03-27 / 6-1 03-29~05-08 / 6-2 05-10~06-19 (각 6주, 단원 하나 = 월~토 한 주)
 */
window.HY_CURRICULUM = (function () {
  'use strict';

  var FINAL_GOAL = '2028년 4월 초졸 검정고시';
  var MATH_NOTICE = '주 6일 · 일요일 휴식 · 토요일 단원평가 · 80점 미만이면 월요일 오답 재풀이 후 진도, 그 주 심화 건너뜀';

  function U(id, name, rec) { return { id: id, name: name, rec: !!rec }; }

  var SUBJECTS = {
    math: {
      key: 'math', name: '수학', tab: '수', emoji: '÷',
      hasSchedule: true, hasWrong: true, notice: MATH_NOTICE,
      stages: [
        {
          id: 1, name: '1단계 5-1', short: '5-1', start: '2027-01-04', end: '2027-02-13', weekly: true,
          period: '2027-01-04 ~ 2027-02-13 (6주)',
          method: '하루 개념 1단원 → 교과서 익힘책 → 쎈 연산 4쪽(2일차). 주 6일(월~토), 일요일 휴식, 토요일 단원평가 80점 이상.',
          units: [
            U('u1', '자연수의 혼합 계산', false),
            U('u2', '약수와 배수', true),
            U('u3', '규칙과 대응', false),
            U('u4', '약분과 통분', true),
            U('u5', '분수의 덧셈과 뺄셈', true),
            U('u6', '다각형의 둘레와 넓이', false)
          ]
        },
        {
          id: 2, name: '2단계 5-2', short: '5-2', start: '2027-02-15', end: '2027-03-27', weekly: true,
          period: '2027-02-15 ~ 2027-03-27 (6주)',
          method: '하루 개념 1단원 → 교과서 익힘책 → 쎈 연산 4쪽(2일차). 토요일 단원평가 80점 이상, 80점 미만이면 월요일 오답 재풀이.',
          units: [
            U('u1', '수의 범위와 어림하기', false),
            U('u2', '분수의 곱셈', true),
            U('u3', '합동과 대칭', false),
            U('u4', '소수의 곱셈', true),
            U('u5', '직육면체', true),
            U('u6', '평균과 가능성', false)
          ]
        },
        {
          id: 3, name: '3단계 6-1', short: '6-1', start: '2027-03-29', end: '2027-05-08', weekly: true,
          period: '2027-03-29 ~ 2027-05-08 (6주)',
          method: '하루 개념 1단원 → 교과서 익힘책 → 쎈 연산 4쪽(2일차). 토요일 단원평가 80점 이상, 80점 미만이면 월요일 오답 재풀이.',
          units: [
            U('u1', '분수의 나눗셈', true),
            U('u2', '각기둥과 각뿔', false),
            U('u3', '소수의 나눗셈', true),
            U('u4', '비와 비율', true),
            U('u5', '여러 가지 그래프', false),
            U('u6', '직육면체의 겉넓이와 부피', false)
          ]
        },
        {
          id: 4, name: '4단계 6-2', short: '6-2', start: '2027-05-10', end: '2027-06-19', weekly: true,
          period: '2027-05-10 ~ 2027-06-19 (6주)',
          method: '하루 개념 1단원 → 교과서 익힘책 → 쎈 연산 4쪽(2일차). 토요일 단원평가 80점 이상, 80점 미만이면 월요일 오답 재풀이.',
          units: [
            U('u1', '분수의 나눗셈', true),
            U('u2', '소수의 나눗셈', true),
            U('u3', '공간과 입체', false),
            U('u4', '비례식과 비례배분', true),
            U('u5', '원의 둘레와 넓이', true),
            U('u6', '원기둥, 원뿔, 구', false)
          ]
        },
        {
          id: 5, name: '5단계 복습', short: '복습', start: '2027-06-21', end: '2027-07-31', weekly: true,
          period: '2027-06-21 ~ 2027-07-31 (6주)',
          method: '5~6학년 전 단원을 영역별로 다시 정리하고, 오답노트의 문제를 처음부터 다시 풀어 본다. 주 1영역씩.',
          units: [
            U('u1', '수와 연산 복습 · 자연수 혼합 계산', false),
            U('u2', '분수·소수 사칙계산 총정리', true),
            U('u3', '도형과 측정 · 둘레·넓이·겉넓이·부피', true),
            U('u4', '비와 비율 · 비례식과 비례배분', false),
            U('u5', '자료와 가능성 · 평균·그래프·가능성', false),
            U('u6', '약점 단원 집중 · 오답노트 전체 재풀이', true)
          ]
        },
        {
          id: 6, name: '6단계 기출', short: '기출', start: '2027-08-02', end: '2028-04-08', weekly: false,
          period: '2027-08-02 ~ 2028-04-08 (최종 목표 2028년 4월 초졸 검정고시)',
          method: '실전처럼 시간을 재고 기출을 푼다. 틀린 문제는 오답노트에 적고 80점 미만이면 그 주 심화를 건너뛰고 재풀이한다.',
          units: [
            U('u1', '기출 1회 풀기 (시간 재기)', false),
            U('u2', '기출 1회 오답 분석·재풀이', true),
            U('u3', '기출 2회 풀기 + 약점 단원 정리', false),
            U('u4', '기출 2회 오답 분석·재풀이', false),
            U('u5', '기출 3회 실전 모의 (80점 이상 목표)', true),
            U('u6', '최종 점검 · 오답노트 전체 재풀이', false)
          ]
        }
      ]
    },

    korean: {
      key: 'korean', name: '국어', tab: '국', emoji: '文',
      hasSchedule: false, hasWrong: false, notice: '',
      stages: [
        {
          id: 1, name: '1단계 5-1', short: '5-1', start: '2027-01-04', end: '2027-02-13', weekly: false,
          period: '2027-01-04 ~ 2027-02-13 (6주)',
          method: '교과서 지문을 소리 내어 읽고 3줄 요약 → 단원 평가 문제 풀이. 낱말·표현은 어휘 노트에 적는다. (독서 단원: 책을 읽고 함께 이야기해요)',
          units: [
            U('u1', '대화를 나누어요', true),
            U('u2', '체험한 일을 글로 써요', false),
            U('u3', '발표하고 질문해요', false),
            U('u4', '대상을 설명해요', true),
            U('u5', '의논하며 토의해요', false),
            U('u6', '작품을 즐겨요', false)
          ]
        },
        {
          id: 2, name: '2단계 5-2', short: '5-2', start: '2027-02-15', end: '2027-03-27', weekly: false,
          period: '2027-02-15 ~ 2027-03-27 (6주)',
          method: '교과서 지문을 소리 내어 읽고 3줄 요약 → 단원 평가 문제 풀이. (매체 단원: 판단하며 이용해요)',
          units: [
            U('u1', '작품에 대한 의견을 나누어요', false),
            U('u2', '올바른 문장으로 글을 써요', true),
            U('u3', '표준어와 방언을 알아봐요', false),
            U('u4', '의견을 조정해요', false),
            U('u5', '추론하며 읽어요', true),
            U('u6', '작품을 감상해요', false)
          ]
        },
        {
          id: 3, name: '3단계 6-1', short: '6-1', start: '2027-03-29', end: '2027-05-08', weekly: false,
          period: '2027-03-29 ~ 2027-05-08 (6주)',
          method: '교과서 지문을 소리 내어 읽고 3줄 요약 → 단원 평가 문제 풀이. (독서 단원: 같은 주제의 책 읽기 · 매체 단원: 매체 자료를 만들어요)',
          units: [
            U('u1', '자신의 삶과 관련지어 읽어요', true),
            U('u2', '바르게 고쳐 써요', false),
            U('u3', '절차를 지키며 토론해요', false),
            U('u4', '상황에 맞게 표현해요', false),
            U('u5', '자신의 글쓰기 과정을 살펴봐요', true),
            U('u6', '비판적으로 읽어요', true)
          ]
        },
        {
          id: 4, name: '4단계 6-2', short: '6-2', start: '2027-05-10', end: '2027-06-19', weekly: false,
          period: '2027-05-10 ~ 2027-06-19 (6주)',
          method: '교과서 지문을 소리 내어 읽고 3줄 요약 → 단원 평가 문제 풀이. (매체 단원: 매체 이용 습관을 돌아봐요)',
          units: [
            U('u1', '깊이 있게 감상해요', false),
            U('u2', '궁금한 점을 해결해요', false),
            U('u3', '보거나 듣고 판단해요', true),
            U('u4', '소중한 우리말', true),
            U('u5', '언어와 소통', true),
            U('u6', '시와 이야기로 표현해요', false)
          ]
        },
        {
          id: 5, name: '5단계 복습', short: '복습', start: '2027-06-21', end: '2027-07-31', weekly: false,
          period: '2027-06-21 ~ 2027-07-31 (6주)',
          method: '갈래별 읽기·쓰기 방법을 정리하고, 5~6학년 낱말과 문법 요소를 다시 한 번 확인한다.',
          units: [
            U('u1', '소설·시·극 감상 정리 (갈래별 특징과 감상 방법)', true),
            U('u2', '설명하는 글·주장하는 글의 구조와 요약', true),
            U('u3', '토의·토론 절차와 타당한 근거 말하기', false),
            U('u4', '문법 · 시간 표현·관용 표현·문장 성분·고유어', true),
            U('u5', '매체 자료(뉴스·광고) 신뢰성 판단하기', false),
            U('u6', '5~6학년 국어 낱말·어휘 총정리', false)
          ]
        },
        {
          id: 6, name: '6단계 기출', short: '기출', start: '2027-08-02', end: '2028-04-08', weekly: false,
          period: '2027-08-02 ~ 2028-04-08 (최종 목표 2028년 4월 초졸 검정고시)',
          method: '실전처럼 시간을 재고 기출을 푼다. 틀린 지문은 다시 읽고, 맞힌 문제도 근거를 확인한다.',
          units: [
            U('u1', '기출 1회 풀기 (시간 재기)', false),
            U('u2', '기출 1회 오답 분석·지문 다시 읽기', true),
            U('u3', '기출 2회 풀기 + 독해 약점 유형 정리', false),
            U('u4', '기출 2회 오답 분석·재풀이', false),
            U('u5', '기출 3회 실전 모의 (80점 이상 목표)', true),
            U('u6', '최종 점검 · 문법·어휘·쓰기 오답 재풀이', false)
          ]
        }
      ]
    },

    science: {
      key: 'science', name: '과학', tab: '과', emoji: '🔬',
      hasSchedule: false, hasWrong: false, notice: '',
      stages: [
        {
          id: 1, name: '1단계 5-1', short: '5-1', start: '2027-01-04', end: '2027-02-13', weekly: false,
          period: '2027-01-04 ~ 2027-02-13 (6주)',
          method: '개념을 읽고 그림·도표로 한 장 요약 → 단원 평가 문제 풀이. 실험·탐구 영상은 한 번씩 본다.',
          units: [
            U('u1', '지층과 화석', false),
            U('u2', '빛의 성질', true),
            U('u3', '용해와 용액', true),
            U('u4', '우리 몸의 구조와 기능', true)
          ]
        },
        {
          id: 2, name: '2단계 5-2', short: '5-2', start: '2027-02-15', end: '2027-03-27', weekly: false,
          period: '2027-02-15 ~ 2027-03-27 (6주)',
          method: '개념을 읽고 그림·도표로 한 장 요약 → 단원 평가 문제 풀이. 실험·탐구 영상은 한 번씩 본다.',
          units: [
            U('u1', '혼합물의 분리', false),
            U('u2', '날씨와 우리 생활', false),
            U('u3', '열과 우리 생활', true),
            U('u4', '자원과 에너지', false)
          ]
        },
        {
          id: 3, name: '3단계 6-1', short: '6-1', start: '2027-03-29', end: '2027-05-08', weekly: false,
          period: '2027-03-29 ~ 2027-05-08 (6주)',
          method: '개념을 읽고 그림·도표로 한 장 요약 → 단원 평가 문제 풀이. 실험·탐구 영상은 한 번씩 본다.',
          units: [
            U('u1', '산과 염기', true),
            U('u2', '물체의 운동', true),
            U('u3', '식물의 구조와 기능', true),
            U('u4', '지구의 운동', true)
          ]
        },
        {
          id: 4, name: '4단계 6-2', short: '6-2', start: '2027-05-10', end: '2027-06-19', weekly: false,
          period: '2027-05-10 ~ 2027-06-19 (6주)',
          method: '개념을 읽고 그림·도표로 한 장 요약 → 단원 평가 문제 풀이. 실험·탐구 영상은 한 번씩 본다.',
          units: [
            U('u1', '계절의 변화', true),
            U('u2', '물질의 연소', true),
            U('u3', '전기의 이용', true),
            U('u4', '과학과 나의 진로', false)
          ]
        },
        {
          id: 5, name: '5단계 복습', short: '복습', start: '2027-06-21', end: '2027-07-31', weekly: false,
          period: '2027-06-21 ~ 2027-07-31 (6주)',
          method: '영역별로 묶어 다시 정리하고, 헷갈리는 용어와 실험 결과를 표로 정리한다.',
          units: [
            U('u1', '물질 · 용해와 용액·혼합물의 분리', true),
            U('u2', '물질의 변화 · 산과 염기·물질의 연소', true),
            U('u3', '운동과 에너지 · 빛·열·물체의 운동·전기의 이용', true),
            U('u4', '생명 · 우리 몸의 구조와 기능·식물의 구조와 기능', true),
            U('u5', '지구와 우주 · 지층과 화석·날씨·지구의 운동·계절의 변화', true),
            U('u6', '과학 탐구 방법 · 관찰·실험·결론과 실험 기구', false)
          ]
        },
        {
          id: 6, name: '6단계 기출', short: '기출', start: '2027-08-02', end: '2028-04-08', weekly: false,
          period: '2027-08-02 ~ 2028-04-08 (최종 목표 2028년 4월 초졸 검정고시)',
          method: '실전처럼 시간을 재고 기출을 푼다. 자료 해석 문제와 용어 문제를 따로 모아 다시 본다.',
          units: [
            U('u1', '기출 1회 풀기 (시간 재기)', false),
            U('u2', '기출 1회 오답 분석·재풀이', true),
            U('u3', '기출 2회 풀기 + 자료 해석 약점 정리', false),
            U('u4', '기출 2회 오답 분석·재풀이', false),
            U('u5', '기출 3회 실전 모의 (80점 이상 목표)', true),
            U('u6', '최종 점검 · 용어·실험 오답 재풀이', false)
          ]
        }
      ]
    },

    social: {
      key: 'social', name: '사회', tab: '사', emoji: '🌏',
      hasSchedule: false, hasWrong: false, notice: '',
      stages: [
        {
          id: 1, name: '1단계 5-1', short: '5-1', start: '2027-01-04', end: '2027-02-13', weekly: false,
          period: '2027-01-04 ~ 2027-02-13 (6주)',
          method: '교과서 표·지도·자료를 읽고 핵심어 중심으로 요약 → 단원 평가 문제 풀이. 지도와 연표를 직접 그려 본다.',
          units: [
            U('u1', '우리나라 국토 여행', true),
            U('u2', '우리나라 지리 탐구', true),
            U('u3', '법과 인권의 보장', true)
          ]
        },
        {
          id: 2, name: '2단계 5-2', short: '5-2', start: '2027-02-15', end: '2027-03-27', weekly: false,
          period: '2027-02-15 ~ 2027-03-27 (6주)',
          method: '교과서 표·지도·자료를 읽고 핵심어 중심으로 요약 → 단원 평가 문제 풀이. 역사는 흐름을 연표로 정리한다.',
          units: [
            U('u1', '유적과 유물로 살펴본 옛 사람들의 생활', true),
            U('u2', '달라지는 시대, 변화하는 생활 모습', true),
            U('u3', '식민 통치와 저항, 전쟁이 바꾼 사회와 생활', true)
          ]
        },
        {
          id: 3, name: '3단계 6-1', short: '6-1', start: '2027-03-29', end: '2027-05-08', weekly: false,
          period: '2027-03-29 ~ 2027-05-08 (6주)',
          method: '교과서 표·지도·자료를 읽고 핵심어 중심으로 요약 → 단원 평가 문제 풀이. 제도는 표로 정리한다.',
          units: [
            U('u1', '평화 통일을 위한 노력, 민주화와 산업화', true),
            U('u2', '민주주의와 시민 참여', true),
            U('u3', '지구, 대륙 그리고 국가들', true)
          ]
        },
        {
          id: 4, name: '4단계 6-2', short: '6-2', start: '2027-05-10', end: '2027-06-19', weekly: false,
          period: '2027-05-10 ~ 2027-06-19 (6주)',
          method: '교과서 표·지도·자료를 읽고 핵심어 중심으로 요약 → 단원 평가 문제 풀이. 세계 지도에 나라와 기후를 표시해 본다.',
          units: [
            U('u1', '세계의 자연환경', true),
            U('u2', '시장경제와 국가 간 거래', true),
            U('u3', '지구촌 사람들', true)
          ]
        },
        {
          id: 5, name: '5단계 복습', short: '복습', start: '2027-06-21', end: '2027-07-31', weekly: false,
          period: '2027-06-21 ~ 2027-07-31 (6주)',
          method: '지리·역사·정치·경제 영역별로 정리하고, 연표와 지도를 다시 그려 보며 확인한다.',
          units: [
            U('u1', '지리 · 우리나라 국토·지형·기후·인구', true),
            U('u2', '역사(전근대) · 선사·고조선·고대·고려·조선', true),
            U('u3', '역사(근현대) · 개항·식민 통치·광복·6·25·민주화·산업화', true),
            U('u4', '정치 · 민주주의·선거·국회·행정부·법원·미디어', true),
            U('u5', '경제 · 시장경제와 국가 간 거래', true),
            U('u6', '세계 지리 · 대륙·국가·세계의 자연환경·지구촌 사람들', true)
          ]
        },
        {
          id: 6, name: '6단계 기출', short: '기출', start: '2027-08-02', end: '2028-04-08', weekly: false,
          period: '2027-08-02 ~ 2028-04-08 (최종 목표 2028년 4월 초졸 검정고시)',
          method: '실전처럼 시간을 재고 기출을 푼다. 자료·지도·연표 문제를 따로 모아 다시 본다.',
          units: [
            U('u1', '기출 1회 풀기 (시간 재기)', false),
            U('u2', '기출 1회 오답 분석·재풀이', true),
            U('u3', '기출 2회 풀기 + 자료 해석 약점 정리', false),
            U('u4', '기출 2회 오답 분석·재풀이', false),
            U('u5', '기출 3회 실전 모의 (80점 이상 목표)', true),
            U('u6', '최종 점검 · 연표·용어 오답 재풀이', false)
          ]
        }
      ]
    }
  };

  var SUBJECT_ORDER = ['math', 'korean', 'science', 'social'];

  // 쎈 연산 — 한 권 70일차 · 하루 2일차(4쪽) · 주 6일
  var SSEN = {
    guide: '한 권 70일차 · 하루 2일차(4쪽) · 주 6일',
    books: [
      { id: 'ssen-4-2', name: '쎈 연산 4-2', period: '2026-12-28 ~ 2027-02-05' },
      { id: 'ssen-5-1', name: '쎈 연산 5-1', period: '2027-02-06 ~ 2027-03-18' },
      { id: 'ssen-5-2', name: '쎈 연산 5-2', period: '2027-03-19 ~ 2027-04-28' },
      { id: 'ssen-6-1', name: '쎈 연산 6-1', period: '2027-04-29 ~ 2027-06-08' },
      { id: 'ssen-6-2', name: '쎈 연산 6-2', period: '2027-06-09 ~ 2027-07-19' }
    ]
  };

  // 영어 — 매일 원서 한 권 집중듣기 후 워크북 · 마감 2027-01-05
  var ENGLISH = {
    guide: '매일 원서 한 권 집중듣기 후 워크북',
    deadline: '2027-01-05',
    groups: [
      {
        id: 'nate', title: 'Nate the Great 8권', range: '2026-12-22 ~ 2026-12-29',
        days: [
          { id: 'd01', date: '2026-12-22', title: 'Day 1 · Nate the Great 1권' },
          { id: 'd02', date: '2026-12-23', title: 'Day 2 · Nate the Great 2권' },
          { id: 'd03', date: '2026-12-24', title: 'Day 3 · Nate the Great 3권' },
          { id: 'd04', date: '2026-12-25', title: 'Day 4 · Nate the Great 4권' },
          { id: 'd05', date: '2026-12-26', title: 'Day 5 · Nate the Great 5권' },
          { id: 'd06', date: '2026-12-27', title: 'Day 6 · Nate the Great 6권' },
          { id: 'd07', date: '2026-12-28', title: 'Day 7 · Nate the Great 7권' },
          { id: 'd08', date: '2026-12-29', title: 'Day 8 · Nate the Great 8권' }
        ]
      },
      {
        id: 'mth', title: 'Magic Tree House 1~3권', range: '2026-12-30 ~ 2027-01-01',
        days: [
          { id: 'd09', date: '2026-12-30', title: 'Magic Tree House 1권' },
          { id: 'd10', date: '2026-12-31', title: 'Magic Tree House 2권' },
          { id: 'd11', date: '2027-01-01', title: 'Magic Tree House 3권' }
        ]
      },
      {
        id: 'free', title: '여유일', range: '2027-01-02 ~ 2027-01-05', deadline: true,
        days: [
          { id: 'd12', date: '2027-01-02', title: '여유일 1일차' },
          { id: 'd13', date: '2027-01-03', title: '여유일 2일차' },
          { id: 'd14', date: '2027-01-04', title: '여유일 3일차' },
          { id: 'd15', date: '2027-01-05', title: '여유일 · 마감', deadline: true }
        ]
      }
    ]
  };

  var ENGLISH_DAYS = [];
  ENGLISH.groups.forEach(function (g) {
    g.days.forEach(function (d) { d.groupId = g.id; ENGLISH_DAYS.push(d); });
  });

  return {
    FINAL_GOAL: FINAL_GOAL,
    MATH_NOTICE: MATH_NOTICE,
    SUBJECTS: SUBJECTS,
    SUBJECT_ORDER: SUBJECT_ORDER,
    SSEN: SSEN,
    ENGLISH: ENGLISH,
    ENGLISH_DAYS: ENGLISH_DAYS
  };
})();
