/* 공용 도우미 — Vercel 서버리스 함수 전용 (환경변수는 서버에만 있고 클라이언트에 노출되지 않습니다) */
'use strict';

const SB = String(process.env.SUPABASE_URL || '').replace(/\/+$/, '');
const KEY = String(process.env.SUPABASE_SERVICE_ROLE_KEY || '');
const BUCKET = 'hy-english-audio';
const MAX_AUDIO_BYTES = 52428800; // 50MB

function readBody(req) {
  let b = req.body;
  if (typeof b === 'string') {
    try { b = JSON.parse(b); } catch (e) { b = null; }
  }
  if (!b || typeof b !== 'object' || Array.isArray(b)) return {};
  return b;
}

function json(res, status, obj) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(obj));
}

function str(v) {
  return typeof v === 'string' ? v : (v == null ? '' : String(v));
}

function bool(v) {
  return v === true;
}

async function rpc(name, args) {
  if (!SB || !KEY) {
    const e = new Error('missing_env');
    e.status = 500;
    throw e;
  }
  const r = await fetch(SB + '/rest/v1/rpc/' + name, {
    method: 'POST',
    headers: {
      apikey: KEY,
      Authorization: 'Bearer ' + KEY,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(args || {})
  });
  const text = await r.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch (e) { data = null; }
  if (!r.ok) {
    const e = new Error('rpc_failed');
    e.status = r.status;
    e.detail = text.slice(0, 300);
    throw e;
  }
  return data;
}

function sbHeaders(extra) {
  return Object.assign({
    apikey: KEY,
    Authorization: 'Bearer ' + KEY,
    'Content-Type': 'application/json'
  }, extra || {});
}

function encPath(path) {
  return String(path).split('/').map(encodeURIComponent).join('/');
}

async function storageSignUrl(path, expiresIn) {
  const r = await fetch(SB + '/storage/v1/object/sign/' + BUCKET + '/' + encPath(path), {
    method: 'POST',
    headers: sbHeaders(),
    body: JSON.stringify({ expiresIn: expiresIn })
  });
  const text = await r.text();
  let d = null;
  try { d = JSON.parse(text); } catch (e) { d = null; }
  if (!r.ok || !d || !d.signedURL) {
    const e = new Error('storage_sign_failed');
    e.status = r.status;
    e.detail = text.slice(0, 300);
    throw e;
  }
  return SB + '/storage/v1' + d.signedURL;
}

async function storageSignedUploadUrl(path) {
  const r = await fetch(SB + '/storage/v1/object/upload/sign/' + BUCKET + '/' + encPath(path), {
    method: 'POST',
    headers: sbHeaders(),
    body: '{}'
  });
  const text = await r.text();
  let d = null;
  try { d = JSON.parse(text); } catch (e) { d = null; }
  if (!r.ok || !d || !d.url) {
    const e = new Error('storage_upload_sign_failed');
    e.status = r.status;
    e.detail = text.slice(0, 300);
    throw e;
  }
  return { uploadUrl: SB + '/storage/v1' + d.url, token: d.token || null };
}

async function storageDelete(path) {
  const r = await fetch(SB + '/storage/v1/object/' + BUCKET, {
    method: 'DELETE',
    headers: sbHeaders(),
    body: JSON.stringify({ prefixes: [path] })
  });
  if (!r.ok) {
    const text = await r.text().catch(function () { return ''; });
    const e = new Error('storage_delete_failed');
    e.status = r.status;
    e.detail = text.slice(0, 300);
    throw e;
  }
  return true;
}

function handle(fn) {
  return async function (req, res) {
    try {
      if (req.method !== 'POST') {
        return json(res, 405, { ok: false, code: 'method_not_allowed' });
      }
      const body = readBody(req);
      const out = await fn(body, req);
      return json(res, 200, out);
    } catch (e) {
      const detail = e && e.detail ? e.detail : (e && e.message ? e.message : 'error');
      return json(res, 502, { ok: false, code: 'server_error', detail: String(detail).slice(0, 200) });
    }
  };
}

module.exports = {
  SB: SB, KEY: KEY, BUCKET: BUCKET, MAX_AUDIO_BYTES: MAX_AUDIO_BYTES,
  readBody: readBody, json: json, str: str, bool: bool, rpc: rpc,
  storageSignUrl: storageSignUrl, storageSignedUploadUrl: storageSignedUploadUrl,
  storageDelete: storageDelete, handle: handle
};
