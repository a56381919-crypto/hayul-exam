/* 가족 아이디/비밀번호 가입·로그인·로그아웃·세션 확인
 * 비밀번호는 Postgres(pgcrypto bcrypt)에서만 해시하고, 세션 토큰은 SHA-256 해시로만 저장합니다. */
'use strict';

const L = require('./_lib.js');

module.exports = L.handle(async function (body) {
  const action = L.str(body.action);
  const username = L.str(body.username).slice(0, 60);
  const password = L.str(body.password).slice(0, 200);
  const token = L.str(body.token).slice(0, 200);

  if (action === 'signup') {
    if (!username || !password) return { ok: false, code: 'bad_request' };
    return await L.rpc('hy_auth_signup', { p_username: username, p_password: password });
  }
  if (action === 'login') {
    if (!username || !password) return { ok: false, code: 'bad_request' };
    return await L.rpc('hy_auth_login', { p_username: username, p_password: password });
  }
  if (action === 'logout') {
    if (token) await L.rpc('hy_auth_logout', { p_token: token });
    return { ok: true };
  }
  if (action === 'me') {
    if (!token) return { ok: false, code: 'unauthorized' };
    const me = await L.rpc('hy_auth_me', { p_token: token });
    if (!me || !me.ok) return { ok: false, code: 'unauthorized' };
    return { ok: true, username: me.username };
  }
  if (action === 'change_password') {
    // 부모 탭(PIN 확인 후)에서만 호출 — 현재 비밀번호를 pgcrypto bcrypt로 확인한 뒤 새 해시로 바꿉니다.
    const oldPassword = L.str(body.oldPassword).slice(0, 200);
    const newPassword = L.str(body.newPassword).slice(0, 200);
    if (!token) return { ok: false, code: 'unauthorized' };
    if (!oldPassword || !newPassword) return { ok: false, code: 'bad_password' };
    return await L.rpc('hy_change_password', { p_token: token, p_old: oldPassword, p_new: newPassword });
  }
  return { ok: false, code: 'bad_action' };
});
