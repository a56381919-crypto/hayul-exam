/* 투플 (Today Plan) — 가족 학습 플래너
 * 로그인 전에는 어떤 학습 기록도 보여 주지 않는다.
 * 상태 객체는 가족 단위로 hy_planner_state 에 저장한다(v2: profiles: { hayul, hamin } — 기존 최상위 키는 hayul 로 호환).
 * 부모 탭·아이 프로필 PIN 은 서버에서 bcrypt 해시로만 확인하고, MP3는 비공개 버킷 hy-english-audio(서명 URL)를 그대로 쓴다.
 */
(function () {
  'use strict';

  var C = window.HY_CURRICULUM;
  var STORAGE_KEY = 'hy.session.v1';
  var PROFILE_KEY = 'hy.profile.v1';
  var PROFILES = ['hayul', 'hamin'];
  var PROFILE_LABEL = { hayul: '하율', hamin: '하민' };
  var MAX_AUDIO_BYTES = 52428800;
  var SIGN_MARGIN_MS = 20000;
  var STATE_VER = 2;
  var AUDIO_ALLOWED_MIME = ['audio/mpeg', 'audio/mp3'];
  var SIGN_TTL_RENEW = 30000;

  /* ---------- 날짜 (KST 기준) ---------- */
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function todayKST() {
    return new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 10);
  }
  function parseYMD(s) {
    var p = String(s).split('-');
    return { y: Number(p[0]), m: Number(p[1]), d: Number(p[2]) };
  }
  function isoUTC(y, m, d) { return new Date(Date.UTC(y, m - 1, d)).toISOString().slice(0, 10); }
  function addDays(s, n) {
    var p = parseYMD(s);
    var t = new Date(Date.UTC(p.y, p.m - 1, p.d) + n * 86400000);
    return t.toISOString().slice(0, 10);
  }
  function daysDiff(a, b) {
    var pa = parseYMD(a), pb = parseYMD(b);
    return Math.round((Date.UTC(pb.y, pb.m - 1, pb.d) - Date.UTC(pa.y, pa.m - 1, pa.d)) / 86400000);
  }
  function weekdayOf(s) {
    var p = parseYMD(s);
    return new Date(Date.UTC(p.y, p.m - 1, p.d)).getUTCDay(); // 0=일 … 6=토
  }
  function daysInMonth(y, m) {
    return new Date(Date.UTC(y, m, 0)).getUTCDate();
  }
  function kstDateOfIso(iso) {
    if (!iso) return '';
    var t = new Date(iso).getTime();
    if (!isFinite(t)) return '';
    return new Date(t + 9 * 3600 * 1000).toISOString().slice(0, 10);
  }
  var WD = ['일', '월', '화', '수', '목', '금', '토'];
  function nice(s) {
    var p = parseYMD(s);
    return p.m + '월 ' + p.d + '일 (' + WD[weekdayOf(s)] + ')';
  }
  function fmtDateLong(s) {
    var p = parseYMD(s);
    return p.y + '년 ' + p.m + '월 ' + p.d + '일 (' + WD[weekdayOf(s)] + ')';
  }
  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  /* ---------- 교육과정 데이터 ---------- */
  var STAGES = C.SUBJECTS.math.stages.map(function (st) { return { name: st.name, start: st.start, end: st.end }; });
  var SUBJ_KEY = { '수학': 'math', '국어': 'korean', '과학': 'science', '사회': 'social' };
  var KEY_SUBJ = { math: '수학', korean: '국어', science: '과학', social: '사회' };
  var SUBJECT_NAMES = ['수학', '국어', '과학', '사회'];
  var TABS = ['오늘', '과목', '오답', '부모'];
  var ES_UBS = ['원서', '단어', '문법', '독해', '미국교과서'];
  var SELF_OPTS = ['잘함', '보통', '어려움'];
  var WRONG_REASONS = ['개념', '계산 실수', '문제를 잘못 읽음'];
  var ELECTIVES = ['도덕', '체육', '음악', '미술', '실과'];
  var SD_DAYS = [1, 2, 3, 4, 5, 6, 0]; // 월~일 (weekdayOf: 0=일 … 6=토)
  var SD_TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
  var SD_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
  var SSEN = C.SSEN.books.map(function (b) {
    var p = b.period.split(' ~ ');
    return { name: b.name.replace('쎈 연산 ', ''), start: p[0], end: p[1] };
  });

  function baseKey(subj) { return SUBJ_KEY[subj] || 'math'; }
  function unitsOf(subj, p) {
    var S = C.SUBJECTS[baseKey(subj)];
    if (!S || !S.stages[p]) return [];
    return S.stages[p].units.map(function (u) { return { name: u.name, star: !!u.rec }; });
  }
  function stageIndex(d) {
    var p = 0;
    for (var i = 0; i < STAGES.length; i++) if (d >= STAGES[i].start) p = i;
    return p;
  }
  function monthIdx(d) {
    var p = parseYMD(d);
    return Math.max(0, Math.min(7, (p.y - 2027) * 12 + (p.m - 1) - 7));
  }
  function shortUnitName(name) {
    return String(name).replace(/^\d{4}년 \d+월(?:~\d+월)?(?: 실전)? · /, '');
  }
  function unit(subj, d) {
    var p = stageIndex(d);
    var l = unitsOf(subj, p);
    var i;
    if (p > 4) i = monthIdx(d);
    else {
      // 단원 1개 = 월~토 한 주 (공부 계획: 6주에 단원 전부). 주가 바뀌는 월요일에 다음 단원으로 넘어간다.
      var week = Math.floor(daysDiff(STAGES[p].start, d) / 7);
      i = Math.min(l.length - 1, Math.max(0, Math.floor(week * l.length / 6)));
    }
    if (i < 0) i = 0;
    if (i > l.length - 1) i = l.length - 1;
    var u = l[i] || { name: '', star: false };
    return { p: p, i: i, name: p > 4 ? shortUnitName(u.name) : u.name, star: !!u.star };
  }
  function unitScoreKey(subj, p, i) {
    if (subj === '수학' && p < 5) return addDays(STAGES[p].start, i * 7 + 5);
    return 'u|' + subj + '|' + p + '|' + i;
  }

  /* ---------- 영어 원서 목록 · MP3 날짜 ID ---------- */
  var NATE_TITLES = [
    'Nate the Great and the Hungry Book Club',
    'Nate the Great and the Wandering Word',
    'Nate the Great on the Owl Express',
    'Nate the Great, Where Are You?',
    'Nate the Great, San Francisco Detective',
    'Nate the Great and the Missing Birthday Snake',
    'Nate the Great Talks Turkey',
    'Nate the Great and the Earth Day Robot'
  ];
  var BOOK_BASE = '2026-12-24';
  var BOOKS = NATE_TITLES.concat(['Magic Tree House 1권', 'Magic Tree House 2권', 'Magic Tree House 3권']);
  function bookDate(idx) { return addDays(BOOK_BASE, idx); }
  function bookDayId(idx) {
    if (idx < 8) return 'd0' + (idx + 1);       // d01..d08 — Nate the Great 1~8권
    if (idx < 11) return 'd' + (9 + (idx - 8)); // d09..d11 — Magic Tree House 1~3권
    return null;
  }
  function mthDayId(n) { return 'm' + pad2(Number(n)); } // m04..m40
  var DAY_ID_TITLE = {};
  BOOKS.forEach(function (t, i) { var id = bookDayId(i); if (id) DAY_ID_TITLE[id] = t; });
  for (var miN = 4; miN <= 40; miN++) DAY_ID_TITLE[mthDayId(miN)] = 'Magic Tree House ' + miN + '권';
  var TITLE_DAY_ID = {};
  Object.keys(DAY_ID_TITLE).forEach(function (k) { TITLE_DAY_ID[DAY_ID_TITLE[k]] = k; });
  function dayIdForTitle(title) { return TITLE_DAY_ID[title] || null; }

  /* ---------- 상태 ---------- */
  function emptyS() {
    // todo: { i, d(날짜), t(할 일) } — 두 프로필 모두에서 오늘 탭에 직접 추가하는 할 일(v8)
    return { v: STATE_VER, done: {}, mv: {}, wrong: [], score: {}, self: {}, req: {}, el: '', eng: {}, plan: {}, sched: [], todo: [] };
  }
  function emptyHaminS() {
    var S = emptyS();
    S.subj = {}; // { '수학': [{ i, t }], ... }
    return S;
  }
  function normalizeTodo(rawTodo) {
    var out = [];
    if (!Array.isArray(rawTodo)) return out;
    var seen = {};
    rawTodo.forEach(function (it, n) {
      if (!it || typeof it !== 'object') return;
      var d = validYMD(it.d) ? String(it.d) : '';
      var tt = String(it.t == null ? '' : it.t).trim().slice(0, 80);
      if (!d || !tt) return;
      var i = String(it.i || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 24);
      if (!i || seen[i]) i = 't' + n + Date.now().toString(36);
      while (seen[i]) i += 'x';
      seen[i] = true;
      out.push({ i: i, d: d, t: tt });
    });
    return out;
  }
  function validYMD(s) {
    if (!SD_DATE_RE.test(String(s || ''))) return false;
    var p = parseYMD(s);
    return p.m >= 1 && p.m <= 12 && p.d >= 1 && p.d <= daysInMonth(p.y, p.m);
  }
  function normalizeSched(x, n, seen) {
    if (!x || typeof x !== 'object' || Array.isArray(x)) return null;
    var name = String(x.name == null ? '' : x.name).trim().slice(0, 40);
    if (!name) return null;
    var kind = x.kind === 'date' ? 'date' : 'weekly';
    var days = [];
    if (Array.isArray(x.days)) {
      x.days.forEach(function (w) { w = Number(w); if (w >= 0 && w <= 6 && days.indexOf(w) < 0) days.push(w); });
    }
    days.sort(function (a, b) { return SD_DAYS.indexOf(a) - SD_DAYS.indexOf(b); });
    var date = validYMD(x.date) ? String(x.date) : '';
    var start = SD_TIME_RE.test(String(x.start || '')) ? String(x.start) : '';
    var end = SD_TIME_RE.test(String(x.end || '')) ? String(x.end) : '';
    if (!start) return null;
    if (kind === 'weekly' && !days.length) return null;
    if (kind === 'date' && !date) return null;
    if (end && end <= start) end = '';
    var id = String(x.id || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 40);
    if (!id || seen[id]) id = 's' + n + '_' + Date.now().toString(36);
    while (seen[id]) id += 'x';
    seen[id] = true;
    return { id: id, name: name, kind: kind, days: kind === 'weekly' ? days : [], date: kind === 'date' ? date : '', start: start, end: end, memo: String(x.memo == null ? '' : x.memo).trim().slice(0, 60) };
  }
  function normalizeS(raw) {
    var S = emptyS();
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return S;
    ['done', 'mv', 'score', 'self', 'req', 'eng', 'plan'].forEach(function (k) {
      if (raw[k] && typeof raw[k] === 'object' && !Array.isArray(raw[k])) S[k] = raw[k];
    });
    if (Array.isArray(raw.wrong)) {
      S.wrong = raw.wrong.filter(function (q) { return q && typeof q === 'object' && q.d && q.s; });
    }
    if (Array.isArray(raw.sched)) {
      var seen = {};
      S.sched = raw.sched.map(function (x, n) { return normalizeSched(x, n, seen); }).filter(function (x) { return !!x; });
    }
    // 직접 추가한 할 일(todo) — v8부터 하율 프로필에서도 같은 구조로 보존한다
    S.todo = normalizeTodo(raw.todo);
    if (typeof raw.el === 'string') S.el = raw.el;
    S.v = STATE_VER;
    return S;
  }
  function normalizeHaminS(raw) {
    var S = normalizeS(raw);
    S.subj = {};
    if (raw && typeof raw === 'object' && raw.subj && typeof raw.subj === 'object' && !Array.isArray(raw.subj)) {
      Object.keys(raw.subj).forEach(function (k) {
        if (!Array.isArray(raw.subj[k])) return;
        S.subj[k] = raw.subj[k].filter(function (x) { return x && typeof x === 'object' && x.t; }).map(function (x, n) {
          return {
            i: String(x.i || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 24) || ('h' + n + Date.now().toString(36)),
            t: String(x.t).slice(0, 120)
          };
        });
      });
    }
    return S;
  }

  var state = {
    token: null,
    username: null,
    tab: '오늘',
    sel: todayKST(),
    month: todayKST().slice(0, 7),
    view: '주',
    subj: '수학',
    st: null,
    esub: '원서',
    ser: '',
    profile: 'hayul',
    P: { hayul: emptyS(), hamin: emptyHaminS() },
    S: emptyS(),
    pins: { parent: false, hayul: false, hamin: false },
    parentUnlocked: false,
    parentPin: null,
    parentError: '',
    profileGate: null,
    pinBusy: false,
    audio: {},
    audioCache: {},
    player: { dayId: null, playing: false, refreshing: false, renewing: false },
    uploadDay: null,
    uploading: false,
    kept: {},
    modal: null,
    saveState: 'saved',
    loginMode: 'login',
    loginError: '',
    loginBusy: false,
    lastMutationAt: 0,
    sdOpen: false,
    sdFilter: 'all',
    sdWeek: 0,
    sdFormOpen: false,
    sdEditId: null,
    sdDraft: null,
    profileMenuOpen: false
  };
  var audioRetry = 0;

  function $(id) { return document.getElementById(id); }
  function audioEl() { return $('au'); }

  /* ---------- 서버 통신 ---------- */
  async function post(path, body) {
    var res;
    try {
      res = await fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    } catch (e) { return { ok: false, code: 'network' }; }
    var data = null;
    try { data = await res.json(); } catch (e2) { data = null; }
    if (!data || typeof data !== 'object') return { ok: false, code: 'http' };
    if (!res.ok && data.ok !== false) return { ok: false, code: 'http' };
    return data;
  }
  async function api(path, body) {
    var data = await post(path, body);
    if (data.ok === false) {
      if (data.code === 'unauthorized' && state.token) sessionExpired();
      var err = new Error(data.code || 'fail');
      err.code = data.code || 'fail';
      throw err;
    }
    return data;
  }

  function setSaveState(s) {
    state.saveState = s;
    var chip = $('save-chip');
    if (!chip) return;
    chip.dataset.state = s === 'saving' ? 'saving' : (s === 'error' ? 'error' : 'saved');
    chip.textContent = s === 'saving' ? '저장 중…' : (s === 'error' ? '저장 실패' : '저장됨');
  }

  var saveChain = Promise.resolve();
  var saveWaiting = 0;
  var saveInFlight = 0;
  function snapshotS() {
    var h = state.P.hayul || emptyS();
    var out = { v: STATE_VER, profiles: { hayul: state.P.hayul, hamin: state.P.hamin || emptyHaminS() } };
    // 기존 클라이언트·기존 데이터 호환: 최상위 키는 하율 프로필과 같은 내용으로 맞춰 둔다
    ['done', 'mv', 'wrong', 'score', 'self', 'req', 'el', 'eng', 'plan', 'sched'].forEach(function (k) { out[k] = h[k]; });
    return JSON.parse(JSON.stringify(out));
  }
  function persist() {
    if (!state.token) return Promise.resolve();
    state.lastMutationAt = Date.now();
    saveWaiting++;
    setSaveState('saving');
    saveChain = saveChain.then(async function () {
      if (saveWaiting <= 0) return;
      saveWaiting = 0;
      saveInFlight++;
      try {
        await api('/api/data', { action: 'state_save', token: state.token, state: snapshotS() });
        if (saveWaiting === 0) setSaveState('saved');
      } catch (err) {
        if (err.code !== 'unauthorized') {
          setSaveState('error');
          toast('저장하지 못했어요. 잠시 후 다시 시도해 주세요.', 'err');
        }
      } finally {
        saveInFlight--;
      }
    });
    return saveChain;
  }

  function toast(msg, kind) {
    var el = $('toast');
    if (!el) return;
    el.textContent = msg;
    el.className = 'toast' + (kind === 'err' ? ' err' : '');
    el.hidden = false;
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.hidden = true; }, 3200);
  }
  var toastTimer = null;

  /* ---------- 시안 엔진: 오늘 할 일 만들기 ---------- */
  function base(d) {
    var S = state.S;
    var a = [];
    if (state.profile === 'hamin') {
      // 하민 프로필: 교육과정 자동 일정 없이 직접 추가한 할 일(S.todo)만 날짜별로
      (S.todo || []).forEach(function (it) {
        if (it && it.d === d) a.push({ id: d + '|td' + it.i, t: it.t, d: d });
      });
      return a;
    }
    var w = weekdayOf(d);
    var n = daysDiff(BOOK_BASE, d) + 1;
    if (n >= 1 && n <= BOOKS.length) {
      var b = BOOKS[n - 1];
      a.push(['e1', b + ' 집중듣기'], ['e2', b + ' 워크북']);
    }
    if (w && d >= SSEN[0].start && d <= SSEN[SSEN.length - 1].end) {
      var c = SSEN[0];
      for (var si = 0; si < SSEN.length; si++) if (d >= SSEN[si].start) c = SSEN[si];
      var k = 0;
      for (var t = c.start; t <= d; t = addDays(t, 1)) if (weekdayOf(t)) k++;
      if (k <= 35) a.push(['c', '쎈 연산 ' + c.name + ' ' + (2 * k - 1) + '~' + (2 * k) + '일차 (4쪽)']);
    }
    if (d >= STAGES[0].start && d <= '2028-04-08' && w) {
      var m = unit('수학', d);
      var low = Number(S.score[addDays(d, -w - 1)]) < 80;
      var km = function (s) { return '국어 · ' + unit('국어', d).name; };
      if (m.p > 4) {
        a.push(['m', '수학 · ' + m.name]);
        a.push(['k', km('국어')]);
        if (w % 2) a.push(['s', '과학 · ' + unit('과학', d).name]);
        else a.push(['h', '사회 · ' + unit('사회', d).name]);
      } else {
        if (w === 6) {
          a.push(['test', '수학 단원평가 · ' + m.name]);
        } else {
          a.push(['m', '수학 · ' + m.name + ' (개념 → 익힘책)']);
          if (w === 5 && m.star && !low && m.p < 4) a.push(['deep', '수학 심화 · ' + m.name]);
        }
        a.push(['k', '국어 · ' + unit('국어', d).name + (w === 6 ? ' (단원 문제)' : ' (소리 내어 읽고 3줄 요약)')]);
        if (w % 2) a.push(['s', '과학 · ' + unit('과학', d).name]);
        else a.push(['h', '사회 · ' + unit('사회', d).name]);
      }
      if (S.el) a.push(['x', S.el + ' (선택과목)']);
    }
    if (w === 1 && Number(S.score[addDays(d, -2)]) < 80) a.push(['re', '단원평가 오답 다시 풀기']);
    // 직접 추가한 할 일(todo) — 하율 프로필에서도 오늘 할 일 맨 아래에 함께 표시(v8)
    if (Array.isArray(S.todo)) {
      S.todo.forEach(function (it) {
        if (it && it.d === d) a.push(['td' + it.i, it.t]);
      });
    }
    return a.map(function (p) { return { id: d + '|' + p[0], t: p[1], d: d }; });
  }

  function tasks(d) {
    var S = state.S;
    var a = base(d).filter(function (x) { return !S.mv[x.id]; });
    var id, x;
    for (id in S.mv) {
      if (S.mv[id] === d) {
        x = base(id.split('|')[0]).find(function (y) { return y.id === id; });
        if (x) a.push(x);
      }
    }
    for (var qi = 0; qi < S.wrong.length; qi++) {
      var q = S.wrong[qi];
      [3, 7].forEach(function (n) {
        if (addDays(q.d, n) === d) a.push({ id: d + '|r' + q.i + n, t: '오답 복습: ' + q.s + ' ' + q.memo });
      });
    }
    if (S.plan) {
      for (var pn in S.plan) {
        if (S.plan[pn] === d) {
          a.push({ id: 'mth|' + pn + '|e1', t: 'Magic Tree House ' + pn + '권 집중듣기' });
          a.push({ id: 'mth|' + pn + '|e2', t: 'Magic Tree House ' + pn + '권 워크북' });
        }
      }
    }
    return a;
  }

  function full(d) {
    var a = tasks(d);
    return a.length > 0 && a.every(function (x) { return !!state.S.done[x.id]; });
  }

  /* ---------- 외부 일정 (오늘 할 일과 분리된 S.sched) ---------- */
  function nowHM() {
    return new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(11, 16);
  }
  function hmPlus(s, min) {
    var p = String(s || '00:00').split(':');
    var t = Math.min(23 * 60 + 59, Number(p[0]) * 60 + Number(p[1]) + min);
    return pad2(Math.floor(t / 60)) + ':' + pad2(t % 60);
  }
  function cmpSched(a, b) {
    return String(a.start).localeCompare(String(b.start)) ||
      String(a.end || '99:99').localeCompare(String(b.end || '99:99')) ||
      String(a.name).localeCompare(String(b.name), 'ko');
  }
  function schedOn(d) {
    var w = weekdayOf(d);
    return (state.S.sched || []).filter(function (x) {
      return x.kind === 'weekly' ? x.days.indexOf(w) >= 0 : x.date === d;
    }).sort(cmpSched);
  }
  function schedStatus(x, now) {
    var end = x.end || hmPlus(x.start, 60);
    if (now >= x.start && now < end) return 'now';
    if (now < x.start) return 'next';
    return 'past';
  }
  function schedTime(x) { return x.end ? x.start + ' – ' + x.end : x.start; }
  function schedWhen(x) {
    if (x.kind === 'weekly') return '매주 ' + SD_DAYS.filter(function (w) { return x.days.indexOf(w) >= 0; }).map(function (w) { return WD[w]; }).join('·');
    return nice(x.date) + ' 한 번';
  }
  function schedWeekdayIndex(w) { return SD_DAYS.indexOf(w); }
  function schedOccursOnWeekday(x, w) {
    return x.kind === 'weekly' ? x.days.indexOf(w) >= 0 : weekdayOf(x.date) === w;
  }
  /* v8: 주간 시간표·달력·내일 일정에서 쓰는 짧은 날짜 표기(예: 12/24(목))와 주간 범위 */
  function mdWd(d) { var p = parseYMD(d); return p.m + '/' + p.d + '(' + WD[weekdayOf(d)] + ')'; }
  function weekMonOf(d) { return addDays(d, -((weekdayOf(d) + 6) % 7)); }
  function schedWeekDays(offset) {
    var mon = addDays(weekMonOf(todayKST()), (Number(offset) || 0) * 7);
    return [0, 1, 2, 3, 4, 5, 6].map(function (i) { return addDays(mon, i); });
  }
  function schedRepeatText(x) {
    return '매주 ' + SD_DAYS.filter(function (w) { return x.days.indexOf(w) >= 0; }).map(function (w) { return WD[w]; }).join('·');
  }
  function blankSchedDraft() {
    return { name: '', kind: 'weekly', days: [], date: todayKST(), start: '', end: '', memo: '' };
  }
  function schedDraftFrom(x) {
    return { name: x.name, kind: x.kind, days: (x.days || []).slice(), date: x.date || todayKST(), start: x.start, end: x.end || '', memo: x.memo || '' };
  }
  function syncSchedDraft() {
    var f = $('sd-form');
    if (!f) return;
    var d = state.sdDraft || {};
    var n = $('sd-name'), k = $('sd-kind'), dt = $('sd-date'), st = $('sd-start'), en = $('sd-end'), me = $('sd-memo');
    if (n) d.name = n.value.slice(0, 40);
    if (k) d.kind = k.value === 'date' ? 'date' : 'weekly';
    if (dt) d.date = dt.value;
    if (st) d.start = st.value;
    if (en) d.end = en.value;
    if (me) d.memo = me.value.slice(0, 60);
    if (!Array.isArray(d.days)) d.days = [];
    state.sdDraft = d;
  }
  function syncBodyLock() {
    document.body.style.overflow = (state.modal || state.sdOpen) ? 'hidden' : '';
  }

  /* ---------- 렌더 조각 ---------- */
  function itemHtml(x, late) {
    var on = !!state.S.done[x.id];
    return '<button type="button" class="task ' + (on ? 'on' : '') + ' ' + (late ? 'late' : '') + '" data-do="' + esc(x.id) + '" aria-pressed="' + on + '">' +
      '<i aria-hidden="true">' + (on ? '✓' : '') + '</i>' +
      '<span>' + esc(x.t) + (late ? '<br><small>' + esc(nice(late)) + '에 남은 것</small>' : '') + '</span></button>';
  }
  function askBtn(x) {
    if (!x.d) return '';
    var asked = !!state.S.req[x.id];
    return '<button type="button" data-ask="' + esc(x.id) + '">' + (asked ? '조정 요청함 ✓' : '일정 조정') + '</button>';
  }
  function playBtnForTask(x) {
    if (!/\|e1$/.test(x.id)) return '';
    var title = x.t.replace(' 집중듣기', '');
    var id = dayIdForTitle(title);
    return id ? '<button type="button" data-play="' + esc(id) + '">▶ 듣기</button>' : '';
  }
  function line(x, late) {
    var del = /\|td/.test(x.id) ? '<button type="button" class="task-del" data-tdel="' + esc(x.id) + '" aria-label="할 일 지우기">✕</button>' : '';
    return '<div class="line">' + itemHtml(x, late) + playBtnForTask(x) + askBtn(x) + del + '</div>';
  }
  function mp3Row(dayId, title) {
    if (state.uploading && state.uploadDay === dayId) {
      return '<div class="row" style="margin:2px 0 6px"><small>MP3를 올리는 중이에요…</small></div>';
    }
    if (state.audio[dayId]) {
      return '<div class="row" style="margin:2px 0 6px">' +
        '<button type="button" data-play="' + esc(dayId) + '">▶ 듣기</button>' +
        '<button type="button" data-up="' + esc(dayId) + '" style="font-size:13px">파일 바꾸기</button>' +
        '<button type="button" data-del="' + esc(dayId) + '" style="font-size:13px;color:var(--late)">삭제</button></div>';
    }
    return '<div class="row" style="margin:2px 0 6px"><button type="button" data-up="' + esc(dayId) + '" style="font-size:14px">MP3 올리기</button></div>';
  }

  function cal(week) {
    var T = todayKST();
    var sel = state.sel;
    var month = state.month;
    var f = parseYMD(month + '-01');
    var mon = addDays(sel, -((weekdayOf(sel) + 6) % 7));
    var days;
    if (week) days = [0, 1, 2, 3, 4, 5, 6].map(function (i) { return addDays(mon, i); });
    else days = Array.from({ length: daysInMonth(f.y, f.m) }, function (_, i) { return month + '-' + pad2(i + 1); });
    var title = week ? nice(days[0]).split(' (')[0] + ' 주' : f.y + '년 ' + f.m + '월';
    var labels = week
      ? days.map(function (d) { return '<small>' + WD[weekdayOf(d)] + '</small>'; }).join('')
      : WD.map(function (w) { return '<small>' + w + '</small>'; }).join('') + '<span></span>'.repeat(weekdayOf(days[0]));
    var cells = days.map(function (d) {
      var isFull = full(d);
      var undone = d <= T && tasks(d).some(function (x) { return !state.S.done[x.id]; });
      var hasSched = schedOn(d).length > 0;
      var dots = (undone || hasSched)
        ? '<span class="cal-dots" aria-hidden="true">' +
            (undone ? '<span class="dot mark undone" data-cal-dot="task"></span>' : '') +
            (hasSched ? '<span class="dot mark sched" data-cal-dot="sched"></span>' : '') +
          '</span>'
        : '';
      return '<button type="button" class="' + (d === sel ? 'sel' : '') + '" data-day="' + d + '" aria-label="' + esc(nice(d)) + '" aria-pressed="' + (d === sel) + '">' +
        (isFull ? '✅' : parseYMD(d).d) + dots + '</button>';
    }).join('');
    return '<div class="head">' +
      '<button type="button" class="ar" data-mo="-1" aria-label="이전">◀</button>' +
      '<h2>' + esc(title) + '</h2>' +
      '<button type="button" class="ar" data-mo="1" aria-label="다음">▶</button>' +
      '</div><div class="grid cal">' + labels + cells + '</div>';
  }

  /* ---------- 오늘 탭 ---------- */
  function todoAddFormHtml(withTitle) {
    return '<div class="todo-add-box" data-todo-add>' +
      (withTitle ? '<h3 class="todo-add-title">＋ 직접 할 일 추가</h3>' : '') +
      '<form class="todo-add" id="todo-add-form" novalidate>' +
      '<input id="todo-text" type="text" maxlength="80" autocomplete="off" placeholder="할 일을 적어 주세요 (예: 수학 문제집 10쪽)" aria-label="할 일">' +
      '<button type="submit" id="todo-add-btn">추가</button></form>' +
      '<small>고른 날짜(' + esc(nice(state.sel)) + ') 할 일에 추가돼요.</small></div>';
  }

  function renderToday() {
    var T = todayKST();
    var sel = state.sel;
    var isHamin = state.profile === 'hamin';
    var late = '';
    if (sel === T) {
      for (var n = 14; n >= 1; n--) {
        var d = addDays(T, -n);
        if (!isHamin && d < '2026-12-22') continue;
        tasks(d).forEach(function (x) {
          if (!state.S.done[x.id] || state.kept[x.id]) late += line(x, d);
        });
      }
    }
    var a = tasks(sel);
    return '<div class="row">' +
      ['주', '월'].map(function (v) {
        return '<button type="button" class="' + (v === state.view ? 'sel' : '') + '" data-view="' + v + '">' + v + '간 보기</button>';
      }).join('') + '</div>' +
      cal(state.view === '주') +
      '<h1>' + (sel === T ? (full(T) ? '오늘 끝! 🌱' : '오늘 할 일') : esc(nice(sel))) + '</h1>' +
      (sel === T ? '<small>' + esc(nice(T)) + '</small>' : '') +
      (a.map(function (x) { return line(x); }).join('') || '<p class="empty">' + (isHamin ? '할 일이 없어요. 아래에서 추가해 보세요.' : '쉬는 날이에요.') + '</p>') +
      todoAddFormHtml(!isHamin) +
      (late ? '<h2>밀린 것</h2>' + late : '') +
      (isHamin
        ? '<p class="profile-note" data-profile-note>하민 프로필은 하율 프로필과 계획·일정·오답이 섞이지 않아요.</p>'
        : '<p class="cur-note" data-curriculum-note>' + esc(C.CURRICULUM_NOTE) + '</p>');
  }

  /* ---------- 과목 탭 ---------- */
  function subjectTabs() {
    return '<h1>과목</h1><div class="row">' +
      ['영어', '수학', '국어', '과학', '사회'].map(function (s) {
        return '<button type="button" class="' + (s === state.subj ? 'sel' : '') + '" data-s="' + s + '" aria-pressed="' + (s === state.subj) + '">' + s + '</button>';
      }).join('') + '</div>';
  }

  function renderSubjects() {
    if (state.profile === 'hamin') return renderHaminSubjects();
    if (state.subj === '영어') return renderEnglish();
    var p = state.st == null ? stageIndex(todayKST()) : state.st;
    if (p < 0 || p > 5) p = 0;
    var l = unitsOf(state.subj, p);
    var rows = l.map(function (u, i) {
      var id = 'u|' + state.subj + '|' + p + '|' + i;
      var k = unitScoreKey(state.subj, p, i);
      var done = !!state.S.done[id];
      var self = state.S.self[id] || '';
      var sc = state.S.score[k];
      return '<button type="button" class="task ' + (done ? 'on' : '') + '" data-do="' + esc(id) + '" aria-pressed="' + done + '">' +
          '<i aria-hidden="true">' + (done ? '✓' : '') + '</i><span>' + (i + 1) + '. ' + esc(u.name) + (u.star ? ' ★' : '') + '</span></button>' +
        '<div class="row">' +
          '<select data-self="' + esc(id) + '" aria-label="' + esc(u.name) + ' 자가평가">' +
            '<option value="">자가평가</option>' +
            SELF_OPTS.map(function (v) { return '<option' + (self === v ? ' selected' : '') + '>' + v + '</option>'; }).join('') +
          '</select>' +
          '<input type="number" min="0" max="100" inputmode="numeric" style="width:110px" placeholder="점수" data-score="' + esc(k) + '" value="' + (sc == null ? '' : esc(sc)) + '" aria-label="' + esc(u.name) + ' 점수">' +
        '</div>';
    }).join('');
    return subjectTabs() +
      '<p><select id="st" aria-label="단계">' + STAGES.map(function (x, i) {
        return '<option value="' + i + '"' + (i === p ? ' selected' : '') + '>' + esc(x.name) + '</option>';
      }).join('') + '</select></p>' +
      '<small>★ 핵심 단원 (수학은 금요일에 심화 문제가 더해져요)</small>' + rows;
  }

  function renderHaminSubjects() {
    var subjs = ['수학', '국어', '과학', '사회', '영어'];
    if (subjs.indexOf(state.subj) < 0) state.subj = '수학';
    if (!state.S.subj || typeof state.S.subj !== 'object') state.S.subj = {};
    var list = Array.isArray(state.S.subj[state.subj]) ? state.S.subj[state.subj] : [];
    var rows = list.map(function (x) {
      var id = 'hsubj|' + x.i;
      var on = !!state.S.done[id];
      return '<div class="line">' +
        '<button type="button" class="task ' + (on ? 'on' : '') + '" data-do="' + esc(id) + '" aria-pressed="' + on + '"><i aria-hidden="true">' + (on ? '✓' : '') + '</i><span>' + esc(x.t) + '</span></button>' +
        '<button type="button" class="task-del" data-hsubj-del="' + esc(id) + '" aria-label="계획 지우기">✕</button></div>';
    }).join('');
    return '<h1>과목</h1><div class="row">' +
      subjs.map(function (s) {
        return '<button type="button" class="' + (s === state.subj ? 'sel' : '') + '" data-s="' + s + '" aria-pressed="' + (s === state.subj) + '">' + s + '</button>';
      }).join('') + '</div>' +
      '<p class="empty">하민 프로필은 하율의 검정고시 교육과정과 섞이지 않도록 따로 저장돼요. 과목을 골라 교재·분량을 직접 넣고 체크해 보세요.</p>' +
      '<h2>' + esc(state.subj) + '</h2>' +
      '<form class="todo-add" id="hsubj-add-form" novalidate>' +
        '<input id="hsubj-text" type="text" maxlength="120" autocomplete="off" placeholder="교재나 분량 적기" aria-label="교재나 분량">' +
        '<button type="submit" id="hsubj-add-btn">넣기</button></form>' +
      (rows || '<p class="empty">아직 넣은 계획이 없어요.</p>');
  }

  function renderEnglish() {
    var head = subjectTabs() + '<p class="row sub">' +
      ES_UBS.map(function (c) {
        return '<button type="button" class="' + (c === state.esub ? 'sel' : '') + '" data-es="' + c + '" aria-pressed="' + (c === state.esub) + '">' + c + '</button>';
      }).join('') + '</p>';

    if (state.esub !== '원서') {
      var list = (state.S.eng && state.S.eng[state.esub]) || [];
      return head + '<h2>' + esc(state.esub) + '</h2>' +
        '<div class="row"><input id="en" placeholder="교재나 분량 적기" aria-label="교재나 분량" maxlength="120"> <button type="button" data-eadd>넣기</button></div>' +
        (list.map(function (x) {
          var id = 'eng|' + x.i;
          var on = !!state.S.done[id];
          return '<button type="button" class="task ' + (on ? 'on' : '') + '" data-do="' + esc(id) + '" aria-pressed="' + on + '"><i aria-hidden="true">' + (on ? '✓' : '') + '</i><span>' + esc(x.t) + '</span></button>';
        }).join('') || '<p class="empty">아직 넣은 계획이 없어요.</p>');
    }

    var SR = [['nate', 'Nate the Great', 0, 8], ['mth', 'Magic Tree House', 8, 3]];
    var x = SR.filter(function (r) { return r[0] === state.ser; })[0];
    if (!x) {
      return head + '<h2>원서</h2>' + SR.map(function (r) {
        var id = 'set|' + r[0];
        var on = !!state.S.done[id];
        return '<div class="line">' +
          '<button type="button" class="task ' + (on ? 'on' : '') + '" data-do="' + id + '" aria-pressed="' + on + '"><i aria-hidden="true">' + (on ? '✓' : '') + '</i><span>[완독]</span></button>' +
          '<button type="button" data-series="' + r[0] + '" style="flex:2;padding:16px;text-align:left">' + esc(r[1]) + ' <small>' + (r[0] === 'nate' ? '8권' : '1~40권') + '</small> ›</button>' +
          '</div>';
      }).join('');
    }

    var html = head + '<div class="row"><button type="button" data-series="">‹ 원서</button></div>' +
      '<h2>' + esc(x[1]) + '</h2>' +
      '<small>날짜를 고르고 ‘저장’을 누르면 달력에 반영돼요.</small>';
    for (var n = 0; n < x[3]; n++) {
      var idx = x[2] + n;
      var b = BOOKS[idx];
      var d = bookDate(idx);
      var cur = state.S.mv[d + '|e1'] || d;
      var dayId = bookDayId(idx);
      html += '<div class="book-row" data-book="' + esc(b) + '">' +
        '<p>' + esc(b) + '</p>' + mp3Row(dayId, b) +
        '<small>' + esc(nice(cur)) + (state.S.done[d + '|e1'] ? ' · 듣기 ✓' : '') + (state.S.done[d + '|e2'] ? ' · 워크북 ✓' : '') + '</small><br>' +
        '<label><input type="date" value="' + esc(cur) + '" data-plan-input="' + d + '" aria-label="' + esc(b) + ' 날짜"></label> ' +
        '<button type="button" data-plan="' + d + '">저장</button></div>';
    }
    if (state.ser === 'mth') {
      for (var m = 4; m <= 40; m++) {
        var title = 'Magic Tree House ' + m + '권';
        var cur2 = (state.S.plan && state.S.plan[m]) || '';
        html += '<div class="book-row" data-book="' + esc(title) + '">' +
          '<p>' + esc(title) + '</p>' + mp3Row(mthDayId(m), title) +
          '<small>' + (cur2 ? esc(nice(cur2)) : '날짜 없음') + (state.S.done['mth|' + m + '|e1'] ? ' · 듣기 ✓' : '') + (state.S.done['mth|' + m + '|e2'] ? ' · 워크북 ✓' : '') + '</small><br>' +
          '<label><input type="date" value="' + esc(cur2) + '" data-mth-input="' + m + '" aria-label="' + esc(title) + ' 날짜"></label> ' +
          '<button type="button" data-mth="' + m + '">저장</button></div>';
      }
    }
    return html;
  }

  /* ---------- 오답 탭 ---------- */
  function renderWrong() {
    var S = state.S;
    var subjs = ['수학', '국어', '과학', '사회', '영어'].concat(S.el ? [S.el] : []);
    var html = '<h1>오답</h1>' +
      '<div class="row">' +
        '<select id="ws" aria-label="과목">' + subjs.map(function (s) { return '<option>' + esc(s) + '</option>'; }).join('') + '</select>' +
        '<select id="wr" aria-label="이유">' + WRONG_REASONS.map(function (r) { return '<option>' + r + '</option>'; }).join('') + '</select>' +
      '</div>' +
      '<p class="row" style="flex-wrap:nowrap"><input id="wm" placeholder="교재 쪽수, 문제 번호" style="flex:1;min-width:0" aria-label="교재 쪽수, 문제 번호" maxlength="140"> <button type="button" data-add>오답 넣기</button></p>' +
      '<small>넣은 지 3일, 7일 뒤에 ‘오늘 할 일’에 나와요.</small>';
    html += S.wrong.slice().reverse().map(function (q) {
      return '<div class="wrong-item" data-wrong="' + esc(q.i) + '">' +
        '<div class="wi-main"><p>' + esc(q.s) + ' ' + esc(q.memo) + '</p><small>' + esc(nice(q.d)) + ', ' + esc(q.r) + '</small></div>' +
        '<button type="button" class="wrong-del" data-wdel="' + esc(q.i) + '">지우기</button></div>';
    }).join('');
    return html;
  }

  /* ---------- 부모 탭 ---------- */
  function requestsHtml() {
    var S = state.S;
    return Object.keys(S.req || {}).map(function (id) {
      var x = base(id.split('|')[0]).find(function (y) { return y.id === id; });
      if (!x) return '';
      return '<div class="req" data-req="' + esc(id) + '">' +
        '<p><b><span class="dot"></span>일정 조정 요청</b><br>' + esc(nice(S.mv[id] || x.d)) + ' ' + esc(x.t) + '</p>' +
        '<label><small>새 날짜</small> <input type="date" value="' + esc(S.mv[id] || '') + '" data-req-date="' + esc(id) + '" aria-label="새 날짜"></label> ' +
        '<button type="button" data-move="' + esc(id) + '">옮기기</button> ' +
        '<button type="button" data-keep="' + esc(id) + '">그대로 하기</button></div>';
    }).join('');
  }

  function renderParent() {
    var S = state.S;
    var sel = state.sel;
    var html = '<h1>부모</h1>' + requestsHtml() + cal(false) + '<h2>' + esc(nice(sel)) + '</h2>';
    var list = tasks(sel);
    if (!list.length) {
      html += '<p class="empty">할 일이 없어요.</p>';
    } else {
      html += list.map(function (x) {
        if (!x.d) return itemHtml(x);
        var moved = S.mv[x.id] || '';
        return itemHtml(x) + '<div class="row" style="margin:-2px 0 10px 4px">' +
          '<label><small>다른 날로 옮기기</small> <input type="date" value="' + esc(moved) + '" data-parent-date="' + esc(x.id) + '" aria-label="' + esc(x.t) + ' 옮길 날짜"></label> ' +
          '<button type="button" data-move="' + esc(x.id) + '">옮기기</button>' +
          (moved ? ' <button type="button" data-back="' + esc(x.id) + '">원래 날짜로</button>' : '') +
          '</div>';
      }).join('');
    }
    if (weekdayOf(sel) === 6) {
      html += '<p>단원평가 점수 <input type="number" min="0" max="100" inputmode="numeric" id="sc" style="width:110px" value="' + (S.score[sel] == null ? '' : esc(S.score[sel])) + '" aria-label="단원평가 점수"><br>' +
        '<small>80점 미만이면 월요일에 오답 풀이가 생겨요.</small></p>';
    }
    html += '<h2>선택과목</h2><select id="el" aria-label="선택과목"><option value="">아직 안 정함</option>' +
      ELECTIVES.map(function (s) { return '<option' + (s === S.el ? ' selected' : '') + '>' + s + '</option>'; }).join('') + '</select>';
    html += pinMgmtHtml();
    return html;
  }

  /* ---------- 부모 탭: PIN 관리 · 가족 계정 비밀번호 변경 ---------- */
  function pinMgmtHtml() {
    var profRows = PROFILES.map(function (p) {
      var on = !!state.pins[p];
      var lab = PROFILE_LABEL[p];
      return '<div class="pin-box" data-pin-box="' + p + '">' +
        '<h3>' + esc(lab) + ' 프로필 PIN <span class="pin-state ' + (on ? 'on' : '') + '" data-pin-state="' + p + '">' + (on ? '설정됨' : '없음') + '</span></h3>' +
        '<form data-child-form="' + p + '" novalidate>' +
          '<div class="field"><label for="ch-' + p + '-1">새 PIN 4자리</label><input id="ch-' + p + '-1" data-pin="1" type="password" inputmode="numeric" autocomplete="off" maxlength="4" placeholder="4자리 숫자"></div>' +
          '<div class="field"><label for="ch-' + p + '-2">한 번 더</label><input id="ch-' + p + '-2" data-pin="1" type="password" inputmode="numeric" autocomplete="off" maxlength="4" placeholder="다시 입력"></div>' +
          '<div class="row">' +
            '<button type="submit" class="btn small" data-act="child-pin-set">' + (on ? 'PIN 바꾸기' : 'PIN 설정') + '</button>' +
            (on ? '<button type="button" class="btn ghost small" data-act="child-pin-remove" data-cp="' + p + '">PIN 해제</button>' : '') +
          '</div>' +
          '<div class="form-msg" id="ch-' + p + '-msg"></div>' +
        '</form></div>';
    }).join('');
    return '<h2 id="pin-mgmt">🔐 PIN 관리</h2>' +
      '<div class="pin-box" data-pin-box="parent">' +
        '<h3>부모 PIN 바꾸기</h3>' +
        '<form id="pin-parent-change-form" novalidate>' +
          '<div class="field"><label for="pp-cur">현재 부모 PIN</label><input id="pp-cur" data-pin="1" type="password" inputmode="numeric" autocomplete="off" maxlength="4" placeholder="현재 4자리 PIN"></div>' +
          '<div class="field"><label for="pp-new">새 부모 PIN 4자리</label><input id="pp-new" data-pin="1" type="password" inputmode="numeric" autocomplete="off" maxlength="4" placeholder="새 4자리 PIN"></div>' +
          '<div class="field"><label for="pp-new2">새 부모 PIN 한 번 더</label><input id="pp-new2" data-pin="1" type="password" inputmode="numeric" autocomplete="off" maxlength="4" placeholder="새 PIN 한 번 더"></div>' +
          '<div class="row"><button type="submit" id="pp-submit" class="btn small">부모 PIN 바꾸기</button></div>' +
          '<div class="form-msg" id="pp-msg"></div>' +
        '</form>' +
      '</div>' + profRows +
      '<h2 id="pw-change">🔑 가족 계정 비밀번호 변경</h2>' +
      '<div class="pin-box" data-pw-box>' +
        '<form id="pw-change-form" novalidate>' +
          '<div class="field"><label for="pw-cur">현재 비밀번호</label><input id="pw-cur" type="password" autocomplete="current-password" maxlength="100"></div>' +
          '<div class="field"><label for="pw-new">새 비밀번호 (4자 이상)</label><input id="pw-new" type="password" autocomplete="new-password" maxlength="100"></div>' +
          '<div class="field"><label for="pw-new2">새 비밀번호 한 번 더</label><input id="pw-new2" type="password" autocomplete="new-password" maxlength="100"></div>' +
          '<div class="row"><button type="submit" id="pw-change-submit" class="btn small">비밀번호 변경</button></div>' +
          '<div class="form-msg" id="pw-msg"></div>' +
        '</form>' +
      '</div>';
  }

  /* ---------- 일정 드로어 ---------- */
  function schedFormHtml() {
    var d = state.sdDraft || blankSchedDraft();
    var editing = !!state.sdEditId;
    var isDate = d.kind === 'date';
    return '<form class="sd-form" id="sd-form" novalidate>' +
      (editing ? '<p class="sd-form-title">일정 수정</p>' : '') +
      '<div class="sd-field"><label for="sd-name">이름 <b>(필수)</b></label>' +
        '<input id="sd-name" type="text" maxlength="40" autocomplete="off" placeholder="예: 피아노, 병원, 독서모임" value="' + esc(d.name) + '"></div>' +
      '<div class="sd-field"><label for="sd-kind">반복 유형</label>' +
        '<select id="sd-kind"><option value="weekly"' + (!isDate ? ' selected' : '') + '>매주 반복</option><option value="date"' + (isDate ? ' selected' : '') + '>특정 날짜</option></select></div>' +
      '<div class="sd-field sd-weekly"' + (isDate ? ' hidden' : '') + '><label>요일 <b>(여러 개 선택)</b></label>' +
        '<div class="sd-days" role="group" aria-label="반복 요일">' +
          SD_DAYS.map(function (w) {
            var on = (d.days || []).indexOf(w) >= 0;
            return '<button type="button" class="sd-day' + (on ? ' sel' : '') + '" data-sd-day="' + w + '" aria-pressed="' + on + '" aria-label="' + WD[w] + '요일">' + WD[w] + '</button>';
          }).join('') +
        '</div></div>' +
      '<div class="sd-field sd-date"' + (!isDate ? ' hidden' : '') + '><label for="sd-date">날짜</label>' +
        '<input id="sd-date" type="date" value="' + esc(d.date || '') + '"></div>' +
      '<div class="sd-field"><label>시간 <b>(시작 필수)</b></label>' +
        '<div class="sd-times">' +
          '<label><small>시작</small><input id="sd-start" type="time" value="' + esc(d.start || '') + '"></label>' +
          '<label><small>종료 <span class="opt">(선택)</span></small><input id="sd-end" type="time" value="' + esc(d.end || '') + '"></label>' +
        '</div></div>' +
      '<div class="sd-field"><label for="sd-memo">메모 · 장소 <span class="opt">(선택)</span></label>' +
        '<input id="sd-memo" type="text" maxlength="60" placeholder="예: 빛가람동 상가 2층" value="' + esc(d.memo) + '"></div>' +
      '<div class="sd-form-actions">' +
        '<button type="submit" class="sd-save">' + (editing ? '수정 저장' : '일정 저장') + '</button>' +
        '<button type="button" class="sd-cancel" data-sd-cancel>취소</button>' +
      '</div></form>';
  }

  function schedItemHtml(x) {
    var editing = state.sdEditId === x.id;
    var isDate = x.kind === 'date';
    var sub = isDate
      ? (x.memo ? esc(x.memo) : '')
      : esc(schedRepeatText(x)) + (x.memo ? ' · ' + esc(x.memo) : '');
    return '<div class="sd-item' + (editing ? ' editing' : '') + (isDate ? ' is-date' : '') + '" data-sched-item="' + esc(x.id) + '" data-sched-kind="' + (isDate ? 'date' : 'weekly') + '">' +
      '<div class="sd-item-time">' + esc(x.start) + (x.end ? '<small>~ ' + esc(x.end) + '</small>' : '') + '</div>' +
      '<div class="sd-item-main"><p class="sd-name">' + esc(x.name) + (isDate ? '<span class="sd-badge date">특정</span>' : '') + '</p>' + (sub ? '<small>' + sub + '</small>' : '') + '</div>' +
      '<div class="sd-item-acts">' +
        '<button type="button" data-sd-edit="' + esc(x.id) + '" aria-label="' + esc(x.name) + ' 수정">수정</button>' +
        '<button type="button" class="sd-del" data-sd-del="' + esc(x.id) + '" aria-label="' + esc(x.name) + ' 삭제">삭제</button>' +
      '</div></div>';
  }

  function renderSchedDrawer(keepScroll) {
    var body = $('sd-body');
    if (!body) return;
    var top = body.scrollTop;
    var all = state.S.sched || [];
    var T = todayKST();
    var now = nowHM();
    var todayItems = schedOn(T);
    var nowItem = null, nextItem = null;
    todayItems.forEach(function (x) {
      var st = schedStatus(x, now);
      if (st === 'now' && !nowItem) nowItem = x;
      if (st === 'next' && !nextItem) nextItem = x;
    });

    var nowHtml = '';
    if (nowItem) nowHtml += '<div class="sd-nowline"><span class="sd-pill now">지금</span><b>' + esc(nowItem.name) + '</b><span>' + esc(schedTime(nowItem)) + '</span></div>';
    if (nextItem) nowHtml += '<div class="sd-nowline"><span class="sd-pill next">다음</span><b>' + esc(nextItem.name) + '</b><span>' + esc(schedTime(nextItem)) + '</span></div>';
    if (!nowHtml && todayItems.length) nowHtml = '<div class="sd-nowline"><span class="sd-pill past">끝</span><span>오늘 일정은 모두 지났어요.</span></div>';

    var todayHtml = todayItems.length ? todayItems.map(function (x) {
      var st = schedStatus(x, now);
      var isNext = st === 'next' && x === nextItem;
      var badge = st === 'now' ? '<span class="sd-pill now">지금</span>' : (isNext ? '<span class="sd-pill next">다음</span>' : '');
      return '<div class="sd-trow ' + st + '" data-sd-today="' + esc(x.id) + '">' +
        '<span class="sd-ttime">' + esc(x.start) + (x.end ? '<small>~ ' + esc(x.end) + '</small>' : '') + '</span>' +
        '<div class="sd-tmain"><p>' + esc(x.name) + '</p>' + (x.memo ? '<small>' + esc(x.memo) + '</small>' : '') + '</div>' +
        badge + '</div>';
    }).join('') : '<p class="sd-today-empty">오늘은 예정된 일정이 없어요.</p>';

    var html = '<div class="sd-today-card" data-sd-todaycard>' +
      '<div class="sd-today-head"><h3>오늘의 스케줄</h3><small>' + esc(nice(T)) + '</small></div>' +
      (nowHtml ? '<div class="sd-nowbar">' + nowHtml + '</div>' : '') +
      '<div class="sd-today-list">' + todayHtml + '</div></div>';

    /* v8: 오늘 카드 아래에 작고 조밀한 '내일' 일정 — 매주 반복 + 특정 날짜 모두 시간순 */
    var TM = addDays(T, 1);
    var tmItems = schedOn(TM);
    var tmHtml = tmItems.length
      ? '<div class="sd-tmrw-list">' + tmItems.map(function (x) {
          return '<div class="sd-tmwrow" data-sd-tomorrow-item="' + esc(x.id) + '">' +
            '<span class="sd-tmwtime">' + esc(x.start) + (x.end ? '–' + esc(x.end) : '') + '</span>' +
            '<span class="sd-tmwname">' + esc(x.name) + (x.kind === 'date' ? '<span class="sd-badge date">특정</span>' : '') + '</span></div>';
        }).join('') + '</div>'
      : '<p class="sd-tmrw-empty">예정된 일정이 없어요.</p>';
    html += '<div class="sd-tmrw-card" data-sd-tomorrow aria-label="내일 일정">' +
      '<h3 class="sd-tmrw-title">내일 · <span>' + esc(mdWd(TM)) + '</span></h3>' + tmHtml + '</div>';

    var formOpen = state.sdFormOpen || !!state.sdEditId;
    var addLabel = state.sdEditId ? '＋ 새 일정 추가' : (state.sdFormOpen ? '− 일정 추가 닫기' : '＋ 일정 추가');
    html += '<button type="button" class="sd-addbtn' + (formOpen && !state.sdEditId ? ' on' : '') + '" data-sd-add aria-expanded="' + formOpen + '">' + addLabel + '</button>';
    if (formOpen) {
      if (!state.sdDraft) state.sdDraft = blankSchedDraft();
      html += schedFormHtml();
    }

    /* v8: 주간 시간표 — 이번 주(또는 이동한 주)의 월~일 날짜를 함께 보여 주고,
       매주 반복 일정과 그 날짜의 특정 날짜 일정을 한 줄에 시간순으로 섮는다. */
    var wkOff = Number(state.sdWeek) || 0;
    var wkDays = schedWeekDays(wkOff);
    var counts = {};
    var weekTotal = 0;
    wkDays.forEach(function (d) {
      var n = schedOn(d).length;
      counts[weekdayOf(d)] = n;
      weekTotal += n;
    });
    var flt = state.sdFilter;
    var fltAll = flt === 'all';
    var fltDays = fltAll ? wkDays : wkDays.filter(function (d) { return String(weekdayOf(d)) === String(flt); });
    var wA = parseYMD(wkDays[0]), wB = parseYMD(wkDays[6]);
    var wkLabel = wA.m + '/' + wA.d + ' – ' + wB.m + '/' + wB.d;
    html += '<h3 class="sd-sec-title">주간 시간표</h3>' +
      '<div class="sd-weeknav">' +
        '<button type="button" class="sd-weekbtn" data-sd-week="-1" aria-label="이전 주">◀</button>' +
        '<div class="sd-weeklabel"><b>' + esc(wkLabel) + '</b>' +
          (wkOff === 0 ? '<small>이번 주</small>' : '<button type="button" class="sd-weeknow" data-sd-week="0">이번 주로</button>') +
        '</div>' +
        '<button type="button" class="sd-weekbtn" data-sd-week="1" aria-label="다음 주">▶</button>' +
      '</div>' +
      '<div class="sd-chips" role="group" aria-label="요일 고르기">' +
        '<button type="button" class="sd-chip' + (fltAll ? ' sel' : '') + '" data-sd-filter="all" aria-pressed="' + fltAll + '">전체<small>' + weekTotal + '</small></button>' +
        SD_DAYS.map(function (w) {
          return '<button type="button" class="sd-chip' + (String(flt) === String(w) ? ' sel' : '') + '" data-sd-filter="' + w + '" aria-pressed="' + (String(flt) === String(w)) + '" aria-label="' + WD[w] + '요일 일정">' + WD[w] + '<small>' + (counts[w] || 0) + '</small></button>';
        }).join('') +
      '</div>';

    var groupsHtml = fltDays.map(function (d) {
      var items = schedOn(d);
      var isToday = d === T, isTmrw = d === TM;
      var tag = isToday ? '<span class="sd-daytag today">오늘</span>' : (isTmrw ? '<span class="sd-daytag">내일</span>' : '');
      var head = '<div class="sd-dayhead"><b>' + esc(mdWd(d)) + '</b>' + tag +
        '<small>' + (items.length ? items.length + '개' : '') + '</small></div>';
      if (!items.length) {
        return '<section class="sd-daygroup empty" data-sd-daygroup="' + d + '" aria-label="' + esc(nice(d)) + '">' + head +
          (fltAll ? '' : '<p class="sd-empty sd-dayempty">이 날에는 일정이 없어요.</p>') + '</section>';
      }
      return '<section class="sd-daygroup" data-sd-daygroup="' + d + '" aria-label="' + esc(nice(d)) + '">' + head +
        '<div class="sd-dayitems">' + items.map(schedItemHtml).join('') + '</div></section>';
    }).join('');

    html += '<div class="sd-list">' + (all.length ? groupsHtml :
      '<p class="sd-empty">아직 등록한 일정이 없어요. 예: 피아노, 병원, 독서모임처럼 정해진 일정을 넣어 보세요.</p>') + '</div>';

    body.innerHTML = html;
    body.scrollTop = keepScroll === false ? 0 : top;
  }

  function setSchedUI() {
    var app = $('app'), sd = $('sd'), scrim = $('sd-scrim'), hb = $('sd-handle');
    if (app) app.classList.toggle('sd-open', state.sdOpen);
    if (sd) { sd.classList.toggle('open', state.sdOpen); sd.setAttribute('aria-hidden', state.sdOpen ? 'false' : 'true'); }
    if (scrim) scrim.classList.toggle('open', state.sdOpen);
    if (hb) {
      hb.setAttribute('aria-expanded', state.sdOpen ? 'true' : 'false');
      hb.setAttribute('aria-label', state.sdOpen ? '일정 닫기' : '일정 열기');
      var lab = hb.querySelector('.sd-hlabel');
      if (lab) lab.textContent = state.sdOpen ? '닫기' : '일정';
    }
    syncBodyLock();
  }
  function openSched() {
    if (!state.token) return;
    state.sdOpen = true;
    renderSchedDrawer(false);
    setSchedUI();
    var c = $('sd-close');
    if (c) { try { c.focus({ preventScroll: true }); } catch (e) { c.focus(); } }
  }
  function closeSched() {
    if (!state.sdOpen) return;
    state.sdOpen = false;
    state.sdFormOpen = false;
    state.sdEditId = null;
    state.sdDraft = null;
    state.sdFilter = 'all';
    state.sdWeek = 0;
    setSchedUI();
    var hb = $('sd-handle');
    if (hb) { try { hb.focus({ preventScroll: true }); } catch (e) { hb.focus(); } }
  }
  function toggleSched() { if (state.sdOpen) closeSched(); else openSched(); }

  function focusSchedForm() {
    var f = $('sd-form');
    if (!f) return;
    try { f.scrollIntoView({ block: 'start' }); } catch (e) {}
    var n = $('sd-name');
    if (n) { try { n.focus({ preventScroll: true }); } catch (e) { n.focus(); } }
  }

  function saveSchedForm() {
    syncSchedDraft();
    var d = state.sdDraft || blankSchedDraft();
    var name = String(d.name || '').trim();
    if (!name) { toast('일정 이름을 넣어 주세요.', 'err'); var n0 = $('sd-name'); if (n0) n0.focus(); return; }
    var kind = d.kind === 'date' ? 'date' : 'weekly';
    var days = [];
    (d.days || []).forEach(function (w) { w = Number(w); if (w >= 0 && w <= 6 && days.indexOf(w) < 0) days.push(w); });
    days.sort(function (a, b) { return SD_DAYS.indexOf(a) - SD_DAYS.indexOf(b); });
    if (kind === 'weekly' && !days.length) { toast('반복할 요일을 하나 이상 골라 주세요.', 'err'); return; }
    var date = String(d.date || '');
    if (kind === 'date' && !validYMD(date)) { toast('날짜를 골라 주세요.', 'err'); var d0 = $('sd-date'); if (d0) d0.focus(); return; }
    var start = String(d.start || '');
    if (!SD_TIME_RE.test(start)) { toast('시작 시간을 넣어 주세요.', 'err'); var s0 = $('sd-start'); if (s0) s0.focus(); return; }
    var end = String(d.end || '');
    if (end && !SD_TIME_RE.test(end)) { toast('종료 시간을 다시 확인해 주세요.', 'err'); return; }
    if (end && end <= start) { toast('종료 시간은 시작 시간보다 늦어야 해요.', 'err'); var e0 = $('sd-end'); if (e0) e0.focus(); return; }
    var memo = String(d.memo || '').trim().slice(0, 60);
    var S = state.S;
    if (!Array.isArray(S.sched)) S.sched = [];
    var wasEdit = false;
    if (state.sdEditId) {
      var cur = S.sched.filter(function (x) { return x.id === state.sdEditId; })[0];
      if (!cur) { toast('일정을 찾지 못했어요. 다시 열어 주세요.', 'err'); state.sdEditId = null; renderSchedDrawer(); return; }
      cur.name = name; cur.kind = kind; cur.days = kind === 'weekly' ? days : []; cur.date = kind === 'date' ? date : ''; cur.start = start; cur.end = end; cur.memo = memo;
      wasEdit = true;
    } else {
      var id = 's' + Date.now().toString(36) + Math.floor(Math.random() * 900 + 100);
      S.sched.push({ id: id, name: name, kind: kind, days: kind === 'weekly' ? days : [], date: kind === 'date' ? date : '', start: start, end: end, memo: memo });
    }
    state.sdFormOpen = false;
    state.sdEditId = null;
    state.sdDraft = null;
    // 특정 날짜 일정을 저장하면 그 날짜가 있는 주의 주간 시간표로 바로 보여 준다(v8)
    if (kind === 'date' && validYMD(date)) {
      state.sdWeek = Math.round(daysDiff(weekMonOf(todayKST()), weekMonOf(date)) / 7);
    }
    persist();
    draw();
    renderSchedDrawer();
    toast(wasEdit ? '일정을 수정했어요.' : '일정을 저장했어요.');
  }

  function deleteSched(id) {
    state.S.sched = (state.S.sched || []).filter(function (x) { return x.id !== id; });
    if (state.sdEditId === id) { state.sdEditId = null; state.sdFormOpen = false; state.sdDraft = null; }
    closeModal();
    persist();
    draw();
    renderSchedDrawer();
    toast('일정을 지웠어요.');
  }

  /* ---------- 그리기 ---------- */
  function renderNav() {
    var reqCount = Object.keys(state.S.req || {}).length;
    $('n').innerHTML = TABS.map(function (t) {
      var on = t === state.tab;
      var label = (t === '부모' && reqCount) ? '<span class="dot"></span>부모 ' + reqCount : t;
      return '<button type="button" class="' + (on ? 'sel' : '') + '" data-tab="' + t + '" aria-current="' + (on ? 'page' : 'false') + '">' + label + '</button>';
    }).join('');
  }

  /* 헤더의 가족 아이디 옆 작은 프로필 칩 — 평소엔 현재 프로필 이름만 보이고, 누르면 드롭다운으로 전환 */
  function renderProfileChip() {
    var btn = $('profile-chip');
    var menu = $('profile-menu');
    if (!btn || !menu) return;
    var cur = state.profileGate ? state.profileGate.profile : state.profile;
    var labEl = $('profile-chip-label');
    if (labEl) {
      labEl.innerHTML = (state.pins[cur] ? '<span class="lock-ico" aria-hidden="true">🔒</span>' : '') + esc(PROFILE_LABEL[cur] || '');
    }
    var open = !!state.profileMenuOpen && !!state.token;
    btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    menu.hidden = !open;
    if (!open) { menu.innerHTML = ''; return; }
    menu.innerHTML = PROFILES.map(function (p) {
      var on = p === cur;
      var locked = !!state.pins[p];
      return '<button type="button" class="profile-opt' + (on ? ' sel' : '') + '" role="menuitemradio" aria-checked="' + on + '" data-profile="' + p + '">' +
        (locked ? '<span class="lock-ico" aria-hidden="true">🔒</span>' : '') +
        '<span class="profile-opt-name">' + esc(PROFILE_LABEL[p]) + '</span>' +
        (on ? '<span class="profile-opt-check" aria-hidden="true">✓</span>' : '') + '</button>';
    }).join('');
  }

  function closeProfileMenu(refocus) {
    if (!state.profileMenuOpen) return;
    state.profileMenuOpen = false;
    renderProfileChip();
    if (refocus) {
      var c = $('profile-chip');
      if (c && c.focus) { try { c.focus(); } catch (e) {} }
    }
  }

  function toggleProfileMenu() {
    if (!state.token) return;
    state.profileMenuOpen = !state.profileMenuOpen;
    renderProfileChip();
  }

  function renderParentLockHtml() {
    var setup = !state.pins.parent;
    if (setup) {
      return '<div class="pin-lock" data-pin-lock="parent-setup">' +
        '<div class="pin-lock-icon" aria-hidden="true">🔐</div>' +
        '<h1>부모 PIN 설정</h1>' +
        '<p class="pin-desc">부모 탭은 아이가 열어 볼 수 없도록 4자리 숫자 PIN으로 잠가 둬요. 처음 한 번만 정하면 돼요.</p>' +
        '<form id="pin-form" data-pin-mode="parent-setup" novalidate>' +
          '<div class="field"><label for="pin-new">부모 PIN 4자리</label><input id="pin-new" data-pin="1" type="password" inputmode="numeric" autocomplete="off" maxlength="4" placeholder="4자리 숫자" aria-label="부모 PIN 4자리"></div>' +
          '<div class="field"><label for="pin-new2">한 번 더</label><input id="pin-new2" data-pin="1" type="password" inputmode="numeric" autocomplete="off" maxlength="4" placeholder="다시 입력" aria-label="부모 PIN 확인"></div>' +
          '<div id="pin-error" role="alert"></div>' +
          '<button type="submit" id="pin-submit" class="btn primary pin-submit">PIN 설정</button>' +
        '</form></div>';
    }
    return '<div class="pin-lock" data-pin-lock="parent-verify">' +
      '<div class="pin-lock-icon" aria-hidden="true">🔒</div>' +
      '<h1>부모 PIN</h1>' +
      '<p class="pin-desc">부모 탭은 PIN으로 잠겨 있어요. 4자리 PIN을 넣어 주세요.</p>' +
      '<form id="pin-form" data-pin-mode="parent-verify" novalidate>' +
        '<div class="field"><label for="pin-input">부모 PIN 4자리</label><input id="pin-input" data-pin="1" type="password" inputmode="numeric" autocomplete="off" maxlength="4" placeholder="4자리 숫자" aria-label="부모 PIN"></div>' +
        '<div id="pin-error" role="alert"></div>' +
        '<button type="submit" id="pin-submit" class="btn primary pin-submit">잠금 해제</button>' +
      '</form></div>';
  }

  function renderProfileGateHtml() {
    var g = state.profileGate;
    var lab = PROFILE_LABEL[g.profile];
    return '<div class="pin-lock" data-profile-gate="' + esc(g.profile) + '">' +
      '<div class="pin-lock-icon" aria-hidden="true">🔒</div>' +
      '<h1>' + esc(lab) + ' 프로필</h1>' +
      '<p class="pin-desc">이 프로필은 4자리 PIN으로 잠겨 있어요.</p>' +
      '<form id="pin-form" data-pin-mode="profile-verify" data-profile="' + esc(g.profile) + '" novalidate>' +
        '<div class="field"><label for="pin-input">' + esc(lab) + ' PIN 4자리</label><input id="pin-input" data-pin="1" type="password" inputmode="numeric" autocomplete="off" maxlength="4" placeholder="4자리 숫자" aria-label="' + esc(lab) + ' PIN"></div>' +
        '<div id="pin-error" role="alert"></div>' +
        '<button type="submit" id="pin-submit" class="btn primary pin-submit">열기</button>' +
      '</form>' +
      (g.from ? '<button type="button" class="btn ghost small pin-cancel" data-act="profile-gate-cancel">그만두기</button>' : '') +
    '</div>';
  }

  function draw() {
    if (!state.token) return;
    $('login-screen').hidden = true;
    $('app').hidden = false;
    var un = $('user-name');
    if (un) un.textContent = state.username || '';
    renderProfileChip();
    var appEl = $('app');
    var gated = !!state.profileGate;
    appEl.classList.toggle('gated', gated);
    if (gated) {
      if (state.sdOpen) { state.sdOpen = false; state.sdFormOpen = false; state.sdEditId = null; state.sdDraft = null; }
      $('m').innerHTML = renderProfileGateHtml();
      $('n').innerHTML = '';
      setSchedUI();
      return;
    }
    var map = { '오늘': renderToday, '과목': renderSubjects, '오답': renderWrong, '부모': renderParent };
    if (state.tab === '부모' && !state.parentUnlocked) {
      $('m').innerHTML = renderParentLockHtml();
    } else {
      $('m').innerHTML = (map[state.tab] || renderToday)();
    }
    renderNav();
    var sp = $('sd-prof');
    if (sp) sp.textContent = PROFILE_LABEL[state.profile];
    if (state.sdOpen) renderSchedDrawer();
  }

  /* ---------- 로그인 화면 ---------- */
  function renderLogin() {
    var screen = $('login-screen');
    var app = $('app');
    app.hidden = true;
    screen.hidden = false;
    var mode = state.loginMode;
    var err = state.loginError
      ? '<div class="form-err" role="alert" data-login-error>' + esc(state.loginError) + '</div>'
      : '<div id="login-err-box"></div>';
    screen.innerHTML =
      '<div class="login-card">' +
        '<div class="login-mark" aria-hidden="true">📚</div>' +
        '<div class="login-logo"><span class="login-logo-en">Today Plan</span><h1 class="login-title">투 플</h1></div>'
      +
        '<div class="login-tabs" role="tablist">' +
          '<button class="login-tab ' + (mode === 'login' ? 'on' : '') + '" type="button" data-act="login-mode" data-mode="login" role="tab" aria-selected="' + (mode === 'login') + '">로그인</button>' +
          '<button class="login-tab ' + (mode === 'signup' ? 'on' : '') + '" type="button" data-act="login-mode" data-mode="signup" role="tab" aria-selected="' + (mode === 'signup') + '">가족 계정 만들기</button>' +
        '</div>' +
        err +
        '<form class="login-form" id="login-form" data-mode="' + mode + '" novalidate>' +
          '<div class="field"><label for="login-id">가족 아이디</label>' +
            '<input id="login-id" name="username" type="text" autocomplete="username" autocapitalize="none" spellcheck="false" placeholder="예: hayul" maxlength="20" required></div>' +
          '<div class="field"><label for="login-pw">비밀번호</label>' +
            '<input id="login-pw" name="password" type="password" autocomplete="' + (mode === 'login' ? 'current-password' : 'new-password') + '" placeholder="4자 이상" maxlength="100" required></div>' +
          (mode === 'signup'
            ? '<div class="field"><label for="login-pw2">비밀번호 한 번 더</label>' +
              '<input id="login-pw2" name="password2" type="password" autocomplete="new-password" placeholder="같은 비밀번호를 한 번 더" maxlength="100" required></div>'
            : '') +
          '<button class="btn primary login-submit" type="submit" id="login-submit">' +
            (mode === 'login' ? '로그인' : '가족 계정 만들기') + '</button>' +
        '</form>' +
        '<p class="login-hint">' +
          (mode === 'login'
            ? '우리 가족만 아는 아이디와 비밀번호로 들어가요. 로그인 전에는 기록이 보이지 않아요.'
            : '아이디는 2~20자(한글·영문·숫자), 비밀번호는 4자 이상이에요. 비밀번호는 잠가서(해시) 저장돼요.') +
        '</p>' +
      '</div>';
  }

  function authErrorText(code) {
    switch (code) {
      case 'username_taken': return '이미 쓰고 있는 아이디예요. 다른 아이디를 넣어 주세요.';
      case 'invalid_credentials': return '아이디 또는 비밀번호가 맞지 않아요.';
      case 'bad_username': return '아이디는 2~20자 한글·영문·숫자로 넣어 주세요.';
      case 'bad_password': return '비밀번호는 4자 이상이어야 해요.';
      case 'wrong_password': return '현재 비밀번호가 맞지 않아요.';
      case 'network': return '인터넷 연결을 확인하고 다시 시도해 주세요.';
      default: return '잠시 후 다시 시도해 주세요.';
    }
  }
  function showLoginError(msg) {
    state.loginError = msg;
    var box = document.querySelector('[data-login-error]');
    var holder = $('login-err-box');
    if (box) { box.textContent = msg; return; }
    if (holder) holder.innerHTML = '<div class="form-err" role="alert" data-login-error>' + esc(msg) + '</div>';
  }

  function clearSession() {
    state.token = null;
    state.username = null;
    state.S = emptyS();
    state.P = { hayul: emptyS(), hamin: emptyHaminS() };
    state.profile = 'hayul';
    state.pins = { parent: false, hayul: false, hamin: false };
    state.parentUnlocked = false;
    state.parentPin = null;
    state.parentError = '';
    state.profileGate = null;
    state.profileMenuOpen = false;
    state.pinBusy = false;
    state.audio = {};
    state.audioCache = {};
    state.uploading = false;
    state.uploadDay = null;
    state.kept = {};
    state.player = { dayId: null, playing: false, refreshing: false, renewing: false };
    state.modal = null;
    state.sdOpen = false;
    state.sdFilter = 'all';
    state.sdWeek = 0;
    state.sdFormOpen = false;
    state.sdEditId = null;
    state.sdDraft = null;
    setSchedUI();
    renderModal();
    try { audioEl().pause(); audioEl().removeAttribute('src'); } catch (e) {}
    try { localStorage.removeItem(STORAGE_KEY); } catch (e2) {}
  }
  function saveSession(token, username) {
    state.token = token;
    state.username = username;
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify({ token: token, username: username })); } catch (e) {}
  }
  function sessionExpired() {
    clearSession();
    state.loginMode = 'login';
    state.loginError = '로그인이 만료됐어요. 다시 로그인해 주세요.';
    renderLogin();
  }

  /* ---------- 기존 저장 데이터 → 새 S 로 첫 이관 ---------- */
  function seedFromLegacy(res) {
    var S = emptyS();
    (res.units || []).forEach(function (r) {
      var subj = KEY_SUBJ[r.subject];
      if (!subj) return;
      var p = Number(r.stage) - 1;
      var stageObj = C.SUBJECTS[r.subject] && C.SUBJECTS[r.subject].stages[p];
      if (!stageObj) return;
      var i = -1;
      for (var ui = 0; ui < stageObj.units.length; ui++) if (stageObj.units[ui].id === r.unit_id) { i = ui; break; }
      if (i < 0) return;
      var id = 'u|' + subj + '|' + p + '|' + i;
      if (r.done) S.done[id] = true;
      if (r.self_eval === 'good') S.self[id] = '잘함';
      else if (r.self_eval === 'ok') S.self[id] = '보통';
      else if (r.self_eval === 'hard') S.self[id] = '어려움';
      if (r.score != null && r.score !== '') S.score[unitScoreKey(subj, p, i)] = Number(r.score);
      // advanced(심화 토글)는 새 시안에 없어 옮기지 않는다 — hy_unit_progress 원본에 그대로 남는다
    });
    (res.english || []).forEach(function (r) {
      var mm = /^d(\d{2})$/.exec(r.day_id || '');
      if (!mm) return;
      var idx = Number(mm[1]) - 1;
      if (idx < 0 || idx >= BOOKS.length) return;
      var d = bookDate(idx);
      if (r.listen) S.done[d + '|e1'] = true;
      if (r.workbook) S.done[d + '|e2'] = true;
    });
    (res.wrong || []).forEach(function (n) {
      if (n.solved) return; // 푼 오답은 새 오답 목록에 다시 넣지 않는다(hy_wrong_notes 원본에 그대로 보존)
      var s = KEY_SUBJ[n.subject] || '수학';
      var reason = String(n.reason || '').trim();
      var r = /계산/.test(reason) ? '계산 실수' : (/읽/.test(reason) ? '문제를 잘못 읽음' : '개념');
      var memo = (String(n.problem || '').trim() + (reason ? ' · ' + reason : '')).slice(0, 140);
      var d = kstDateOfIso(n.created_at) || todayKST();
      S.wrong.push({ i: 'lg' + String(n.id || Date.now()).replace(/[^a-z0-9]/gi, '').slice(0, 8), d: d, s: s, r: r, memo: memo || '오답' });
    });
    // ssen: 예전 책 단위 완료 체크는 날짜별 쎈 연산 항목에 그대로 대응되지 않아 옮기지 않는다(원본 hy_ssen_progress 에 보존)
    return S;
  }

  async function loadData() {
    var res = await api('/api/data', { action: 'load', token: state.token });
    var audio = {};
    (res.audio || []).forEach(function (r) { audio[r.day_id] = r; });
    state.audio = audio;
    if (res.username) state.username = res.username;
    var pins = res.pins || {};
    state.pins = { parent: !!pins.parent, hayul: !!pins.hayul, hamin: !!pins.hamin };
    var hasState = res.state && typeof res.state === 'object' && !Array.isArray(res.state);
    var hasProfiles = hasState && res.state.profiles && typeof res.state.profiles === 'object' && !Array.isArray(res.state.profiles);
    if (hasState) {
      if (hasProfiles) {
        // v2: profiles: { hayul, hamin } — 둘째 프로필이 없으면 빈 상태로 시작
        state.P = {
          hayul: res.state.profiles.hayul ? normalizeS(res.state.profiles.hayul) : normalizeS(res.state),
          hamin: normalizeHaminS(res.state.profiles.hamin)
        };
      } else {
        // v1 하위 호환: 기존 최상위 done·mv·wrong·score·self·req·el·eng·plan·sched 는 100% 하율 프로필로
        state.P = { hayul: normalizeS(res.state), hamin: emptyHaminS() };
      }
      if (PROFILES.indexOf(state.profile) < 0) state.profile = 'hayul';
      state.S = state.P[state.profile];
    } else {
      state.P = { hayul: seedFromLegacy(res), hamin: emptyHaminS() };
      state.S = state.P[state.profile] || state.P.hayul;
      try {
        await api('/api/data', { action: 'state_save', token: state.token, state: snapshotS() });
        setSaveState('saved');
      } catch (e) { /* 다음 저장 때 다시 시도된다 */ }
    }
  }

  /* 로그인·새로고침 직후: 기기에 저장된 마지막 프로필로 시작. 그 프로필에 PIN이 잠겨 있으면 내용을 그리지 않고 게이트를 띄운다. */
  function initProfileAfterLoad() {
    var saved = 'hayul';
    try {
      var sp = localStorage.getItem(PROFILE_KEY);
      if (PROFILES.indexOf(sp) >= 0) saved = sp;
    } catch (e) {}
    state.profile = saved;
    state.S = state.P[saved];
    state.parentUnlocked = false;
    state.parentPin = null;
    state.parentError = '';
    state.profileGate = state.pins[saved] ? { profile: saved, from: null, error: '' } : null;
  }

  function switchProfile(p) {
    if (PROFILES.indexOf(p) < 0) return;
    state.profile = p;
    state.S = state.P[p];
    state.profileGate = null;
    state.profileMenuOpen = false;
    state.kept = {};
    try { localStorage.setItem(PROFILE_KEY, p); } catch (e) {}
    draw();
  }

  /* 프로필 전환 요청: 대상 프로필에 PIN이 있고 지금 부모 탭을 연 상태가 아니면 PIN 게이트를 먼저 띄운다. */
  function requestProfile(target) {
    if (PROFILES.indexOf(target) < 0) return;
    var parentPass = state.parentUnlocked && state.tab === '부모';
    var locked = !!state.pins[target];
    if (state.profileGate) {
      if (state.profileGate.profile === target) return;
      if (locked && !parentPass) {
        state.profileGate = { profile: target, from: state.profileGate.from, error: '' };
        draw();
      } else {
        switchProfile(target);
      }
      return;
    }
    if (target === state.profile) return;
    if (locked && !parentPass) {
      state.profileGate = { profile: target, from: state.profile, error: '' };
      draw();
      return;
    }
    switchProfile(target);
  }

  function cancelProfileGate() {
    if (!state.profileGate) return;
    state.profileGate = null;
    draw();
  }

  async function refreshFromServer() {
    if (!state.token) return;
    if (state.uploading) return;
    if (saveWaiting > 0 || saveInFlight > 0) return;
    if (Date.now() - state.lastMutationAt < 800) return;
    if (state.modal) return;
    var ae = document.activeElement;
    if (ae && /INPUT|SELECT|TEXTAREA/.test(ae.tagName)) return;
    try {
      await loadData();
      draw();
    } catch (e) { /* 조용히 넘어간다 */ }
  }

  /* ---------- PIN 잠금 · 프로필 전환 · 계정 설정 ---------- */
  function lockParent() {
    state.parentUnlocked = false;
    state.parentPin = null;
    state.parentError = '';
  }
  function pinMsg(id, msg, okKind) {
    var el = $(id);
    if (!el) return;
    el.innerHTML = msg ? '<div class="' + (okKind ? 'form-ok' : 'form-err') + '" role="' + (okKind ? 'status' : 'alert') + '">' + esc(msg) + '</div>' : '';
  }
  function pinErrorText(res) {
    if (res.locked) return 'PIN을 5번 틀려서 5분 동안 잠겼어요. 잠시 후 다시 시도해 주세요.';
    var m = 'PIN이 맞지 않아요.';
    if (res.attempts_left != null) m += ' (' + res.attempts_left + '번 더 남았어요)';
    return m;
  }
  function pinCodeText(res) {
    if (res.code === 'bad_pin') return '4자리 숫자 PIN을 넣어 주세요.';
    if (res.code === 'already_set') return '이미 부모 PIN이 설정돼 있어요. 현재 PIN으로 바꿔 주세요.';
    if (res.code === 'not_set') return '아직 PIN이 설정되지 않았어요.';
    if (res.code === 'unauthorized') return '로그인이 만료됐어요. 다시 로그인해 주세요.';
    if (res.code === 'network') return '인터넷 연결을 확인하고 다시 시도해 주세요.';
    return '잠시 후 다시 시도해 주세요.';
  }

  async function submitPinForm(form) {
    if (state.pinBusy) return;
    var mode = form.dataset.pinMode;
    var errHolder = $('pin-error');
    function err(msg) { if (errHolder) errHolder.innerHTML = '<div class="form-err" role="alert">' + esc(msg) + '</div>'; }
    function val(id) { var el = $(id); return el ? String(el.value || '').replace(/\D/g, '').slice(0, 4) : ''; }

    if (mode === 'parent-setup') {
      var n1 = val('pin-new'), n2 = val('pin-new2');
      if (!/^\d{4}$/.test(n1)) return err('4자리 숫자 PIN을 넣어 주세요.');
      if (n1 !== n2) return err('PIN이 서로 달라요. 한 번 더 확인해 주세요.');
      state.pinBusy = true;
      try {
        var r1 = await post('/api/data', { action: 'parent_pin_setup', token: state.token, pin: n1 });
        if (r1.ok) {
          state.pins.parent = true;
          state.parentUnlocked = true;
          state.parentPin = n1;
          state.parentError = '';
          draw();
          toast('부모 PIN을 정했어요.');
        } else if (r1.code === 'unauthorized') { sessionExpired(); }
        else { state.pins.parent = true; err(pinCodeText(r1)); draw(); }
      } finally { state.pinBusy = false; }
      return;
    }

    if (mode === 'parent-verify') {
      var pv = val('pin-input');
      if (!/^\d{4}$/.test(pv)) return err('4자리 숫자 PIN을 넣어 주세요.');
      state.pinBusy = true;
      try {
        var r2 = await post('/api/data', { action: 'parent_pin_verify', token: state.token, pin: pv });
        if (r2.ok && r2.valid) {
          state.parentUnlocked = true;
          state.parentPin = pv;
          state.parentError = '';
          draw();
        } else if (r2.code === 'unauthorized') { sessionExpired(); }
        else if (r2.ok) { err(pinErrorText(r2)); }
        else { err(pinCodeText(r2)); }
      } finally { state.pinBusy = false; }
      return;
    }

    if (mode === 'profile-verify') {
      var g = state.profileGate;
      if (!g) return;
      var target = form.dataset.profile || g.profile;
      var pv2 = val('pin-input');
      if (!/^\d{4}$/.test(pv2)) return err('4자리 숫자 PIN을 넣어 주세요.');
      state.pinBusy = true;
      try {
        var r3 = await post('/api/data', { action: 'child_pin_verify', token: state.token, profile: target, pin: pv2 });
        if (r3.ok && r3.valid) {
          g.error = '';
          switchProfile(target);
        } else if (r3.code === 'unauthorized') { sessionExpired(); }
        else if (r3.code === 'not_set') { switchProfile(target); }
        else if (r3.ok) { g.error = pinErrorText(r3); err(g.error); }
        else { g.error = pinCodeText(r3); err(g.error); }
      } finally { state.pinBusy = false; }
      return;
    }
  }

  async function changeParentPin() {
    var cur = String(($('pp-cur') || {}).value || '').replace(/\D/g, '').slice(0, 4);
    var n1 = String(($('pp-new') || {}).value || '').replace(/\D/g, '').slice(0, 4);
    var n2 = String(($('pp-new2') || {}).value || '').replace(/\D/g, '').slice(0, 4);
    if (!/^\d{4}$/.test(cur)) return pinMsg('pp-msg', '현재 부모 PIN 4자리를 넣어 주세요.');
    if (!/^\d{4}$/.test(n1)) return pinMsg('pp-msg', '새 PIN은 4자리 숫자로 정해 주세요.');
    if (n1 !== n2) return pinMsg('pp-msg', '새 PIN이 서로 달라요. 한 번 더 확인해 주세요.');
    if (cur === n1) return pinMsg('pp-msg', '지금 쓰는 PIN과 다른 번호로 정해 주세요.');
    var res = await post('/api/data', { action: 'parent_pin_change', token: state.token, currentPin: cur, newPin: n1 });
    if (res.ok === false) {
      if (res.code === 'unauthorized') { sessionExpired(); return; }
      return pinMsg('pp-msg', pinCodeText(res));
    }
    if (res.valid) {
      state.parentPin = n1;
      ['pp-cur', 'pp-new', 'pp-new2'].forEach(function (id) { var el = $(id); if (el) el.value = ''; });
      pinMsg('pp-msg', '부모 PIN을 바꿨어요.', true);
      toast('부모 PIN을 바꿨어요.');
    } else {
      pinMsg('pp-msg', pinErrorText(res));
    }
  }

  async function setChildPin(profile) {
    var msgId = 'ch-' + profile + '-msg';
    var n1 = String(($('ch-' + profile + '-1') || {}).value || '').replace(/\D/g, '').slice(0, 4);
    var n2 = String(($('ch-' + profile + '-2') || {}).value || '').replace(/\D/g, '').slice(0, 4);
    var lab = PROFILE_LABEL[profile] || '';
    if (!/^\d{4}$/.test(n1)) return pinMsg(msgId, '4자리 숫자 PIN을 넣어 주세요.');
    if (n1 !== n2) return pinMsg(msgId, 'PIN이 서로 달라요. 한 번 더 확인해 주세요.');
    var res = await post('/api/data', { action: 'child_pin_set', token: state.token, profile: profile, pin: n1, parentPin: state.parentPin || '' });
    if (res.ok === false) {
      if (res.code === 'unauthorized') { sessionExpired(); return; }
      return pinMsg(msgId, res.code === 'parent_not_set' ? '먼저 부모 PIN을 설정해 주세요.' : pinCodeText(res));
    }
    if (res.valid) {
      var was = !!state.pins[profile];
      state.pins[profile] = true;
      draw();
      toast(lab + ' 프로필 PIN을 ' + (was ? '바꿨어요.' : '정했어요.'));
    } else {
      pinMsg(msgId, res.locked ? pinErrorText(res) : '부모 PIN이 맞지 않아요. ' + (res.attempts_left != null ? '(' + res.attempts_left + '번 더 남았어요)' : ''));
    }
  }

  async function removeChildPin(profile) {
    var lab = PROFILE_LABEL[profile] || '';
    var res = await post('/api/data', { action: 'child_pin_remove', token: state.token, profile: profile, parentPin: state.parentPin || '' });
    closeModal();
    if (res.ok === false) {
      if (res.code === 'unauthorized') { sessionExpired(); return; }
      toast(pinCodeText(res), 'err');
      return;
    }
    if (res.valid) {
      state.pins[profile] = false;
      draw();
      toast(lab + ' 프로필 PIN을 해제했어요.');
    } else {
      toast(res.locked ? pinErrorText(res) : '부모 PIN이 맞지 않아요.', 'err');
    }
  }

  async function changePassword() {
    var cur = ($('pw-cur') || {}).value || '';
    var n1 = ($('pw-new') || {}).value || '';
    var n2 = ($('pw-new2') || {}).value || '';
    if (!cur) return pinMsg('pw-msg', '현재 비밀번호를 넣어 주세요.');
    if (String(n1).length < 4) return pinMsg('pw-msg', '새 비밀번호는 4자 이상으로 정해 주세요.');
    if (n1 !== n2) return pinMsg('pw-msg', '새 비밀번호가 서로 달라요. 한 번 더 확인해 주세요.');
    var res = await post('/api/auth', { action: 'change_password', token: state.token, oldPassword: cur, newPassword: n1 });
    if (res.ok) {
      ['pw-cur', 'pw-new', 'pw-new2'].forEach(function (id) { var el = $(id); if (el) el.value = ''; });
      pinMsg('pw-msg', '가족 계정 비밀번호를 바꿨어요. 다음 로그인부터 새 비밀번호를 써 주세요.', true);
      toast('가족 계정 비밀번호를 바꿨어요.');
    } else if (res.code === 'unauthorized') {
      sessionExpired();
    } else if (res.code === 'wrong_password') {
      pinMsg('pw-msg', '현재 비밀번호가 맞지 않아요.');
    } else if (res.code === 'bad_password') {
      pinMsg('pw-msg', '새 비밀번호는 4~100자로 정해 주세요.');
    } else if (res.code === 'network') {
      pinMsg('pw-msg', '인터넷 연결을 확인하고 다시 시도해 주세요.');
    } else {
      pinMsg('pw-msg', '변경하지 못했어요. 잠시 후 다시 시도해 주세요.');
    }
  }

  /* ---------- 하민 프로필: 직접 추가하는 오늘 할 일 · 과목별 계획 ---------- */
  function addTodo() {
    var inp = $('todo-text');
    var t = inp ? String(inp.value || '').trim() : '';
    if (!t) { toast('할 일을 적어 주세요.', 'err'); if (inp) inp.focus(); return; }
    if (!Array.isArray(state.S.todo)) state.S.todo = [];
    state.S.todo.push({ i: 't' + Date.now().toString(36) + Math.floor(Math.random() * 900 + 100), d: state.sel, t: t.slice(0, 80) });
    redrawPersist();
    toast('할 일을 추가했어요.');
  }
  function deleteTodo(id) {
    var m = /\|td([a-zA-Z0-9_-]+)$/.exec(String(id || ''));
    if (!m) return;
    var tid = m[1];
    state.S.todo = (state.S.todo || []).filter(function (it) { return it.i !== tid; });
    delete state.S.done[id];
    delete state.S.mv[id];
    delete state.S.req[id];
    redrawPersist();
    toast('할 일을 지웠어요.');
  }
  function addHsubj() {
    var inp = $('hsubj-text');
    var t = inp ? String(inp.value || '').trim() : '';
    if (!t) { toast('교재나 분량을 적어 주세요.', 'err'); if (inp) inp.focus(); return; }
    if (!state.S.subj || typeof state.S.subj !== 'object') state.S.subj = {};
    var key = state.subj || '수학';
    if (!Array.isArray(state.S.subj[key])) state.S.subj[key] = [];
    state.S.subj[key].push({ i: 'h' + Date.now().toString(36) + Math.floor(Math.random() * 900 + 100), t: t.slice(0, 120) });
    redrawPersist();
    toast('계획을 넣었어요.');
  }
  function deleteHsubj(id) {
    var m = /^hsubj\|([a-zA-Z0-9_-]+)$/.exec(String(id || ''));
    if (!m) return;
    var key = state.subj || '수학';
    if (state.S.subj && Array.isArray(state.S.subj[key])) {
      state.S.subj[key] = state.S.subj[key].filter(function (x) { return x.i !== m[1]; });
    }
    delete state.S.done[id];
    redrawPersist();
    toast('계획을 지웠어요.');
  }

  /* ---------- 동작 ---------- */
  function redrawPersist() { persist(); draw(); }

  function toggleDone(id) {
    var S = state.S;
    if (S.done[id]) delete S.done[id]; else S.done[id] = true;
    state.kept[id] = true;
    redrawPersist();
  }

  function toggleReq(id) {
    var S = state.S;
    if (S.req[id]) delete S.req[id]; else S.req[id] = 1;
    redrawPersist();
  }

  function moveTask(btn, id) {
    var box = btn.closest('.req') || btn.closest('.row');
    var inp = box ? box.querySelector('input[type="date"]') : null;
    var v = inp ? inp.value : '';
    if (!v) { toast('새 날짜를 먼저 골라 주세요.', 'err'); return; }
    var S = state.S;
    delete S.req[id];
    var orig = id.split('|')[0];
    if (v === orig) delete S.mv[id]; else S.mv[id] = v;
    redrawPersist();
    toast('일정을 옮겼어요.');
  }

  function moveBack(id) {
    delete state.S.mv[id];
    redrawPersist();
  }

  function saveBookPlan(d) {
    var inp = document.querySelector('[data-plan-input="' + d + '"]');
    var v = inp ? inp.value : '';
    if (!v) return;
    var S = state.S;
    ['e1', 'e2'].forEach(function (k) {
      var id = d + '|' + k;
      delete S.req[id];
      if (v === d) delete S.mv[id]; else S.mv[id] = v;
    });
    redrawPersist();
    toast('날짜를 저장했어요.');
  }

  function saveMthPlan(n) {
    var inp = document.querySelector('[data-mth-input="' + n + '"]');
    var v = inp ? inp.value : '';
    if (!state.S.plan) state.S.plan = {};
    if (v) state.S.plan[n] = v; else delete state.S.plan[n];
    redrawPersist();
    toast(v ? '날짜를 저장했어요.' : '날짜를 지웠어요.');
  }

  function addEng() {
    var inp = $('en');
    var t = inp ? inp.value.trim() : '';
    if (!t) return;
    var S = state.S;
    if (!S.eng) S.eng = {};
    if (!S.eng[state.esub]) S.eng[state.esub] = [];
    S.eng[state.esub].push({ i: 'e' + Date.now().toString(36) + Math.floor(Math.random() * 900 + 100), t: t.slice(0, 120) });
    redrawPersist();
  }

  function addWrong() {
    var ws = $('ws'), wr = $('wr'), wm = $('wm');
    var memo = wm ? wm.value.trim() : '';
    if (!memo) { toast('교재 쪽수나 문제 번호를 적어 주세요.', 'err'); if (wm) wm.focus(); return; }
    state.S.wrong.push({
      i: 'w' + Date.now().toString(36) + Math.floor(Math.random() * 900 + 100),
      d: todayKST(), s: ws ? ws.value : '수학', r: wr ? wr.value : '개념', memo: memo.slice(0, 140)
    });
    redrawPersist();
    toast('오답을 넣었어요.');
  }

  function shiftPeriod(n) {
    if (state.tab === '오늘' && state.view === '주') {
      state.sel = addDays(state.sel, 7 * n);
      state.month = state.sel.slice(0, 7);
    } else {
      var p = parseYMD(state.month + '-01');
      var d = new Date(Date.UTC(p.y, p.m - 1 + n, 1));
      state.month = d.toISOString().slice(0, 7);
    }
    draw();
  }

  function parseScoreInput(raw) {
    var v = String(raw == null ? '' : raw).trim();
    if (v === '') return { empty: true, value: null };
    var n = Number(v);
    if (!Number.isFinite(n) || !Number.isInteger(n) || n < 0 || n > 100) return { bad: true };
    return { value: n };
  }

  function handleScoreChange(inp) {
    var k = inp.dataset.score;
    var r = parseScoreInput(inp.value);
    if (r.bad) {
      toast('0~100 사이 숫자를 넣어 주세요.', 'err');
      inp.value = state.S.score[k] == null ? '' : state.S.score[k];
      return;
    }
    if (r.empty) delete state.S.score[k]; else state.S.score[k] = r.value;
    redrawPersist();
  }
  function handleScChange(inp) {
    var k = state.sel;
    var r = parseScoreInput(inp.value);
    if (r.bad) {
      toast('0~100 사이 숫자를 넣어 주세요.', 'err');
      inp.value = state.S.score[k] == null ? '' : state.S.score[k];
      return;
    }
    if (r.empty) delete state.S.score[k]; else state.S.score[k] = r.value;
    redrawPersist();
  }

  /* ---------- 모달 ---------- */
  function openConfirm(m) { state.modal = Object.assign({ type: 'confirm' }, m); renderModal(); }
  function closeModal() { state.modal = null; renderModal(); }
  function renderModal() {
    var root = $('modal-root');
    var m = state.modal;
    if (!m) { root.innerHTML = ''; syncBodyLock(); return; }
    syncBodyLock();
    if (m.type === 'confirm') {
      root.innerHTML = '<div class="modal-backdrop" data-act="modal-backdrop">' +
        '<div class="modal" role="dialog" aria-modal="true" aria-label="' + esc(m.title) + '">' +
          '<h3 class="modal-title">' + esc(m.title) + '</h3>' +
          '<p class="modal-sub">' + esc(m.body) + '</p>' +
          '<div class="modal-actions">' +
            '<button type="button" class="btn ghost small" data-act="modal-close">취소</button>' +
            '<button type="button" class="btn danger small" id="confirm-yes" data-act="confirm-yes">' + esc(m.confirmLabel) + '</button>' +
          '</div>' +
        '</div></div>';
    }
  }

  async function deleteWrong(id) {
    state.S.wrong = state.S.wrong.filter(function (q) { return q.i !== id; });
    closeModal();
    redrawPersist();
    toast('오답을 지웠어요.');
  }

  /* ---------- MP3 · 재생 ---------- */
  function showPlayer(msg) {
    var pl = $('pl');
    if (!pl) return;
    pl.hidden = false;
    $('pn').textContent = msg || '';
  }
  async function fetchSign(dayId, force) {
    var c = state.audioCache[dayId];
    if (!force && c && c.url && Date.now() < c.expiresAt - SIGN_MARGIN_MS) return c.url;
    var r = await api('/api/audio', { action: 'sign', token: state.token, dayId: dayId });
    state.audioCache[dayId] = { url: r.url, expiresAt: r.expires_at };
    return r.url;
  }
  function resetAudio() {
    var a = audioEl();
    try { a.pause(); } catch (e) {}
    try { a.removeAttribute('src'); a.load(); } catch (e2) {}
  }

  async function playDay(dayId) {
    var p = state.player;
    var a = audioEl();
    if (!state.audio[dayId]) {
      showPlayer('아직 MP3가 없어요. 과목 → 영어 → 원서에서 올려 주세요.');
      resetAudio();
      p.dayId = null; p.playing = false;
      return;
    }
    if (p.dayId === dayId && p.playing) {
      try { a.pause(); } catch (e) {}
      p.playing = false;
      return;
    }
    if (p.dayId !== dayId) {
      resetAudio();
      p.dayId = dayId; p.playing = false;
    }
    showPlayer(DAY_ID_TITLE[dayId] || '');
    try {
      var url = await fetchSign(dayId, false);
      if (a.getAttribute('src') !== url) a.src = url;
      audioRetry = 0;
      await a.play();
      p.playing = true;
    } catch (err) {
      try {
        var url2 = await fetchSign(dayId, true);
        a.src = url2;
        audioRetry = 0;
        await a.play();
        p.playing = true;
      } catch (e2) {
        p.playing = false;
        showPlayer('재생하지 못했어요. ▶ 듣기를 다시 눌러 주세요.');
      }
    }
  }

  function bindAudioEl() {
    var a = audioEl();
    a.addEventListener('play', function () { state.player.playing = true; });
    a.addEventListener('pause', function () { if (!a.ended) state.player.playing = false; });
    a.addEventListener('ended', function () { state.player.playing = false; });
    a.addEventListener('error', async function () {
      var p = state.player;
      if (!p.dayId || !a.getAttribute('src')) return;
      if (p.refreshing) return;
      if (audioRetry >= 1) {
        p.playing = false;
        showPlayer('재생 주소를 다시 불러오지 못했어요. ▶ 듣기를 다시 눌러 주세요.');
        return;
      }
      audioRetry++;
      p.refreshing = true;
      var dayId = p.dayId;
      try {
        var url = await fetchSign(dayId, true);
        var pos = a.currentTime || 0;
        var was = p.playing;
        a.src = url;
        a.addEventListener('loadedmetadata', function once() {
          a.removeEventListener('loadedmetadata', once);
          try { a.currentTime = pos; } catch (e) {}
          if (was) a.play().catch(function () {});
        });
      } catch (e) {
        p.playing = false;
        showPlayer('재생 주소를 다시 불러오지 못했어요. ▶ 듣기를 다시 눌러 주세요.');
      } finally {
        p.refreshing = false;
      }
    });
  }

  // 서명 URL(10분) 만료가 가까워지면 재생을 끊지 않고 새 주소로 바꿔 끼운다
  setInterval(async function () {
    var p = state.player;
    if (!p.dayId || !p.playing || p.renewing) return;
    var c = state.audioCache[p.dayId];
    if (!c) return;
    if (Date.now() < c.expiresAt - SIGN_TTL_RENEW) return;
    p.renewing = true;
    var dayId = p.dayId;
    var a = audioEl();
    try {
      var url = await fetchSign(dayId, true);
      if (state.player.dayId !== dayId) { p.renewing = false; return; }
      var pos = a.currentTime || 0;
      var was = state.player.playing;
      a.src = url;
      a.addEventListener('loadedmetadata', function once() {
        a.removeEventListener('loadedmetadata', once);
        try { a.currentTime = pos; } catch (e) {}
        if (was && state.player.playing) a.play().catch(function () {});
      });
    } catch (e) { /* 재생 오류 이벤트가 처리 */ }
    p.renewing = false;
  }, 5000);

  async function uploadAudio(dayId, file) {
    state.uploading = true;
    state.uploadDay = dayId;
    draw();
    try {
      var slot = await api('/api/audio', {
        action: 'upload_url', token: state.token, dayId: dayId, fileName: file.name, size: file.size, mime: 'audio/mpeg'
      });
      var put = await fetch(slot.upload_url, {
        method: 'PUT',
        headers: { 'Content-Type': 'audio/mpeg', 'x-upsert': 'true' },
        body: file
      });
      if (!put.ok) { var e = new Error('put_failed'); e.code = 'put_failed'; throw e; }
      var done = await api('/api/audio', {
        action: 'commit', token: state.token, dayId: dayId, path: slot.path, fileName: file.name, size: file.size, mime: 'audio/mpeg'
      });
      state.audio[dayId] = done.audio;
      delete state.audioCache[dayId];
      if (state.player.dayId === dayId) {
        resetAudio();
        state.player.playing = false;
      }
      toast('MP3를 올렸어요.');
    } catch (err) {
      if (err.code === 'too_large') toast('50MB 이하 MP3만 올릴 수 있어요.', 'err');
      else if (err.code === 'bad_type') toast('MP3 파일(.mp3)만 올릴 수 있어요.', 'err');
      else if (err.code !== 'unauthorized') toast('업로드하지 못했어요. 잠시 후 다시 시도해 주세요.', 'err');
    } finally {
      state.uploading = false;
      state.uploadDay = null;
      if (state.token) draw();
    }
  }

  async function deleteAudio(dayId) {
    try {
      await api('/api/audio', { action: 'delete', token: state.token, dayId: dayId });
      delete state.audio[dayId];
      delete state.audioCache[dayId];
      if (state.player.dayId === dayId) {
        resetAudio();
        state.player.dayId = null;
        state.player.playing = false;
      }
      closeModal();
      draw();
      toast('MP3를 지웠어요.');
    } catch (err) {
      if (err.code !== 'unauthorized') { closeModal(); toast('지우지 못했어요. 잠시 후 다시 시도해 주세요.', 'err'); }
    }
  }

  /* ---------- 로그인 ---------- */
  async function submitLogin(form) {
    if (state.loginBusy) return;
    var mode = form.dataset.mode;
    var username = form.querySelector('#login-id').value.trim();
    var pw = form.querySelector('#login-pw').value;
    var pw2 = form.querySelector('#login-pw2');
    if (!username) { showLoginError('가족 아이디를 넣어 주세요.'); return; }
    if (!pw) { showLoginError('비밀번호를 넣어 주세요.'); return; }
    if (mode === 'signup') {
      if (pw.length < 4) { showLoginError('비밀번호는 4자 이상으로 정해 주세요.'); return; }
      if (!pw2 || pw2.value !== pw) { showLoginError('비밀번호가 서로 달라요. 한 번 더 확인해 주세요.'); return; }
    }
    state.loginBusy = true;
    var btn = form.querySelector('#login-submit');
    if (btn) { btn.disabled = true; btn.textContent = '잠시만요…'; }
    var res = await post('/api/auth', { action: mode === 'signup' ? 'signup' : 'login', username: username, password: pw });
    state.loginBusy = false;
    if (!res.ok) {
      if (btn) { btn.disabled = false; btn.textContent = mode === 'signup' ? '가족 계정 만들기' : '로그인'; }
      state.loginError = authErrorText(res.code);
      showLoginError(state.loginError);
      return;
    }
    state.loginError = '';
    saveSession(res.token, res.username);
    try {
      await loadData();
      state.tab = '오늘';
      state.sel = todayKST();
      state.month = state.sel.slice(0, 7);
      state.view = '주';
      state.subj = '수학';
      state.st = null;
      state.esub = '원서';
      state.ser = '';
      state.kept = {};
      state.player = { dayId: null, playing: false, refreshing: false, renewing: false };
      state.sdOpen = false;
      state.sdFilter = 'all';
      state.sdWeek = 0;
      state.sdFormOpen = false;
      state.sdEditId = null;
      state.sdDraft = null;
      setSchedUI();
      setSaveState('saved');
      initProfileAfterLoad();
      draw();
    } catch (err) {
      clearSession();
      state.loginError = '기록을 불러오지 못했어요. 다시 로그인해 주세요.';
      renderLogin();
    }
  }

  async function doLogout() {
    var tok = state.token;
    clearSession();
    state.loginMode = 'login';
    state.loginError = '';
    renderLogin();
    if (tok) {
      try {
        await fetch('/api/auth', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'logout', token: tok }), keepalive: true });
      } catch (e) {}
    }
  }

  /* ---------- 이벤트 ---------- */
  var fileInput = null;

  document.addEventListener('click', function (e) {
    if (state.profileMenuOpen) {
      var pcWrap = e.target.closest && e.target.closest('.profile-chip-wrap');
      if (!pcWrap) closeProfileMenu(false);
    }
    if (e.target.closest && e.target.closest('#sd-handle')) { toggleSched(); return; }
    if (e.target.closest && (e.target.closest('#sd-scrim') || e.target.closest('#sd-close'))) { closeSched(); return; }
    var backdrop = e.target.closest && e.target.closest('.modal-backdrop');
    if (backdrop && e.target === backdrop) { closeModal(); return; }
    var b = e.target.closest && e.target.closest('button');
    if (!b) return;
    var d = b.dataset;

    if (d.act === 'logout') { doLogout(); return; }
    if (d.act === 'login-mode') {
      state.loginMode = d.mode; state.loginError = ''; renderLogin(); return;
    }
    if (d.act === 'modal-close') { closeModal(); return; }
    if (d.act === 'confirm-yes') {
      var m = state.modal;
      if (!m) return;
      if (m.kind === 'wrong-del') { deleteWrong(m.id); return; }
      if (m.kind === 'audio-del') { deleteAudio(m.dayId); return; }
      if (m.kind === 'sched-del') { deleteSched(m.id); return; }
      if (m.kind === 'child-pin-remove') { removeChildPin(m.profile); return; }
      closeModal(); return;
    }
    if (d.act === 'profile-gate-cancel') { cancelProfileGate(); return; }
    if (d.act === 'profile-menu') { toggleProfileMenu(); return; }

    if (!state.token) return;

    if (b.classList.contains('profile-opt') && d.profile) {
      state.profileMenuOpen = false;
      requestProfile(d.profile);
      renderProfileChip();
      return;
    }
    if (d.act === 'child-pin-remove' && d.cp) {
      var cpLab = PROFILE_LABEL[d.cp] || '';
      openConfirm({ title: cpLab + ' 프로필 PIN을 해제할까요?', body: '해제하면 ' + cpLab + ' 프로필을 PIN 없이 바로 열 수 있어요.', confirmLabel: '해제', kind: 'child-pin-remove', profile: d.cp });
      return;
    }
    if (d.tdel !== undefined) { deleteTodo(d.tdel); return; }
    if (d.hsubjDel !== undefined) { deleteHsubj(d.hsubjDel); return; }

    if (d.sdAdd !== undefined) {
      syncSchedDraft();
      if (state.sdEditId) {
        state.sdEditId = null; state.sdFormOpen = true; state.sdDraft = blankSchedDraft();
        renderSchedDrawer(); focusSchedForm(); return;
      }
      if (state.sdFormOpen) {
        state.sdFormOpen = false; state.sdDraft = null; renderSchedDrawer(); return;
      }
      state.sdFormOpen = true; state.sdDraft = blankSchedDraft();
      renderSchedDrawer(); focusSchedForm(); return;
    }
    if (d.sdDay !== undefined) {
      syncSchedDraft();
      var dw = Number(d.sdDay);
      var dd = state.sdDraft || blankSchedDraft();
      var pos = dd.days.indexOf(dw);
      if (pos >= 0) dd.days.splice(pos, 1); else dd.days.push(dw);
      dd.days.sort(function (a, b) { return SD_DAYS.indexOf(a) - SD_DAYS.indexOf(b); });
      state.sdDraft = dd;
      var on = dd.days.indexOf(dw) >= 0;
      b.classList.toggle('sel', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
      return;
    }
    if (d.sdFilter !== undefined) {
      state.sdFilter = d.sdFilter === 'all' ? 'all' : Number(d.sdFilter);
      renderSchedDrawer(); return;
    }
    if (d.sdWeek !== undefined) {
      var curW = Number(state.sdWeek) || 0;
      var nextW = d.sdWeek === '0' ? 0 : Math.max(-52, Math.min(52, curW + Number(d.sdWeek)));
      if (nextW !== curW) { state.sdWeek = nextW; renderSchedDrawer(false); }
      return;
    }
    if (d.sdEdit) {
      var ed = (state.S.sched || []).filter(function (x) { return x.id === d.sdEdit; })[0];
      if (!ed) return;
      state.sdEditId = ed.id; state.sdFormOpen = true; state.sdDraft = schedDraftFrom(ed);
      renderSchedDrawer(); focusSchedForm(); return;
    }
    if (d.sdDel !== undefined) {
      var dl = (state.S.sched || []).filter(function (x) { return x.id === d.sdDel; })[0];
      if (!dl) return;
      openConfirm({ title: '일정을 지울까요?', body: dl.name + ' 일정을 지워요.', confirmLabel: '지우기', kind: 'sched-del', id: dl.id });
      return;
    }
    if (d.sdCancel !== undefined) {
      state.sdFormOpen = false; state.sdEditId = null; state.sdDraft = null;
      renderSchedDrawer(); return;
    }

    if (d.play || d.up || d.del) {
      if (d.play) { playDay(d.play); return; }
      if (d.up) {
        if (state.uploading) return;
        state.uploadDay = d.up;
        try { fileInput.value = ''; } catch (e1) {}
        fileInput.click();
        return;
      }
      if (d.del) {
        openConfirm({ title: 'MP3를 지울까요?', body: '이 권의 MP3만 지워지고 학습 체크는 그대로 남아요.', confirmLabel: '지우기', kind: 'audio-del', dayId: d.del });
        return;
      }
    }
    if (d.series !== undefined) { state.ser = d.series; draw(); return; }
    if (d.plan) { saveBookPlan(d.plan); return; }
    if (d.mth) { saveMthPlan(d.mth); return; }
    if (d.es) { state.esub = d.es; state.ser = ''; draw(); return; }
    if (d.eadd !== undefined) { addEng(); return; }
    if (d.view) { state.view = d.view; state.month = state.sel.slice(0, 7); draw(); return; }
    if (d.ask) { toggleReq(d.ask); return; }
    if (d.keep) { delete state.S.req[d.keep]; redrawPersist(); return; }
    if (d.move) { moveTask(b, d.move); return; }
    if (d.back) { moveBack(d.back); return; }
    if (d.wdel !== undefined) {
      openConfirm({ title: '오답을 지울까요?', body: '지우면 오답 복습 일정에서도 빠져요.', confirmLabel: '지우기', kind: 'wrong-del', id: d.wdel });
      return;
    }
    if (d.s) { state.subj = d.s; draw(); return; }
    if (d.tab) {
      if (state.tab === '부모' && d.tab !== '부모') lockParent();
      state.tab = d.tab;
      state.kept = {};
      state.sel = todayKST();
      state.month = state.sel.slice(0, 7);
      draw();
      return;
    }
    if (d.do) { toggleDone(d.do); return; }
    if (d.day) { state.sel = d.day; state.month = state.sel.slice(0, 7); draw(); return; }
    if (d.mo) { shiftPeriod(Number(d.mo)); return; }
    if (d.add !== undefined) { addWrong(); return; }
  });

  document.addEventListener('change', function (e) {
    var t = e.target;
    if (!t || !t.matches) return;
    if (t.id === 'sd-kind') {
      syncSchedDraft();
      var isDate = t.value === 'date';
      var sf = t.closest('#sd-form');
      if (sf) {
        var wk = sf.querySelector('.sd-weekly');
        if (wk) wk.hidden = isDate;
        var dtb = sf.querySelector('.sd-date');
        if (dtb) dtb.hidden = !isDate;
        var dti = sf.querySelector('#sd-date');
        if (isDate && dti && !dti.value) {
          dti.value = state.sdDraft.date || todayKST();
          state.sdDraft.date = dti.value;
        }
      }
      return;
    }
    if (t.closest && t.closest('#sd-form')) { syncSchedDraft(); return; }
    if (t.id === 'st') { state.st = Number(t.value); draw(); return; }
    if (t.id === 'sc') { handleScChange(t); return; }
    if (t.id === 'el') { state.S.el = t.value; redrawPersist(); return; }
    if (t.hasAttribute('data-self')) {
      var id = t.getAttribute('data-self');
      if (t.value) state.S.self[id] = t.value; else delete state.S.self[id];
      persist();
      return;
    }
    if (t.hasAttribute('data-score')) { handleScoreChange(t); return; }
  });

  document.addEventListener('input', function (e) {
    var t = e.target;
    if (t && t.closest && t.closest('#sd-form')) { syncSchedDraft(); return; }
    if (t && t.matches && t.matches('input[data-pin]')) {
      var pv = String(t.value || '').replace(/\D/g, '').slice(0, 4);
      if (pv !== t.value) t.value = pv;
      return;
    }
    if (!t || t.id !== 'wm') return;
    state.lastMutationAt = 0;
  });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && e.target && e.target.matches && e.target.matches('input[data-score], input#sc')) {
      e.preventDefault();
      e.target.blur();
    }
    if (e.key === 'Escape') {
      if (state.modal) { closeModal(); return; }
      if (state.sdOpen) { closeSched(); return; }
      if (state.profileMenuOpen) { closeProfileMenu(true); return; }
    }
  });

  document.addEventListener('submit', function (e) {
    var sdForm = e.target.closest && e.target.closest('#sd-form');
    if (sdForm) { e.preventDefault(); saveSchedForm(); return; }
    var loginForm = e.target.closest && e.target.closest('#login-form');
    if (loginForm) { e.preventDefault(); submitLogin(loginForm); return; }
    if (!state.token) return;
    var pinForm = e.target.closest && e.target.closest('#pin-form');
    if (pinForm) { e.preventDefault(); submitPinForm(pinForm); return; }
    if (e.target.closest && e.target.closest('#todo-add-form')) { e.preventDefault(); addTodo(); return; }
    if (e.target.closest && e.target.closest('#hsubj-add-form')) { e.preventDefault(); addHsubj(); return; }
    if (e.target.closest && e.target.closest('#pin-parent-change-form')) { e.preventDefault(); changeParentPin(); return; }
    if (e.target.closest && e.target.closest('#pw-change-form')) { e.preventDefault(); changePassword(); return; }
    var childForm = e.target.closest && e.target.closest('[data-child-form]');
    if (childForm) { e.preventDefault(); setChildPin(childForm.dataset.childForm); return; }
  });

  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'visible') setTimeout(refreshFromServer, 50);
  });
  window.addEventListener('focus', function () { setTimeout(refreshFromServer, 50); });

  /* ---------- 시작 ---------- */
  async function boot() {
    fileInput = $('f');
    bindAudioEl();
    if (fileInput) {
      fileInput.addEventListener('change', function () {
        var dayId = state.uploadDay;
        state.uploadDay = null;
        var file = fileInput.files && fileInput.files[0];
        try { fileInput.value = ''; } catch (e) {}
        if (!dayId || !file) return;
        if (!/\.mp3$/i.test(file.name)) { toast('MP3 파일(.mp3)만 올릴 수 있어요.', 'err'); return; }
        var mime = String(file.type || '').toLowerCase();
        if (mime && AUDIO_ALLOWED_MIME.indexOf(mime) < 0) { toast('MP3 파일(.mp3)만 올릴 수 있어요.', 'err'); return; }
        if (file.size > MAX_AUDIO_BYTES) { toast('50MB 이하 MP3만 올릴 수 있어요.', 'err'); return; }
        uploadAudio(dayId, file);
      });
    }
    var plx = $('pl-x');
    if (plx) plx.addEventListener('click', function () {
      var a = audioEl();
      try { a.pause(); } catch (e) {}
      state.player.playing = false;
      $('pl').hidden = true;
    });

    var saved = null;
    try { saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null'); } catch (e) { saved = null; }
    if (saved && saved.token) {
      state.token = saved.token;
      state.username = saved.username || '';
      var me = await post('/api/auth', { action: 'me', token: saved.token });
      if (me.ok) {
        try {
          state.username = me.username || state.username;
          await loadData();
          setSaveState('saved');
          initProfileAfterLoad();
          draw();
          return;
        } catch (err) { /* 아래에서 로그인 화면 */ }
      }
      clearSession();
    }
    renderLogin();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
