/* 영어 MP3 — 비공개 버킷 hy-english-audio 의 서명 URL 발급·서명 업로드 URL·교체·삭제
 * 실제 파일은 클라이언트가 Supabase Storage 로 직접 업로드(서명 URL, 1회용·2시간 만료)하고,
 * 재생 주소는 10분짜리 서명 URL 로 내려줍니다. 모든 동작은 가족 세션 토큰이 있어야 합니다. */
'use strict';

const crypto = require('crypto');
const L = require('./_lib.js');

const SIGN_TTL_SEC = 600; // 재생 주소 10분
const DAY_RE = /^[a-z0-9_-]{1,30}$/;
const ALLOWED_MIME = ['audio/mpeg', 'audio/mp3'];

function validMime(m) {
  return ALLOWED_MIME.indexOf(String(m || '').toLowerCase()) >= 0;
}

function isMp3Name(name) {
  return /\.mp3$/i.test(String(name || ''));
}

function newSlug() {
  return Date.now().toString(36) + crypto.randomBytes(3).toString('hex');
}

module.exports = L.handle(async function (body) {
  const action = L.str(body.action);
  const token = L.str(body.token).slice(0, 200);
  const dayId = L.str(body.dayId).slice(0, 30);
  if (!token) return { ok: false, code: 'unauthorized' };
  if (!DAY_RE.test(dayId)) return { ok: false, code: 'bad_day' };

  if (action === 'sign') {
    const info = await L.rpc('hy_audio_get', { p_token: token, p_day_id: dayId });
    if (!info || !info.ok) return { ok: false, code: 'not_found' };
    let url;
    try {
      url = await L.storageSignUrl(info.storage_path, SIGN_TTL_SEC);
    } catch (e) {
      return { ok: false, code: 'sign_failed' };
    }
    return {
      ok: true,
      day_id: dayId,
      url: url,
      expires_at: Date.now() + SIGN_TTL_SEC * 1000,
      file_name: info.file_name,
      file_size: info.file_size
    };
  }

  if (action === 'upload_url') {
    const me = await L.rpc('hy_auth_me', { p_token: token });
    if (!me || !me.ok) return { ok: false, code: 'unauthorized' };
    const fileName = L.str(body.fileName).slice(0, 200);
    const size = Number(body.size);
    const mime = L.str(body.mime).toLowerCase() || 'audio/mpeg';
    if (!isMp3Name(fileName)) return { ok: false, code: 'bad_type' };
    if (!validMime(mime)) return { ok: false, code: 'bad_type' };
    if (!Number.isFinite(size) || size <= 0) return { ok: false, code: 'bad_size' };
    if (size > L.MAX_AUDIO_BYTES) return { ok: false, code: 'too_large' };
    const path = me.family_id + '/' + dayId + '-' + newSlug() + '.mp3';
    let up;
    try {
      up = await L.storageSignedUploadUrl(path);
    } catch (e) {
      return { ok: false, code: 'sign_failed' };
    }
    return { ok: true, upload_url: up.uploadUrl, path: path };
  }

  if (action === 'commit') {
    const me = await L.rpc('hy_auth_me', { p_token: token });
    if (!me || !me.ok) return { ok: false, code: 'unauthorized' };
    const path = L.str(body.path);
    const fileName = L.str(body.fileName).slice(0, 200);
    const size = Number(body.size);
    const mime = L.str(body.mime).toLowerCase() || 'audio/mpeg';
    const pathRe = new RegExp('^' + me.family_id + '/' + dayId + '-[a-z0-9]{4,24}\\.mp3$');
    if (!pathRe.test(path)) return { ok: false, code: 'bad_path' };
    if (!isMp3Name(fileName) || !validMime(mime)) return { ok: false, code: 'bad_type' };
    if (!Number.isFinite(size) || size <= 0 || size > L.MAX_AUDIO_BYTES) return { ok: false, code: 'bad_size' };

    const prev = await L.rpc('hy_audio_get', { p_token: token, p_day_id: dayId });
    const reg = await L.rpc('hy_audio_register', {
      p_token: token,
      p_day_id: dayId,
      p_storage_path: path,
      p_file_name: fileName,
      p_file_size: Math.trunc(size),
      p_mime: mime
    });
    if (!reg || !reg.ok) return reg || { ok: false, code: 'register_failed' };

    // 교체: 예전 파일은 새 파일 등록이 끝난 뒤 지운다 (실패해도 새 파일은 살아 있음)
    if (prev && prev.ok && prev.storage_path && prev.storage_path !== path) {
      try { await L.storageDelete(prev.storage_path); } catch (e) { /* 무해한 고아 파일 */ }
    }
    return { ok: true, audio: reg.audio };
  }

  if (action === 'delete') {
    const info = await L.rpc('hy_audio_get', { p_token: token, p_day_id: dayId });
    if (info && info.ok && info.storage_path) {
      try { await L.storageDelete(info.storage_path); } catch (e) { /* 행은 계속 지운다 */ }
    }
    const del = await L.rpc('hy_audio_delete', { p_token: token, p_day_id: dayId });
    if (!del || !del.ok) return del || { ok: false, code: 'delete_failed' };
    return { ok: true, deleted: true };
  }

  return { ok: false, code: 'bad_action' };
});
