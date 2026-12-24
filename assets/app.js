/* 하율 초졸 검정고시 학습계획 — 앱 본체
 * 로그인 전에는 어떤 학습 기록도 보여 주지 않는다. 모든 저장은 서버(가족 세션 토큰)를 거친다.
 */
(function () {
  'use strict';

  var C = window.HY_CURRICULUM;
  var STORAGE_KEY = 'hy.session.v1';
  var MAX_AUDIO_BYTES = 52428800;
  var SIGN_MARGIN_MS = 20000;

  var audioEl = document.getElementById('audio-el');
  var fileInput = document.getElementById('file-input');

  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  /* ---------- 날짜 (KST 기준) ---------- */
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function todayKST() {
    var d = new Date(Date.now() + 9 * 3600 * 1000);
    return d.toISOString().slice(0, 10);
  }
  function ymd(s) { var p = String(s).split('-'); return { y: Number(p[0]), m: Number(p[1]), d: Number(p[2]) }; }
  function addDays(s, n) {
    var p = ymd(s);
    var t = new Date(Date.UTC(p.y, p.m - 1, p.d) + n * 86400000);
    return t.toISOString().slice(0, 10);
  }
  function daysDiff(a, b) {
    var pa = ymd(a), pb = ymd(b);
    return Math.round((Date.UTC(pb.y, pb.m - 1, pb.d) - Date.UTC(pa.y, pa.m - 1, pa.d)) / 86400000);
  }
  function weekdayOf(s) {
    var p = ymd(s);
    return new Date(Date.UTC(p.y, p.m - 1, p.d)).getUTCDay();
  }
  var WD = ['일', '월', '화', '수', '목', '금', '토'];
  function fmtDateLong(s) {
    var p = ymd(s);
    return p.y + '년 ' + p.m + '월 ' + p.d + '일 (' + WD[weekdayOf(s)] + ')';
  }
  function fmtShortDate(s) {
    var p = ymd(s);
    return p.m + '월 ' + p.d + '일 (' + WD[weekdayOf(s)] + ')';
  }
  function fmtRange(s, e) {
    var a = ymd(s), b = ymd(e);
    if (a.y === b.y && a.m === b.m) return a.m + '월 ' + a.d + '일~' + b.d + '일';
    if (a.y === b.y) return a.m + '월 ' + a.d + '일~' + b.m + '월 ' + b.d + '일';
    return a.y + '년 ' + a.m + '월 ' + a.d + '일~' + b.y + '년 ' + b.m + '월 ' + b.d + '일';
  }
  function unitWindow(stage, idx) {
    if (!stage.weekly) return null;
    var start = addDays(stage.start, idx * 7);
    return { start: start, end: addDays(start, 5) };
  }
  function fmtTime(sec) {
    if (!isFinite(sec) || sec < 0) sec = 0;
    var m = Math.floor(sec / 60), s = Math.floor(sec % 60);
    return m + ':' + pad2(s);
  }

  /* ---------- 상태 ---------- */
  function emptyData() {
    return { units: {}, ssen: {}, wrong: [], english: {}, audio: {} };
  }

  var state = {
    token: null,
    username: null,
    tab: 'home',
    data: emptyData(),
    openStages: {},
    ssenOpen: false,
    wrongFilter: 'all',
    wrongSubject: 'all',
    audioCache: {},
    uploading: {},
    pendingUploadDay: null,
    player: { dayId: null, playing: false, needsReload: false, refreshing: false, renewing: false },
    modal: null,
    pending: 0,
    saveState: 'saved',
    loginMode: 'login',
    loginError: '',
    loginBusy: false
  };

  /* ---------- 서버 통신 ---------- */
  async function post(path, body) {
    var res;
    try {
      res = await fetch(path, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      });
    } catch (e) {
      return { ok: false, code: 'network' };
    }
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

  function sessionExpired() {
    clearSession();
    state.loginMode = 'login';
    state.loginError = '로그인이 만료됐어요. 다시 로그인해 주세요.';
    state.tab = 'home';
    renderLogin();
  }

  function clearSession() {
    state.token = null;
    state.username = null;
    state.data = emptyData();
    state.audioCache = {};
    state.uploading = {};
    state.wrongSubject = 'all';
    state.player = { dayId: null, playing: false, needsReload: false, refreshing: false, renewing: false };
    state.modal = null;
    renderModal();
    try { audioEl.pause(); audioEl.removeAttribute('src'); } catch (e) {}
    try { localStorage.removeItem(STORAGE_KEY); } catch (e2) {}
  }

  function saveSession(token, username) {
    state.token = token;
    state.username = username;
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify({ token: token, username: username })); } catch (e) {}
  }

  /* ---------- 저장 표시 ---------- */
  function setSaveState(s) {
    state.saveState = s;
    var chip = document.getElementById('save-chip');
    if (!chip) return;
    chip.dataset.state = s === 'saving' ? 'saving' : (s === 'error' ? 'error' : 'saved');
    chip.textContent = s === 'saving' ? '저장 중…' : (s === 'error' ? '저장 실패' : '저장됨');
  }

  async function withSaving(fn) {
    state.pending++;
    setSaveState('saving');
    try {
      var out = await fn();
      state.pending--;
      if (state.pending <= 0) { state.pending = 0; setSaveState('saved'); }
      return out;
    } catch (err) {
      state.pending--;
      if (state.pending <= 0) { state.pending = 0; setSaveState('error'); }
      throw err;
    }
  }

  /* ---------- 토스트 ---------- */
  var toastTimer = null;
  function toast(msg, kind) {
    var el = document.getElementById('toast');
    if (!el) return;
    el.textContent = msg;
    el.className = 'toast' + (kind === 'err' ? ' err' : '');
    el.hidden = false;
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.hidden = true; }, 3200);
  }

  /* ---------- 데이터 접근 ---------- */
  function unitKey(subject, stageId, unitId) { return subject + '|' + stageId + '|' + unitId; }

  function getUnit(subject, stage, unit) {
    var r = state.data.units[unitKey(subject, stage.id, unit.id)];
    if (r) return r;
    return { done: false, advanced: !!unit.rec, selfEval: null, score: null };
  }

  function subjectOf(n) {
    return (n && C.SUBJECTS[n.subject]) ? n.subject : 'math';
  }

  function wrongForUnit(subject, stageId, unitId) {
    return state.data.wrong.filter(function (n) {
      return subjectOf(n) === subject && n.stage === stageId && n.unit_id === unitId;
    });
  }

  function engDone(day) {
    var s = state.data.english[day.id];
    return !!(s && s.listen && s.workbook);
  }

  function lateEnglishDays(today) {
    return C.ENGLISH_DAYS.filter(function (d) { return d.date < today && !engDone(d); });
  }

  function sortedWrong(list) {
    return list.slice().sort(function (a, b) {
      if (a.solved !== b.solved) return a.solved ? 1 : -1;
      var ar = a.retry_date || '9999-12-31', br = b.retry_date || '9999-12-31';
      if (ar !== br) return ar < br ? -1 : 1;
      var ac = a.created_at || '', bc = b.created_at || '';
      if (ac === bc) return 0;
      return ac > bc ? -1 : 1;
    });
  }

  function subjectProgress(key) {
    var S = C.SUBJECTS[key];
    var total = 0, done = 0;
    S.stages.forEach(function (st) {
      st.units.forEach(function (u) {
        total++;
        if (getUnit(key, st, u).done) done++;
      });
    });
    return { total: total, done: done, pct: total ? Math.round(done / total * 100) : 0 };
  }

  function englishProgress() {
    var listen = 0, workbook = 0;
    C.ENGLISH_DAYS.forEach(function (d) {
      var s = state.data.english[d.id];
      if (s && s.listen) listen++;
      if (s && s.workbook) workbook++;
    });
    var total = C.ENGLISH_DAYS.length;
    return { listen: listen, workbook: workbook, total: total, pct: Math.round((listen + workbook) / (total * 2) * 100) };
  }

  function wrongCounts() {
    var remain = 0, done = 0;
    state.data.wrong.forEach(function (n) { if (n.solved) done++; else remain++; });
    return { remain: remain, done: done, total: remain + done };
  }

  /* ---------- 렌더: 로그인 ---------- */
  function renderLogin() {
    var screen = document.getElementById('login-screen');
    var app = document.getElementById('app');
    app.hidden = true;
    screen.hidden = false;
    var mode = state.loginMode;
    var err = state.loginError
      ? '<div class="form-err" role="alert" data-login-error>' + esc(state.loginError) + '</div>'
      : '<div id="login-err-box"></div>';
    screen.innerHTML =
      '<div class="login-card">' +
        '<div class="login-mark" aria-hidden="true">📚</div>' +
        '<h1 class="login-title">하율 초졸 검정고시<br>학습계획</h1>' +
        '<p class="login-goal">최종 목표 · ' + esc(C.FINAL_GOAL) + '</p>' +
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
            ? '우리 가족만 아는 아이디와 비밀번호로 들어가요. 로그인 전에는 학습 기록이 보이지 않아요.'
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
      case 'network': return '인터넷 연결을 확인하고 다시 시도해 주세요.';
      default: return '잠시 후 다시 시도해 주세요.';
    }
  }

  function showLoginError(msg) {
    state.loginError = msg;
    var box = document.querySelector('[data-login-error]');
    var holder = document.getElementById('login-err-box');
    if (box) { box.textContent = msg; return; }
    if (holder) { holder.innerHTML = '<div class="form-err" role="alert" data-login-error>' + esc(msg) + '</div>'; }
  }

  /* ---------- 렌더: 전체 ---------- */
  function render() {
    if (!state.token) { renderLogin(); return; }
    document.getElementById('login-screen').hidden = true;
    document.getElementById('app').hidden = false;
    var un = document.getElementById('user-name');
    if (un) un.textContent = state.username || '';
    renderTabbar();
    var main = document.getElementById('main');
    if (state.tab === 'home') main.innerHTML = renderHome();
    else if (state.tab === 'english') main.innerHTML = renderEnglish();
    else if (state.tab === 'wrong') main.innerHTML = renderWrongTab();
    else if (C.SUBJECTS[state.tab]) main.innerHTML = renderSubject(state.tab);
    else { state.tab = 'home'; main.innerHTML = renderHome(); }
    updatePlayerUI();
  }

  function renderTabbar() {
    var tabs = [
      { id: 'home', label: '홈' },
      { id: 'english', label: '영' },
      { id: 'math', label: '수' },
      { id: 'korean', label: '국' },
      { id: 'science', label: '과' },
      { id: 'social', label: '사' },
      { id: 'wrong', label: '오답' }
    ];
    document.getElementById('tabbar').innerHTML = tabs.map(function (t) {
      var on = state.tab === t.id;
      return '<button class="tab ' + (on ? 'active' : '') + '" type="button" data-act="go-tab" data-tab="' + t.id + '"' +
        ' aria-current="' + (on ? 'page' : 'false') + '"><span class="tab-dot"></span><span class="tab-label">' + t.label + '</span></button>';
    }).join('');
  }

  function goTab(tab) {
    if (!C.SUBJECTS[tab] && ['home', 'english', 'wrong'].indexOf(tab) < 0) return;
    state.tab = tab;
    render();
    try { window.scrollTo(0, 0); } catch (e) {}
    // 영어 탭에 들어올 때마다 오늘 날짜 카드(기간 밖이면 가장 가까운 날짜)로 자동 이동
    if (tab === 'english') setTimeout(scrollEnglishToToday, 0);
  }

  function scrollEnglishToToday() {
    var today = todayKST();
    var days = C.ENGLISH_DAYS;
    var target = null;
    for (var i = 0; i < days.length; i++) {
      if (days[i].date === today) { target = days[i]; break; }
    }
    if (!target) {
      var bestDiff = Infinity;
      days.forEach(function (d) {
        var diff = Math.abs(daysDiff(d.date, today));
        if (diff < bestDiff) { bestDiff = diff; target = d; }
      });
    }
    if (!target) return;
    var el = document.querySelector('.day[data-date="' + target.date + '"]');
    if (el && el.scrollIntoView) {
      try { el.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (e) { el.scrollIntoView(); }
    }
  }

  function gotoSsen() {
    state.ssenOpen = true;
    state.tab = 'math';
    render();
    var el = document.querySelector('[data-ssen]');
    if (el && el.scrollIntoView) {
      try { el.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch (e) { el.scrollIntoView(); }
    } else {
      try { window.scrollTo(0, 0); } catch (e2) {}
    }
  }

  /* ---------- 홈: 오늘 할 일 ---------- */
  function englishHomePlan(today) {
    var days = C.ENGLISH_DAYS;
    var exact = null;
    for (var i = 0; i < days.length; i++) if (days[i].date === today) exact = days[i];
    if (exact) return { mode: 'today', day: exact };
    if (today < days[0].date) return { mode: 'upcoming', day: days[0] };
    var left = [];
    for (i = 0; i < days.length; i++) if (days[i].date <= today && !engDone(days[i])) left.push(days[i]);
    if (left.length) return { mode: 'late', day: left[left.length - 1], left: left.length };
    return { mode: 'clear', day: null, left: 0 };
  }

  function mathHomePlan(today) {
    var S = C.SUBJECTS.math;
    for (var i = 0; i < S.stages.length; i++) {
      var st = S.stages[i];
      if (!st.weekly) continue;
      if (today >= st.start && today <= st.end) {
        var idx = Math.floor(daysDiff(st.start, today) / 7);
        if (idx < 0) idx = 0;
        if (idx >= st.units.length) idx = st.units.length - 1;
        return { mode: 'now', stage: st, unit: st.units[idx], window: unitWindow(st, idx) };
      }
      if (today < st.start) {
        return { mode: 'upcoming', stage: st, unit: st.units[0], window: unitWindow(st, 0) };
      }
    }
    return { mode: 'done' };
  }

  function ssenHomePlan(today) {
    var books = C.SSEN.books;
    var i, p;
    for (i = 0; i < books.length; i++) {
      p = books[i].period.split(' ~ ');
      if (today >= p[0] && today <= p[1]) return { mode: 'now', book: books[i] };
    }
    for (i = 0; i < books.length; i++) {
      if (today < books[i].period.split(' ~ ')[0]) return { mode: 'upcoming', book: books[i] };
    }
    return { mode: 'done', book: books[books.length - 1] };
  }

  function renderTodayCard(today) {
    var late = lateEnglishDays(today);
    var eng = englishHomePlan(today);
    var math = mathHomePlan(today);
    var ssen = ssenHomePlan(today);
    var html = '<section class="today-card" data-today-card>' +
      '<div class="today-head">' +
        '<div><h3 class="today-title">오늘 할 일</h3><div class="today-date">' + esc(fmtShortDate(today)) + '</div></div>' +
        (late.length
          ? '<button class="late-badge" type="button" data-act="go-tab" data-tab="english" data-home-late>밀린 영어 ' + late.length + '일</button>'
          : '') +
      '</div>';

    // 1) 영어 — 오늘 날짜의 집중듣기·워크북
    html += '<div class="today-item" data-today-item="english">';
    if (eng.mode === 'today' || eng.mode === 'late') {
      var d = eng.day;
      var st = state.data.english[d.id] || { listen: false, workbook: false };
      html += '<div class="today-item-head">' +
          '<span class="subj-badge s-eng">영</span>' +
          '<span class="today-item-title">' + esc(d.title) + '</span>' +
          (eng.mode === 'late' ? '<span class="mini-tag late">마감 지남</span>' : '') +
        '</div>' +
        '<div class="today-checks">' +
          '<button class="check-pill ' + (st.listen ? 'on' : '') + '" type="button" data-act="eng-check" data-day="' + d.id + '" data-kind="listen" aria-pressed="' + !!st.listen + '">' +
            '<span class="box" aria-hidden="true">✓</span>집중듣기</button>' +
          '<button class="check-pill ' + (st.workbook ? 'on' : '') + '" type="button" data-act="eng-check" data-day="' + d.id + '" data-kind="workbook" aria-pressed="' + !!st.workbook + '">' +
            '<span class="box" aria-hidden="true">✓</span>워크북</button>' +
        '</div>';
    } else if (eng.mode === 'upcoming') {
      html += '<div class="today-item-head">' +
          '<span class="subj-badge s-eng">영</span>' +
          '<span class="today-item-title">' + esc(fmtShortDate(eng.day.date)) + ' 시작 · ' + esc(eng.day.title) + '</span>' +
        '</div>' +
        '<div class="today-note">영어는 아직 시작 전이에요 · ' + esc(fmtShortDate(C.ENGLISH.deadline)) + ' 마감</div>';
    } else {
      html += '<div class="today-item-head">' +
          '<span class="subj-badge s-eng">영</span>' +
          '<span class="today-item-title">영어 15일 모두 완료</span>' +
        '</div>';
    }
    html += '</div>';

    // 2) 수학 — 이번 주 단원 완료 체크 (시작 전이면 다가오는 첫 단원 안내)
    html += '<div class="today-item" data-today-item="math">';
    if (math.mode === 'now') {
      var mu = getUnit('math', math.stage, math.unit);
      html += '<div class="today-item-head">' +
          '<span class="subj-badge s-math">수</span>' +
          '<span class="today-item-title">' + esc(math.stage.name) + ' · ' + esc(math.unit.name) + '</span>' +
          '<span class="mini-tag now">이번 주</span>' +
        '</div>' +
        '<div class="today-item-foot">' +
          '<div class="ctrl">' +
            '<button class="check-btn ' + (mu.done ? 'on' : '') + '" type="button" data-act="unit-done" data-subject="math" data-stage="' + math.stage.id + '" data-unit="' + esc(math.unit.id) + '" aria-pressed="' + mu.done + '" aria-label="' + esc(math.unit.name) + ' 완료 체크">✓</button>' +
            '<span class="done-label">완료</span>' +
          '</div>' +
          (math.window ? '<span class="today-when">' + esc(fmtRange(math.window.start, math.window.end)) + '</span>' : '') +
          '<button class="mini-link" type="button" data-act="go-tab" data-tab="math">수학 탭 ›</button>' +
        '</div>';
    } else if (math.mode === 'upcoming') {
      var p = ymd(math.stage.start);
      html += '<div class="today-item-head">' +
          '<span class="subj-badge s-math">수</span>' +
          '<span class="today-item-title">' + p.m + '월 ' + p.d + '일 시작 · ' + esc(math.stage.name) + ' 첫 단원 ' + esc(math.unit.name) + '</span>' +
        '</div>' +
        '<div class="today-item-foot">' +
          (math.window ? '<span class="today-when">첫 주 ' + esc(fmtRange(math.window.start, math.window.end)) + '</span>' : '') +
          '<button class="mini-link" type="button" data-act="go-tab" data-tab="math">수학 탭 ›</button>' +
        '</div>';
    } else {
      html += '<div class="today-item-head">' +
          '<span class="subj-badge s-math">수</span>' +
          '<span class="today-item-title">주간 일정이 끝났어요 · 6단계 기출을 월별로 챙겨요</span>' +
        '</div>' +
        '<div class="today-item-foot">' +
          '<button class="mini-link" type="button" data-act="go-tab" data-tab="math">수학 탭 ›</button>' +
        '</div>';
    }
    html += '</div>';

    // 3) 쎈 연산 — 오늘 기간의 책 안내 + 완료 체크 + 바로가기
    var sb = ssen.book;
    var sdone = !!(state.data.ssen[sb.id] && state.data.ssen[sb.id].done);
    var sp = sb.period.split(' ~ ');
    html += '<div class="today-item" data-today-item="ssen">' +
      '<div class="today-item-head">' +
        '<span class="subj-badge s-ssen">쎈</span>' +
        '<span class="today-item-title">' + esc(sb.name) + '</span>' +
        '<span class="mini-tag ' + (ssen.mode === 'now' ? 'now' : '') + '">' + (ssen.mode === 'now' ? '오늘 기간' : (ssen.mode === 'upcoming' ? esc(fmtShortDate(sp[0])) + ' 시작' : '끝')) + '</span>' +
      '</div>' +
      '<div class="today-item-foot">' +
        '<div class="ctrl">' +
          '<button class="check-btn ' + (sdone ? 'on' : '') + '" type="button" data-act="ssen-check" data-book="' + sb.id + '" aria-pressed="' + sdone + '" aria-label="' + esc(sb.name) + ' 완료 체크">✓</button>' +
          '<span class="done-label">완료</span>' +
        '</div>' +
        '<span class="today-when">' + esc(fmtRange(sp[0], sp[1])) + '</span>' +
        '<button class="mini-link" type="button" data-act="ssen-goto">바로가기 ›</button>' +
      '</div>' +
    '</div>';

    html += '</section>';
    return html;
  }

  /* ---------- 렌더: 홈 ---------- */
  function renderHome() {
    var today = todayKST();
    var ep = englishProgress();
    var wc = wrongCounts();
    var tiles = [];

    tiles.push(
      '<button class="home-tile t-eng" type="button" data-act="go-tab" data-tab="english">' +
        '<span class="tile-top"><span class="tile-ico">Aa</span><span class="tile-arrow">›</span></span>' +
        '<span class="tile-name">영어</span>' +
        '<span class="tile-sub">집중듣기 ' + ep.listen + '/' + ep.total + ' · 워크북 ' + ep.workbook + '/' + ep.total + '</span>' +
        '<span class="tile-bar"><span class="bar"><span style="width:' + ep.pct + '%"></span></span></span>' +
      '</button>'
    );
    C.SUBJECT_ORDER.forEach(function (key) {
      var S = C.SUBJECTS[key];
      var p = subjectProgress(key);
      tiles.push(
        '<button class="home-tile t-' + key + '" type="button" data-act="go-tab" data-tab="' + key + '">' +
          '<span class="tile-top"><span class="tile-ico">' + esc(S.emoji || S.tab) + '</span><span class="tile-arrow">›</span></span>' +
          '<span class="tile-name">' + esc(S.name) + '</span>' +
          '<span class="tile-sub">' + p.pct + '% · 완료 ' + p.done + '/' + p.total + '</span>' +
          '<span class="tile-bar"><span class="bar"><span style="width:' + p.pct + '%"></span></span></span>' +
        '</button>'
      );
    });
    tiles.push(
      '<button class="home-tile t-wrong" type="button" data-act="go-tab" data-tab="wrong">' +
        '<span class="tile-top"><span class="tile-ico">!</span><span class="tile-arrow">›</span></span>' +
        '<span class="tile-name">오답노트</span>' +
        '<span class="tile-sub">남은 오답 ' + wc.remain + '개 · 전체 ' + wc.total + '개</span>' +
        '<span class="tile-bar"><span class="bar amber"><span style="width:' + (wc.total ? Math.round(wc.done / wc.total * 100) : 0) + '%"></span></span></span>' +
      '</button>'
    );

    return '' +
      '<section class="goal-card" data-goal>' +
        '<div>' +
          '<div class="goal-label">최종 목표</div>' +
          '<div class="goal-title">' + esc(C.FINAL_GOAL) + '</div>' +
          '<div class="goal-today">오늘 ' + fmtDateLong(today) + '</div>' +
        '</div>' +
        '<div class="goal-mark" aria-hidden="true">🌱</div>' +
      '</section>' +
      renderTodayCard(today) +
      '<div class="home-grid">' + tiles.join('') + '</div>' +
      '<p class="cur-note" data-curriculum-note>' + esc(C.CURRICULUM_NOTE) + '</p>';
  }

  /* ---------- 렌더: 과목 ---------- */
  function renderSubject(key) {
    var S = C.SUBJECTS[key];
    var p = subjectProgress(key);
    var today = todayKST();
    var html = '<div class="page-head"><h2 class="page-title">' + esc(S.name) + '</h2>' +
      '<span class="page-sub">완료 ' + p.done + ' / ' + p.total + ' · ' + p.pct + '%</span></div>';
    html += '<div class="card subject-top">' +
      '<div class="subject-top-row"><span class="page-sub">6단계 진행</span><span class="checkpoint-text">' + p.pct + '%</span></div>' +
      '<div class="bar"><span style="width:' + p.pct + '%"></span></div></div>';
    if (S.notice) {
      html += '<div class="notice-card" data-notice="' + key + '"><span class="n-ico" aria-hidden="true">📌</span><span>' + esc(S.notice) + '</span></div>';
    }
    html += '<div class="stage-list">' + S.stages.map(function (st) { return renderStage(key, st, today); }).join('') + '</div>';
    if (key === 'math') html += renderSsen();
    return html;
  }

  function renderStage(subject, st, today) {
    var open = state.openStages[subject] === st.id;
    var total = st.units.length;
    var done = 0;
    st.units.forEach(function (u) { if (getUnit(subject, st, u).done) done++; });
    var pct = total ? Math.round(done / total * 100) : 0;
    var html = '<section class="stage ' + (open ? 'open' : '') + '" data-stage-card="' + st.id + '">' +
      '<button class="stage-head" type="button" data-act="stage-toggle" data-subject="' + subject + '" data-stage="' + st.id + '" aria-expanded="' + open + '">' +
        '<span class="stage-left"><span class="stage-name">' + esc(st.name) + '</span><span class="stage-period">' + esc(st.period) + '</span></span>' +
        '<span class="stage-right"><span class="stage-prog"><span class="stage-count">' + done + ' / ' + total + ' 완료</span>' +
          '<span class="bar"><span style="width:' + pct + '%"></span></span></span>' +
          '<span class="chev" aria-hidden="true">▾</span></span>' +
      '</button>';
    if (open) {
      html += '<div class="stage-body">' +
        '<div class="stage-info">' +
          '<div class="kv"><span class="k">기간</span><span class="v">' + esc(st.period) + '</span></div>' +
          '<div class="kv"><span class="k">학습 방법</span><span class="v">' + esc(st.method) + '</span></div>' +
        '</div>' +
        '<div class="checkpoint-row"><span class="checkpoint-text">체크포인트 ' + done + ' / ' + total + '</span>' +
          '<div class="bar"><span style="width:' + pct + '%"></span></div></div>' +
        '<div class="unit-list">' +
          st.units.map(function (u, i) { return renderUnit(subject, st, u, i, today); }).join('') +
        '</div>' +
        (st.id === 6 ? '<p class="cur-note stage-note" data-curriculum-note>' + esc(C.CURRICULUM_NOTE) + '</p>' : '') +
      '</div>';
    }
    html += '</section>';
    return html;
  }

  function renderUnit(subject, st, u, idx, today) {
    var S = C.SUBJECTS[subject];
    var us = getUnit(subject, st, u);
    var w = unitWindow(st, idx);
    var isNow = !!(w && today >= w.start && today <= w.end);
    var periodLabel = w ? fmtRange(w.start, w.end) : (u.start && u.end ? fmtRange(u.start, u.end) : '');
    var low = !!(subject === 'math' && typeof us.score === 'number' && us.score < 80);
    var notes = wrongForUnit(subject, st.id, u.id);

    var attrs = ' data-subject="' + subject + '" data-stage="' + st.id + '" data-unit="' + esc(u.id) + '"';
    var html = '<article class="unit ' + (us.done ? 'done' : '') + '" data-unit-card="' + subject + ':' + st.id + ':' + esc(u.id) + '">' +
      '<div class="unit-head"><div class="unit-title-row">' +
        '<span class="unit-num">' + (idx + 1) + '</span>' +
        '<h4 class="unit-name">' + esc(u.name) + '</h4>' +
        (u.rec ? '<span class="badge rec ' + (us.advanced ? '' : 'off') + '">심화 추천</span>' : '') +
        (isNow ? '<span class="badge now">이번 주</span>' : '') +
        (periodLabel ? '<span class="unit-period">' + esc(periodLabel) + '</span>' : '') +
      '</div></div>' +
      '<div class="unit-controls">' +
        '<div class="ctrl">' +
          '<button class="check-btn ' + (us.done ? 'on' : '') + '" type="button" data-act="unit-done"' + attrs +
            ' aria-pressed="' + us.done + '" aria-label="' + esc(u.name) + ' 완료 체크">✓</button>' +
          '<span class="done-label">완료</span>' +
        '</div>' +
        '<div class="ctrl">' +
          '<button class="adv-toggle ' + (us.advanced ? 'on' : '') + '" type="button" data-act="unit-adv"' + attrs +
            ' aria-pressed="' + us.advanced + '"><span class="toggle-dot" aria-hidden="true">✓</span>심화 <span>' + (us.advanced ? '켜짐' : '꺼짐') + '</span></button>' +
        '</div>' +
        '<div class="ctrl">' +
          '<span class="ctrl-label">자가평가</span>' +
          '<div class="seg" role="group" aria-label="자가평가">' +
            '<button type="button" class="' + (us.selfEval === 'good' ? 'on' : '') + '" data-act="unit-eval" data-eval="good"' + attrs + ' aria-pressed="' + (us.selfEval === 'good') + '">잘함</button>' +
            '<button type="button" class="' + (us.selfEval === 'ok' ? 'on' : '') + '" data-act="unit-eval" data-eval="ok"' + attrs + ' aria-pressed="' + (us.selfEval === 'ok') + '">보통</button>' +
            '<button type="button" class="' + (us.selfEval === 'hard' ? 'on' : '') + '" data-act="unit-eval" data-eval="hard"' + attrs + ' aria-pressed="' + (us.selfEval === 'hard') + '">어려움</button>' +
          '</div>' +
        '</div>' +
        '<div class="ctrl score-wrap">' +
          '<label>단원평가 <input class="score-input" type="number" inputmode="numeric" min="0" max="100" step="1" value="' + (us.score == null ? '' : us.score) + '"' +
            ' data-score-input data-subject="' + subject + '" data-stage="' + st.id + '" data-unit="' + esc(u.id) + '" aria-label="' + esc(u.name) + ' 단원평가 점수"> 점</label>' +
        '</div>' +
      '</div>' +
      '<div class="score-msg" data-score-msg hidden></div>' +
      (low ? '<div class="low-score" data-low-score>⚠ 80점 미만 · 월요일 오답 재풀이 후 진도 · 그 주 심화 건너뜀</div>' : '');

    // 오답 기록은 수학·국어·과학·사회 모든 단원 아래에 있다
    html += '<div class="wrong-zone" data-wrong-zone="' + st.id + ':' + esc(u.id) + '" data-wrong-subject="' + subject + '">' +
      '<div class="wrong-zone-head">' +
        '<span class="wrong-zone-title">오답 기록</span><span class="wrong-count">' + notes.length + '개</span>' +
        '<button class="btn small" type="button" data-act="wrong-add" data-subject="' + subject + '" data-stage="' + st.id + '" data-unit="' + esc(u.id) + '">+ 오답 추가</button>' +
      '</div>' +
      (notes.length
        ? notes.map(function (n) { return noteCard(n, false); }).join('')
        : '<div class="empty-note">아직 적은 오답이 없어요.</div>') +
    '</div>';
    html += '</article>';
    return html;
  }

  function subjectBadge(n) {
    var key = subjectOf(n);
    var S = C.SUBJECTS[key];
    return '<span class="subj-badge s-' + key + '" data-subj-badge="' + key + '">' + esc(S.tab) + '</span>';
  }

  function noteCard(n, showUnit) {
    var today = todayKST();
    var overdue = !n.solved && n.retry_date && n.retry_date < today;
    return '<article class="note ' + (n.solved ? 'solved' : '') + '" data-note="' + esc(n.id) + '" data-note-subject="' + subjectOf(n) + '">' +
      (showUnit ? '<div class="note-label">' + subjectBadge(n) + ' <span class="note-unit-label">' + esc(n.stage_name || (n.stage + '단계')) + ' · ' + esc(n.unit_name || n.unit_id) + '</span></div>' : '') +
      '<div class="note-problem">' + esc(n.problem) + '</div>' +
      (n.reason ? '<div class="note-reason">' + esc(n.reason) + '</div>' : '') +
      '<div class="note-meta">' +
        '<span class="' + (overdue ? 'due-soon' : '') + '">' + (n.retry_date ? '다시 풀 날짜 ' + esc(n.retry_date) + (overdue ? ' · 지났어요' : '') : '다시 풀 날짜 없음') + '</span>' +
        (n.solved ? '<span>· 다 풀었어요</span>' : '') +
      '</div>' +
      '<div class="note-actions">' +
        '<button class="solve-toggle ' + (n.solved ? 'on' : '') + '" type="button" data-act="wrong-toggle" data-id="' + esc(n.id) + '" aria-pressed="' + n.solved + '">' +
          '<span class="box" aria-hidden="true">✓</span>다시 풀었어요</button>' +
        '<span class="spacer"></span>' +
        '<button class="icon-btn" type="button" data-act="wrong-edit" data-id="' + esc(n.id) + '">수정</button>' +
        '<button class="icon-btn danger" type="button" data-act="wrong-delete" data-id="' + esc(n.id) + '">삭제</button>' +
      '</div>' +
    '</article>';
  }

  function renderSsen() {
    var S = C.SSEN;
    var done = S.books.filter(function (b) { return state.data.ssen[b.id] && state.data.ssen[b.id].done; }).length;
    var html = '<section class="ssen ' + (state.ssenOpen ? 'open' : '') + '" data-ssen>' +
      '<button class="ssen-head" type="button" data-act="ssen-toggle" aria-expanded="' + state.ssenOpen + '">' +
        '<span><span class="ssen-title">쎈 연산</span><br><span class="ssen-sub">' + done + ' / ' + S.books.length + '권 완료 · 눌러서 ' + (state.ssenOpen ? '접기' : '펼치기') + '</span></span>' +
        '<span class="chev" aria-hidden="true">▾</span>' +
      '</button>';
    if (state.ssenOpen) {
      html += '<div class="ssen-body"><div class="ssen-guide">' + esc(S.guide) + '</div>' +
        S.books.map(function (b) {
          var d = !!(state.data.ssen[b.id] && state.data.ssen[b.id].done);
          return '<div class="ssen-book ' + (d ? 'done' : '') + '" data-ssen-book="' + b.id + '">' +
            '<div class="ssen-book-info"><span class="ssen-book-name">' + esc(b.name) + '</span>' +
              '<span class="ssen-book-period">' + esc(b.period) + '</span></div>' +
            '<button class="check-btn ' + (d ? 'on' : '') + '" type="button" data-act="ssen-check" data-book="' + b.id + '" aria-pressed="' + d + '" aria-label="' + esc(b.name) + ' 완료 체크">✓</button>' +
          '</div>';
        }).join('') + '</div>';
    }
    html += '</section>';
    return html;
  }

  /* ---------- 렌더: 영어 ---------- */
  function renderEnglish() {
    var E = C.ENGLISH;
    var ep = englishProgress();
    var audioCount = Object.keys(state.data.audio).length;
    var late = lateEnglishDays(todayKST());
    var html = '<div class="page-head"><h2 class="page-title">영어</h2>' +
      '<span class="page-sub">집중듣기 ' + ep.listen + '/' + ep.total + ' · 워크북 ' + ep.workbook + '/' + ep.total + '</span></div>' +
      '<div class="card eng-guide"><div class="eng-guide-main">' + esc(E.guide) +
        ' <span class="eng-guide-deadline">· 마감 ' + esc(E.deadline) + '</span></div></div>' +
      '<div class="eng-summary">' +
        '<span class="sum-chip">집중듣기 <b>' + ep.listen + '/' + ep.total + '</b></span>' +
        '<span class="sum-chip">워크북 <b>' + ep.workbook + '/' + ep.total + '</b></span>' +
        '<span class="sum-chip">MP3 <b>' + audioCount + '/' + ep.total + '</b></span>' +
        (late.length ? '<span class="sum-chip late-chip" data-eng-late-count>밀린 영어 <b>' + late.length + '일</b></span>' : '') +
      '</div>';
    E.groups.forEach(function (g) {
      html += '<section class="eng-group ' + (g.deadline ? 'deadline' : '') + '" data-eng-group="' + g.id + '">' +
        '<div class="eng-group-head"><h3 class="eng-group-title">' + esc(g.title) + '</h3>' +
          '<span class="eng-group-range">' + esc(g.range) + '</span></div>' +
        '<div class="eng-days">' + g.days.map(renderDay).join('') + '</div></section>';
    });
    return html;
  }

  function renderDay(d) {
    var st = state.data.english[d.id] || { listen: false, workbook: false };
    var audio = state.data.audio[d.id] || null;
    var allDone = !!(st.listen && st.workbook);
    var late = d.date < todayKST() && !allDone;
    var uploading = !!state.uploading[d.id];
    var active = state.player.dayId === d.id;
    var playing = active && state.player.playing;
    var needsReload = active && state.player.needsReload;

    var html = '<article class="day ' + (allDone ? 'all-done' : '') + (late ? ' late' : '') + '" data-day="' + d.id + '" data-date="' + d.date + '">' +
      '<div class="day-head">' +
        '<div class="day-left"><span class="day-date">' + fmtShortDate(d.date) + '</span>' +
          '<span class="day-title">' + esc(d.title) + '</span></div>' +
        '<div class="day-badges">' +
          (late ? '<span class="day-badge late" data-late-badge>밀림</span>' : '') +
          (d.deadline
            ? '<span class="day-badge deadline">마감 01-05</span>'
            : (allDone ? '<span class="day-badge done">완료</span>' : '')) +
        '</div>' +
      '</div>' +
      '<div class="day-checks">' +
        '<button class="check-pill ' + (st.listen ? 'on' : '') + '" type="button" data-act="eng-check" data-day="' + d.id + '" data-kind="listen" aria-pressed="' + !!st.listen + '">' +
          '<span class="box" aria-hidden="true">✓</span>집중듣기</button>' +
        '<button class="check-pill ' + (st.workbook ? 'on' : '') + '" type="button" data-act="eng-check" data-day="' + d.id + '" data-kind="workbook" aria-pressed="' + !!st.workbook + '">' +
          '<span class="box" aria-hidden="true">✓</span>워크북</button>' +
      '</div>' +
      '<div class="audio-row">';

    if (uploading) {
      html += '<div class="audio-uploading" data-uploading>MP3를 올리는 중이에요…</div>';
    } else if (audio) {
      var cur = active ? (audioEl.currentTime || 0) : 0;
      var dur = active && isFinite(audioEl.duration) ? audioEl.duration : 0;
      html += '<div class="player" data-player="' + d.id + '">' +
        '<button class="play-btn" type="button" data-act="audio-play" data-day="' + d.id + '" aria-label="' + (playing ? '일시정지' : '재생') + '">' + (playing ? '⏸' : '▶') + '</button>' +
        '<div class="player-mid">' +
          '<input class="range" type="range" min="0" max="1000" step="1" value="' + (dur ? Math.round(cur / dur * 1000) : 0) + '" data-act="audio-seek" data-day="' + d.id + '" aria-label="재생 위치">' +
          '<div class="player-time"><span data-cur>' + fmtTime(cur) + '</span> / <span data-dur>' + fmtTime(dur) + '</span>' +
            '<span class="pname">' + esc(audio.file_name || 'MP3') + '</span></div>' +
        '</div>' +
        '<button class="icon-btn" type="button" data-act="audio-upload" data-day="' + d.id + '">교체</button>' +
        '<button class="icon-btn danger" type="button" data-act="audio-delete" data-day="' + d.id + '">삭제</button>' +
      '</div>';
      if (needsReload) {
        html += '<div class="audio-error" data-audio-error><span>재생 주소를 다시 불러오지 못했어요.</span>' +
          '<button class="btn small" type="button" data-act="audio-reload" data-day="' + d.id + '">다시 불러오기</button></div>';
      }
    } else {
      html += '<div class="audio-none">' +
        '<button class="btn" type="button" data-act="audio-upload" data-day="' + d.id + '">MP3 올리기</button>' +
        '<span class="audio-hint">MP3 파일 · 50MB 이하</span>' +
      '</div>';
    }
    html += '</div></article>';
    return html;
  }

  /* ---------- 렌더: 오답 탭 ---------- */
  function renderWrongTab() {
    var all = sortedWrong(state.data.wrong);
    var remain = all.filter(function (n) { return !n.solved; });
    var done = all.filter(function (n) { return n.solved; });
    var f = state.wrongFilter;
    var sf = state.wrongSubject || 'all';
    var statusList = f === 'remain' ? remain : (f === 'done' ? done : all);
    var list = statusList.filter(function (n) { return sf === 'all' || subjectOf(n) === sf; });
    var subjectCounts = { all: statusList.length };
    C.SUBJECT_ORDER.forEach(function (k) {
      subjectCounts[k] = statusList.filter(function (n) { return subjectOf(n) === k; }).length;
    });

    var html = '<div class="page-head"><h2 class="page-title">오답노트</h2>' +
      '<span class="page-sub">남은 오답 ' + remain.length + ' · 완료 ' + done.length + '</span></div>' +
      '<div class="wrong-top">' +
        '<p class="wrong-guide">수학·국어·과학·사회 단원 아래에서 적은 오답을 한곳에 모아 봐요.</p>' +
        '<button class="btn primary small wrong-add-btn" type="button" data-act="wrong-add-new">+ 오답 추가</button>' +
      '</div>' +
      '<div class="filter-row" role="tablist" aria-label="오답 상태 거르기">' +
        '<button class="filter-btn ' + (f === 'all' ? 'on' : '') + '" type="button" data-act="wrong-filter" data-filter="all" aria-pressed="' + (f === 'all') + '">전체 ' + all.length + '</button>' +
        '<button class="filter-btn ' + (f === 'remain' ? 'on' : '') + '" type="button" data-act="wrong-filter" data-filter="remain" aria-pressed="' + (f === 'remain') + '">남은 오답 ' + remain.length + '</button>' +
        '<button class="filter-btn ' + (f === 'done' ? 'on' : '') + '" type="button" data-act="wrong-filter" data-filter="done" aria-pressed="' + (f === 'done') + '">완료 ' + done.length + '</button>' +
      '</div>' +
      '<div class="filter-row subj-filter" role="tablist" aria-label="오답 과목 거르기">' +
        '<button class="filter-btn ' + (sf === 'all' ? 'on' : '') + '" type="button" data-act="wrong-subject" data-subject="all" aria-pressed="' + (sf === 'all') + '">전체 ' + subjectCounts.all + '</button>' +
        C.SUBJECT_ORDER.map(function (k) {
          return '<button class="filter-btn ' + (sf === k ? 'on' : '') + '" type="button" data-act="wrong-subject" data-subject="' + k + '" aria-pressed="' + (sf === k) + '">' + esc(C.SUBJECTS[k].tab) + ' ' + subjectCounts[k] + '</button>';
        }).join('') +
      '</div>' +
      '<div class="wrong-tab-list" data-wrong-list>';
    if (!list.length) {
      var msg;
      if (sf !== 'all') msg = '이 과목에는 ' + (f === 'remain' ? '남은 ' : (f === 'done' ? '완료한 ' : '')) + '오답이 없어요.';
      else msg = f === 'remain' ? '남은 오답이 없어요! 🎉' : (f === 'done' ? '완료한 오답이 없어요.' : '아직 오답이 없어요. 위의 + 오답 추가 또는 과목 단원 아래에서 오답을 적어 보세요.');
      html += '<div class="empty">' + msg + '</div>';
    } else {
      html += list.map(function (n) { return noteCard(n, true); }).join('');
    }
    html += '</div>';
    return html;
  }

  /* ---------- 모달 ---------- */
  function subjectOptions(selected) {
    return C.SUBJECT_ORDER.map(function (k) {
      return '<option value="' + k + '"' + (k === selected ? ' selected' : '') + '>' + esc(C.SUBJECTS[k].name) + '</option>';
    }).join('');
  }
  function stageOptions(S, selected) {
    return S.stages.map(function (st) {
      return '<option value="' + st.id + '"' + (st.id === selected ? ' selected' : '') + '>' + esc(st.name) + '</option>';
    }).join('');
  }
  function unitOptions(st, selected) {
    return st.units.map(function (u) {
      return '<option value="' + esc(u.id) + '"' + (u.id === selected ? ' selected' : '') + '>' + esc(u.name) + '</option>';
    }).join('');
  }

  function renderModal() {
    var root = document.getElementById('modal-root');
    var m = state.modal;
    if (!m) {
      root.innerHTML = '';
      document.body.style.overflow = '';
      return;
    }
    document.body.style.overflow = 'hidden';
    if (m.type === 'wrong') {
      var n = m.note || null;
      var isEdit = !!n;
      var pick = !isEdit && !!m.pick;
      var subjKey = isEdit ? subjectOf(n) : (C.SUBJECTS[m.subject] ? m.subject : 'math');
      var MS = C.SUBJECTS[subjKey];
      var stageId = isEdit ? n.stage : (m.stage ? Number(m.stage) : MS.stages[0].id);
      var stObj = MS.stages.find(function (s) { return s.id === stageId; }) || MS.stages[0];
      var unitId = isEdit ? n.unit_id : (m.unitId || stObj.units[0].id);
      var uObj = stObj.units.find(function (x) { return x.id === unitId; }) || stObj.units[0];
      var subLine = isEdit
        ? subjectBadge(n) + ' <span>' + esc(n.stage_name || (n.stage + '단계')) + ' · ' + esc(n.unit_name || n.unit_id) + '</span>'
        : (pick ? '' : subjectBadge({ subject: subjKey }) + ' <span>' + esc(m.stageName || stObj.name) + ' · ' + esc(m.unitName || uObj.name) + '</span>');
      root.innerHTML =
        '<div class="modal-backdrop" data-act="modal-backdrop">' +
        '<div class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title">' +
          '<h3 class="modal-title" id="modal-title">' + (isEdit ? '오답 고치기' : '오답 추가') + '</h3>' +
          (pick ? '' : '<div class="modal-sub">' + subLine + '</div>') +
          '<form id="wrong-form" class="login-form" data-mode="' + (isEdit ? 'edit' : 'add') + '" data-id="' + (isEdit ? esc(n.id) : '') + '"' +
            ' data-subject="' + (pick ? '' : subjKey) + '" data-stage="' + (pick ? '' : stObj.id) + '" data-unit="' + (pick ? '' : esc(uObj.id)) + '"' +
            ' data-unit-name="' + (pick ? '' : esc(uObj.name)) + '" data-stage-name="' + (pick ? '' : esc(stObj.name)) + '" novalidate>' +
            (pick
              ? '<div class="field"><label for="w-subject">과목</label><select id="w-subject" class="select">' + subjectOptions(subjKey) + '</select></div>' +
                '<div class="field"><label for="w-stage">단계</label><select id="w-stage" class="select">' + stageOptions(MS, stObj.id) + '</select></div>' +
                '<div class="field"><label for="w-unit">단원</label><select id="w-unit" class="select">' + unitOptions(stObj, uObj.id) + '</select></div>'
              : '') +
            '<div class="field"><label for="w-problem">틀린 문제</label>' +
              '<textarea id="w-problem" rows="2" maxlength="1000" placeholder="예: 35 + 7 × 4 를 42 라고 썼어요">' + esc(n ? n.problem : '') + '</textarea></div>' +
            '<div class="field"><label for="w-reason">틀린 이유</label>' +
              '<textarea id="w-reason" rows="2" maxlength="1000" placeholder="예: 곱셈을 먼저 해야 하는데 왼쪽부터 계산했어요">' + esc(n ? n.reason : '') + '</textarea></div>' +
            '<div class="field"><label for="w-date">다시 풀 날짜</label>' +
              '<input id="w-date" type="date" value="' + (n && n.retry_date ? esc(n.retry_date) : '') + '"></div>' +
            (isEdit
              ? '<label class="modal-check"><input type="checkbox" id="w-solved"' + (n.solved ? ' checked' : '') + '> 다시 풀었어요</label>'
              : '') +
            '<div id="w-err" class="modal-err" hidden></div>' +
            '<div class="modal-actions">' +
              '<button type="button" class="btn ghost" data-act="modal-close">취소</button>' +
              '<button type="submit" class="btn primary" id="w-save">' + (isEdit ? '저장' : '추가') + '</button>' +
            '</div>' +
          '</form>' +
        '</div></div>';
      setTimeout(function () { var f = document.getElementById('w-problem'); if (f) f.focus(); }, 30);
    } else if (m.type === 'confirm') {
      root.innerHTML =
        '<div class="modal-backdrop" data-act="modal-backdrop">' +
        '<div class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title">' +
          '<h3 class="modal-title" id="modal-title">' + esc(m.title) + '</h3>' +
          '<p class="modal-sub">' + esc(m.body) + '</p>' +
          '<div id="w-err" class="modal-err" hidden></div>' +
          '<div class="modal-actions">' +
            '<button type="button" class="btn ghost" data-act="modal-close">취소</button>' +
            '<button type="button" class="btn danger" data-act="confirm-yes" id="confirm-yes">' + esc(m.confirmLabel) + '</button>' +
          '</div>' +
        '</div></div>';
    }
  }

  function openWrongModal(m) { state.modal = Object.assign({ type: 'wrong' }, m); renderModal(); }
  function openConfirm(m) { state.modal = Object.assign({ type: 'confirm' }, m); renderModal(); }
  function closeModal() { state.modal = null; renderModal(); }

  function showModalError(msg) {
    var e = document.getElementById('w-err');
    if (e) { e.hidden = false; e.textContent = msg; }
  }

  /* ---------- 저장 동작 ---------- */
  async function saveUnit(subject, stageId, unitId, next) {
    var key = unitKey(subject, stageId, unitId);
    var prev = state.data.units[key] ? Object.assign({}, state.data.units[key]) : null;
    state.data.units[key] = Object.assign({}, next);
    render();
    try {
      await withSaving(function () {
        return api('/api/data', {
          action: 'unit', token: state.token, subject: subject, stage: stageId, unitId: unitId,
          done: !!next.done, advanced: !!next.advanced, selfEval: next.selfEval || null,
          score: (next.score == null ? null : next.score)
        });
      });
    } catch (err) {
      if (prev) state.data.units[key] = prev; else delete state.data.units[key];
      render();
      if (err.code !== 'unauthorized') toast('저장하지 못했어요. 잠시 후 다시 시도해 주세요.', 'err');
    }
  }

  function findUnitContext(el) {
    var subject = el.dataset.subject, stageId = Number(el.dataset.stage), unitId = el.dataset.unit;
    var S = C.SUBJECTS[subject];
    if (!S) return null;
    var st = S.stages.find(function (s) { return s.id === stageId; });
    if (!st) return null;
    var u = st.units.find(function (x) { return x.id === unitId; });
    if (!u) return null;
    return { subject: subject, stage: st, unit: u };
  }

  async function toggleUnitDone(el) {
    var c = findUnitContext(el); if (!c) return;
    var cur = getUnit(c.subject, c.stage, c.unit);
    await saveUnit(c.subject, c.stage.id, c.unit.id, { done: !cur.done, advanced: cur.advanced, selfEval: cur.selfEval, score: cur.score });
  }
  async function toggleUnitAdv(el) {
    var c = findUnitContext(el); if (!c) return;
    var cur = getUnit(c.subject, c.stage, c.unit);
    await saveUnit(c.subject, c.stage.id, c.unit.id, { done: cur.done, advanced: !cur.advanced, selfEval: cur.selfEval, score: cur.score });
  }
  async function setUnitEval(el) {
    var c = findUnitContext(el); if (!c) return;
    var cur = getUnit(c.subject, c.stage, c.unit);
    var v = el.dataset.eval;
    var next = cur.selfEval === v ? null : v;
    await saveUnit(c.subject, c.stage.id, c.unit.id, { done: cur.done, advanced: cur.advanced, selfEval: next, score: cur.score });
  }

  function handleScoreChange(inp) {
    var c = findUnitContext(inp); if (!c) return;
    var cur = getUnit(c.subject, c.stage, c.unit);
    var raw = String(inp.value || '').trim();
    var score = null;
    if (raw !== '') {
      var n = Number(raw);
      if (!Number.isInteger(n) || n < 0 || n > 100) {
        inp.classList.add('bad');
        var msg = inp.closest('.unit') && inp.closest('.unit').querySelector('[data-score-msg]');
        if (msg) { msg.hidden = false; msg.textContent = '0~100 사이 숫자만 넣을 수 있어요.'; }
        return;
      }
      score = n;
    }
    saveUnit(c.subject, c.stage.id, c.unit.id, { done: cur.done, advanced: cur.advanced, selfEval: cur.selfEval, score: score });
  }

  async function toggleSsen(el) {
    var bookId = el.dataset.book;
    var cur = !!(state.data.ssen[bookId] && state.data.ssen[bookId].done);
    var prev = state.data.ssen[bookId] ? Object.assign({}, state.data.ssen[bookId]) : null;
    state.data.ssen[bookId] = { done: !cur };
    render();
    try {
      await withSaving(function () {
        return api('/api/data', { action: 'ssen', token: state.token, bookId: bookId, done: !cur });
      });
    } catch (err) {
      if (prev) state.data.ssen[bookId] = prev; else delete state.data.ssen[bookId];
      render();
      if (err.code !== 'unauthorized') toast('저장하지 못했어요. 잠시 후 다시 시도해 주세요.', 'err');
    }
  }

  async function toggleEng(el) {
    var dayId = el.dataset.day, kind = el.dataset.kind;
    var cur = state.data.english[dayId] || { listen: false, workbook: false };
    var next = { listen: !!cur.listen, workbook: !!cur.workbook };
    next[kind] = !next[kind];
    var prev = state.data.english[dayId] ? Object.assign({}, state.data.english[dayId]) : null;
    state.data.english[dayId] = next;
    render();
    try {
      await withSaving(function () {
        return api('/api/data', { action: 'eng', token: state.token, dayId: dayId, listen: next.listen, workbook: next.workbook });
      });
    } catch (err) {
      if (prev) state.data.english[dayId] = prev; else delete state.data.english[dayId];
      render();
      if (err.code !== 'unauthorized') toast('저장하지 못했어요. 잠시 후 다시 시도해 주세요.', 'err');
    }
  }

  async function toggleWrongSolved(id) {
    var n = state.data.wrong.find(function (x) { return x.id === id; });
    if (!n) return;
    var prev = n.solved;
    n.solved = !prev;
    state.data.wrong = sortedWrong(state.data.wrong);
    render();
    try {
      await withSaving(function () {
        return api('/api/data', {
          action: 'wrong_update', token: state.token, id: n.id, problem: n.problem, reason: n.reason,
          retryDate: n.retry_date || null, solved: n.solved
        });
      });
    } catch (err) {
      if (err.code !== 'unauthorized') {
        n.solved = prev;
        state.data.wrong = sortedWrong(state.data.wrong);
        render();
        toast('저장하지 못했어요. 잠시 후 다시 시도해 주세요.', 'err');
      }
    }
  }

  async function submitWrongForm(form) {
    var mode = form.dataset.mode;
    var problem = document.getElementById('w-problem').value.trim();
    var reason = document.getElementById('w-reason').value.trim();
    var retryDate = document.getElementById('w-date').value || null;
    if (!problem) { showModalError('틀린 문제를 적어 주세요.'); return; }
    var saveBtn = document.getElementById('w-save');
    if (saveBtn) saveBtn.disabled = true;
    try {
      if (mode === 'add') {
        var subjSel = document.getElementById('w-subject');
        var stageSel = document.getElementById('w-stage');
        var unitSel = document.getElementById('w-unit');
        var subj = subjSel ? subjSel.value : (form.dataset.subject || 'math');
        var subjObj = C.SUBJECTS[subj] || C.SUBJECTS.math;
        var stageId = stageSel ? Number(stageSel.value) : Number(form.dataset.stage);
        var stObj = subjObj.stages.find(function (s) { return s.id === stageId; }) || subjObj.stages[0];
        var unitId = unitSel ? unitSel.value : form.dataset.unit;
        var uObj = stObj.units.find(function (x) { return x.id === unitId; }) || stObj.units[0];
        var res = await withSaving(function () {
          return api('/api/data', {
            action: 'wrong_add', token: state.token, subject: subj, stage: stObj.id,
            unitId: uObj.id, unitName: uObj.name, stageName: stObj.name,
            problem: problem, reason: reason, retryDate: retryDate
          });
        });
        state.data.wrong.push(res.note);
        state.data.wrong = sortedWrong(state.data.wrong);
        closeModal(); render(); toast('오답을 적었어요.');
      } else {
        var solvedEl = document.getElementById('w-solved');
        var solved = solvedEl ? !!solvedEl.checked : false;
        var id = form.dataset.id;
        var res2 = await withSaving(function () {
          return api('/api/data', { action: 'wrong_update', token: state.token, id: id, problem: problem, reason: reason, retryDate: retryDate, solved: solved });
        });
        state.data.wrong = state.data.wrong.map(function (x) { return x.id === id ? res2.note : x; });
        state.data.wrong = sortedWrong(state.data.wrong);
        closeModal(); render(); toast('오답을 고쳤어요.');
      }
    } catch (err) {
      if (saveBtn) saveBtn.disabled = false;
      if (err.code === 'empty_problem') showModalError('틀린 문제를 적어 주세요.');
      else if (err.code !== 'unauthorized') showModalError('저장하지 못했어요. 잠시 후 다시 시도해 주세요.');
    }
  }

  async function doWrongDelete(id) {
    try {
      await withSaving(function () {
        return api('/api/data', { action: 'wrong_delete', token: state.token, id: id });
      });
      state.data.wrong = state.data.wrong.filter(function (x) { return x.id !== id; });
      closeModal(); render(); toast('오답을 지웠어요.');
    } catch (err) {
      if (err.code !== 'unauthorized') showModalError('지우지 못했어요. 잠시 후 다시 시도해 주세요.');
    }
  }

  /* ---------- MP3 · 재생 ---------- */
  var audioRetry = 0;

  async function fetchSign(dayId, force) {
    var c = state.audioCache[dayId];
    if (!force && c && c.url && Date.now() < c.expiresAt - SIGN_MARGIN_MS) return c.url;
    var r = await api('/api/audio', { action: 'sign', token: state.token, dayId: dayId });
    state.audioCache[dayId] = { url: r.url, expiresAt: r.expires_at };
    return r.url;
  }

  function resetAudioEl() {
    try { audioEl.pause(); } catch (e) {}
    try { audioEl.removeAttribute('src'); audioEl.load(); } catch (e2) {}
  }

  async function playDay(dayId) {
    var p = state.player;
    if (p.dayId === dayId && p.playing) {
      try { audioEl.pause(); } catch (e) {}
      p.playing = false;
      updatePlayerUI();
      return;
    }
    if (p.dayId !== dayId) {
      resetAudioEl();
      p.dayId = dayId;
      p.playing = false;
    }
    p.needsReload = false;
    try {
      var url = await fetchSign(dayId, false);
      if (audioEl.getAttribute('src') !== url) audioEl.src = url;
      audioRetry = 0;
      await audioEl.play();
      p.playing = true;
    } catch (err) {
      try {
        var url2 = await fetchSign(dayId, true);
        audioEl.src = url2;
        audioRetry = 0;
        await audioEl.play();
        p.playing = true;
      } catch (e2) {
        p.playing = false;
        p.needsReload = true;
      }
    }
    updatePlayerUI();
    if (p.needsReload) render();
  }

  function updatePlayerUI() {
    var p = state.player;
    $$('[data-player]').forEach(function (el) {
      var dayId = el.dataset.player;
      var active = p.dayId === dayId;
      var btn = el.querySelector('[data-act="audio-play"]');
      var range = el.querySelector('.range');
      var curEl = el.querySelector('[data-cur]');
      var durEl = el.querySelector('[data-dur]');
      var t = active ? (audioEl.currentTime || 0) : 0;
      var d = (active && isFinite(audioEl.duration)) ? audioEl.duration : 0;
      if (btn) {
        btn.textContent = (active && p.playing) ? '⏸' : '▶';
        btn.setAttribute('aria-label', (active && p.playing) ? '일시정지' : '재생');
      }
      if (curEl) curEl.textContent = fmtTime(t);
      if (durEl) durEl.textContent = fmtTime(d);
      if (range && document.activeElement !== range) {
        range.value = d ? Math.round(t / d * 1000) : 0;
      }
    });
  }

  audioEl.addEventListener('play', function () { state.player.playing = true; updatePlayerUI(); });
  audioEl.addEventListener('pause', function () { if (!audioEl.ended) { state.player.playing = false; updatePlayerUI(); } });
  audioEl.addEventListener('ended', function () { state.player.playing = false; updatePlayerUI(); });
  audioEl.addEventListener('timeupdate', function () { updatePlayerUI(); });
  audioEl.addEventListener('loadedmetadata', function () { updatePlayerUI(); });
  audioEl.addEventListener('error', async function () {
    var p = state.player;
    if (!p.dayId || !audioEl.getAttribute('src')) return;
    if (p.refreshing) return;
    if (audioRetry >= 1) {
      p.playing = false; p.needsReload = true; updatePlayerUI();
      if (state.tab === 'english') render();
      return;
    }
    audioRetry++;
    p.refreshing = true;
    var dayId = p.dayId;
    try {
      var url = await fetchSign(dayId, true);
      var pos = audioEl.currentTime || 0;
      var wasPlaying = p.playing;
      audioEl.src = url;
      audioEl.addEventListener('loadedmetadata', function once() {
        audioEl.removeEventListener('loadedmetadata', once);
        try { audioEl.currentTime = pos; } catch (e) {}
        if (wasPlaying) audioEl.play().catch(function () {});
      });
    } catch (e) {
      p.playing = false; p.needsReload = true;
      if (state.tab === 'english') render();
    } finally {
      p.refreshing = false;
    }
  });

  // 만료가 가까워지면 재생을 끊지 않고 새 서명 주소로 바꿔 끼운다
  setInterval(async function () {
    var p = state.player;
    if (!p.dayId || !p.playing || p.renewing) return;
    var c = state.audioCache[p.dayId];
    if (!c) return;
    if (Date.now() < c.expiresAt - 30000) return;
    p.renewing = true;
    var dayId = p.dayId;
    try {
      var url = await fetchSign(dayId, true);
      if (state.player.dayId !== dayId) { p.renewing = false; return; }
      var pos = audioEl.currentTime || 0;
      var wasPlaying = state.player.playing;
      audioEl.src = url;
      audioEl.addEventListener('loadedmetadata', function once() {
        audioEl.removeEventListener('loadedmetadata', once);
        try { audioEl.currentTime = pos; } catch (e) {}
        if (wasPlaying && state.player.playing) audioEl.play().catch(function () {});
      });
    } catch (e) { /* 재생 오류는 error 이벤트가 처리 */ }
    p.renewing = false;
  }, 5000);

  async function uploadAudio(dayId, file) {
    var mime = 'audio/mpeg';
    state.uploading[dayId] = true;
    if (state.tab === 'english') render();
    try {
      var slot = await api('/api/audio', {
        action: 'upload_url', token: state.token, dayId: dayId, fileName: file.name, size: file.size, mime: mime
      });
      var put = await fetch(slot.upload_url, {
        method: 'PUT',
        headers: { 'Content-Type': mime, 'x-upsert': 'true' },
        body: file
      });
      if (!put.ok) { var e = new Error('put_failed'); e.code = 'put_failed'; throw e; }
      var done = await api('/api/audio', {
        action: 'commit', token: state.token, dayId: dayId, path: slot.path, fileName: file.name, size: file.size, mime: mime
      });
      state.data.audio[dayId] = done.audio;
      delete state.audioCache[dayId];
      if (state.player.dayId === dayId) {
        resetAudioEl();
        state.player.playing = false;
        state.player.needsReload = false;
      }
      toast('MP3를 올렸어요.');
    } catch (err) {
      if (err.code === 'too_large') toast('50MB 이하 MP3만 올릴 수 있어요.', 'err');
      else if (err.code === 'bad_type') toast('MP3 파일(.mp3)만 올릴 수 있어요.', 'err');
      else if (err.code !== 'unauthorized') toast('업로드하지 못했어요. 잠시 후 다시 시도해 주세요.', 'err');
    } finally {
      delete state.uploading[dayId];
      if (state.tab === 'english') render();
    }
  }

  fileInput.addEventListener('change', function () {
    var dayId = state.pendingUploadDay;
    state.pendingUploadDay = null;
    var file = fileInput.files && fileInput.files[0];
    try { fileInput.value = ''; } catch (e) {}
    if (!dayId || !file) return;
    if (!/\.mp3$/i.test(file.name)) { toast('MP3 파일(.mp3)만 올릴 수 있어요.', 'err'); return; }
    var mime = String(file.type || '').toLowerCase();
    if (mime && mime !== 'audio/mpeg' && mime !== 'audio/mp3') { toast('MP3 파일(.mp3)만 올릴 수 있어요.', 'err'); return; }
    if (file.size > MAX_AUDIO_BYTES) { toast('50MB 이하 MP3만 올릴 수 있어요.', 'err'); return; }
    uploadAudio(dayId, file);
  });

  async function deleteAudio(dayId) {
    try {
      await withSaving(function () {
        return api('/api/audio', { action: 'delete', token: state.token, dayId: dayId });
      });
      delete state.data.audio[dayId];
      delete state.audioCache[dayId];
      if (state.player.dayId === dayId) {
        resetAudioEl();
        state.player.dayId = null;
        state.player.playing = false;
        state.player.needsReload = false;
      }
      closeModal(); render(); toast('MP3를 지웠어요.');
    } catch (err) {
      if (err.code !== 'unauthorized') showModalError('지우지 못했어요. 잠시 후 다시 시도해 주세요.');
    }
  }

  async function reloadAudio(dayId) {
    try {
      await fetchSign(dayId, true);
      state.player.needsReload = false;
      state.player.dayId = dayId;
      var url = state.audioCache[dayId].url;
      audioEl.src = url;
      audioRetry = 0;
      await audioEl.play();
      state.player.playing = true;
      render();
    } catch (err) {
      state.player.needsReload = true;
      if (state.tab === 'english') render();
      if (err.code !== 'unauthorized') toast('재생 주소를 다시 불러오지 못했어요.', 'err');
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
      state.tab = 'home';
      state.openStages = {};
      state.wrongFilter = 'all';
      state.wrongSubject = 'all';
      state.ssenOpen = false;
      render();
    } catch (err) {
      clearSession();
      state.loginError = '기록을 불러오지 못했어요. 다시 로그인해 주세요.';
      renderLogin();
    }
  }

  async function loadData() {
    var res = await api('/api/data', { action: 'load', token: state.token });
    var d = emptyData();
    (res.units || []).forEach(function (r) {
      d.units[unitKey(r.subject, r.stage, r.unit_id)] = {
        done: !!r.done, advanced: !!r.advanced, selfEval: r.self_eval || null,
        score: (r.score == null ? null : Number(r.score))
      };
    });
    (res.ssen || []).forEach(function (r) { d.ssen[r.book_id] = { done: !!r.done }; });
    d.wrong = sortedWrong(res.wrong || []);
    (res.english || []).forEach(function (r) { d.english[r.day_id] = { listen: !!r.listen, workbook: !!r.workbook }; });
    (res.audio || []).forEach(function (r) { d.audio[r.day_id] = r; });
    state.data = d;
    if (res.username) state.username = res.username;
  }

  async function doLogout() {
    var tok = state.token;
    clearSession();
    state.loginMode = 'login';
    state.loginError = '';
    renderLogin();
    if (tok) {
      try { await fetch('/api/auth', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'logout', token: tok }), keepalive: true }); } catch (e) {}
    }
  }

  /* ---------- 이벤트 ---------- */
  document.addEventListener('click', function (e) {
    var backdrop = e.target.closest && e.target.closest('.modal-backdrop');
    if (backdrop && e.target === backdrop) { closeModal(); return; }
    var el = e.target.closest && e.target.closest('[data-act]');
    if (!el) return;
    var act = el.dataset.act;

    if (act === 'go-tab') { goTab(el.dataset.tab); return; }
    if (act === 'logout') { doLogout(); return; }
    if (act === 'login-mode') {
      state.loginMode = el.dataset.mode; state.loginError = ''; renderLogin(); return;
    }
    if (act === 'stage-toggle') {
      var sub = el.dataset.subject, sid = Number(el.dataset.stage);
      state.openStages[sub] = state.openStages[sub] === sid ? null : sid;
      render(); return;
    }
    if (act === 'unit-done') { toggleUnitDone(el); return; }
    if (act === 'unit-adv') { toggleUnitAdv(el); return; }
    if (act === 'unit-eval') { setUnitEval(el); return; }
    if (act === 'ssen-toggle') { state.ssenOpen = !state.ssenOpen; render(); return; }
    if (act === 'ssen-check') { toggleSsen(el); return; }
    if (act === 'wrong-add') {
      var subj = C.SUBJECTS[el.dataset.subject] ? el.dataset.subject : 'math';
      var S = C.SUBJECTS[subj];
      var st = S.stages.find(function (s) { return s.id === Number(el.dataset.stage); });
      var u = st && st.units.find(function (x) { return x.id === el.dataset.unit; });
      if (!st || !u) return;
      openWrongModal({ subject: subj, stage: st.id, unitId: u.id, unitName: u.name, stageName: st.name });
      return;
    }
    if (act === 'wrong-add-new') {
      openWrongModal({ pick: true, subject: state.wrongSubject !== 'all' ? state.wrongSubject : 'math' });
      return;
    }
    if (act === 'wrong-subject') { state.wrongSubject = el.dataset.subject; render(); return; }
    if (act === 'ssen-goto') { gotoSsen(); return; }
    if (act === 'wrong-edit') {
      var note = state.data.wrong.find(function (x) { return x.id === el.dataset.id; });
      if (!note) return;
      openWrongModal({ stage: note.stage, unitId: note.unit_id, unitName: note.unit_name, stageName: note.stage_name, note: note });
      return;
    }
    if (act === 'wrong-toggle') { toggleWrongSolved(el.dataset.id); return; }
    if (act === 'wrong-delete') {
      openConfirm({ title: '오답을 지울까요?', body: '지우면 오답노트에서 완전히 사라져요.', confirmLabel: '지우기', kind: 'wrong-delete', id: el.dataset.id });
      return;
    }
    if (act === 'wrong-filter') { state.wrongFilter = el.dataset.filter; render(); return; }
    if (act === 'eng-check') { toggleEng(el); return; }
    if (act === 'audio-upload') {
      if (state.uploading[el.dataset.day]) return;
      state.pendingUploadDay = el.dataset.day;
      try { fileInput.value = ''; } catch (e1) {}
      fileInput.click();
      return;
    }
    if (act === 'audio-play') { playDay(el.dataset.day); return; }
    if (act === 'audio-delete') {
      openConfirm({ title: 'MP3를 지울까요?', body: '이 날짜의 MP3만 지워지고 집중듣기·워크북 체크는 그대로 남아요.', confirmLabel: '지우기', kind: 'audio-delete', dayId: el.dataset.day });
      return;
    }
    if (act === 'audio-reload') { reloadAudio(el.dataset.day); return; }
    if (act === 'modal-close') { closeModal(); return; }
    if (act === 'confirm-yes') {
      var m = state.modal;
      if (!m) return;
      if (m.kind === 'wrong-delete') doWrongDelete(m.id);
      else if (m.kind === 'audio-delete') deleteAudio(m.dayId);
      return;
    }
  });

  document.addEventListener('change', function (e) {
    if (e.target.matches && e.target.matches('[data-score-input]')) handleScoreChange(e.target);
    if (e.target.id === 'w-subject') {
      var S2 = C.SUBJECTS[e.target.value];
      var stSel = document.getElementById('w-stage');
      var uSel = document.getElementById('w-unit');
      if (S2 && stSel && uSel) {
        stSel.innerHTML = stageOptions(S2, S2.stages[0].id);
        uSel.innerHTML = unitOptions(S2.stages[0], S2.stages[0].units[0].id);
      }
    }
    if (e.target.id === 'w-stage') {
      var subSel = document.getElementById('w-subject');
      var S3 = subSel && C.SUBJECTS[subSel.value];
      var uSel2 = document.getElementById('w-unit');
      if (S3 && uSel2) {
        var st3 = S3.stages.find(function (s) { return s.id === Number(e.target.value); });
        if (st3) uSel2.innerHTML = unitOptions(st3, st3.units[0].id);
      }
    }
  });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && e.target.matches && e.target.matches('[data-score-input]')) {
      e.preventDefault(); e.target.blur();
    }
    if (e.key === 'Escape' && state.modal) closeModal();
  });

  document.addEventListener('input', function (e) {
    var el = e.target.closest && e.target.closest('[data-act="audio-seek"]');
    if (!el) return;
    if (state.player.dayId !== el.dataset.day) return;
    if (isFinite(audioEl.duration) && audioEl.duration > 0) {
      audioEl.currentTime = (Number(el.value) / 1000) * audioEl.duration;
      updatePlayerUI();
    }
  });

  document.addEventListener('submit', function (e) {
    var loginForm = e.target.closest && e.target.closest('#login-form');
    if (loginForm) { e.preventDefault(); submitLogin(loginForm); return; }
    var wf = e.target.closest && e.target.closest('#wrong-form');
    if (wf) { e.preventDefault(); submitWrongForm(wf); return; }
  });

  /* ---------- 시작 ---------- */
  async function boot() {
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
          render();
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
