/* 학습 기록 읽기·쓰기 — 모든 요청은 가족 세션 토큰이 유효할 때만 처리됩니다. */
'use strict';

const L = require('./_lib.js');

function intOrNull(v) {
  if (v === null || v === undefined || v === '') return null;
  const n = Number(v);
  if (!Number.isFinite(n)) return null;
  return Math.trunc(n);
}

module.exports = L.handle(async function (body) {
  const action = L.str(body.action);
  const token = L.str(body.token).slice(0, 200);
  if (!token) return { ok: false, code: 'unauthorized' };

  if (action === 'load') {
    return await L.rpc('hy_load', { p_token: token });
  }

  if (action === 'unit') {
    return await L.rpc('hy_unit_save', {
      p_token: token,
      p_subject: L.str(body.subject),
      p_stage: intOrNull(body.stage),
      p_unit_id: L.str(body.unitId).slice(0, 60),
      p_done: L.bool(body.done),
      p_advanced: L.bool(body.advanced),
      p_self_eval: body.selfEval == null ? null : L.str(body.selfEval),
      p_score: intOrNull(body.score)
    });
  }

  if (action === 'ssen') {
    return await L.rpc('hy_ssen_save', {
      p_token: token,
      p_book_id: L.str(body.bookId),
      p_done: L.bool(body.done)
    });
  }

  if (action === 'wrong_add') {
    return await L.rpc('hy_wrong_add', {
      p_token: token,
      p_subject: L.str(body.subject) || 'math',
      p_stage: intOrNull(body.stage),
      p_unit_id: L.str(body.unitId).slice(0, 60),
      p_unit_name: L.str(body.unitName).slice(0, 120),
      p_stage_name: L.str(body.stageName).slice(0, 60),
      p_problem: L.str(body.problem).slice(0, 1000),
      p_reason: L.str(body.reason).slice(0, 1000),
      p_retry_date: body.retryDate == null ? null : L.str(body.retryDate)
    });
  }

  if (action === 'wrong_update') {
    return await L.rpc('hy_wrong_update', {
      p_token: token,
      p_id: L.str(body.id),
      p_problem: L.str(body.problem).slice(0, 1000),
      p_reason: L.str(body.reason).slice(0, 1000),
      p_retry_date: body.retryDate == null ? null : L.str(body.retryDate),
      p_solved: typeof body.solved === 'boolean' ? body.solved : null
    });
  }

  if (action === 'wrong_delete') {
    return await L.rpc('hy_wrong_delete', { p_token: token, p_id: L.str(body.id) });
  }

  if (action === 'state_save') {
    return await L.rpc('hy_state_save', {
      p_token: token,
      p_state: body.state == null ? null : body.state
    });
  }

  if (action === 'pin_status') {
    return await L.rpc('hy_pin_status', { p_token: token });
  }
  if (action === 'parent_pin_setup') {
    return await L.rpc('hy_parent_pin_setup', { p_token: token, p_pin: L.str(body.pin).slice(0, 10) });
  }
  if (action === 'parent_pin_verify') {
    return await L.rpc('hy_parent_pin_verify', { p_token: token, p_pin: L.str(body.pin).slice(0, 10) });
  }
  if (action === 'parent_pin_change') {
    return await L.rpc('hy_parent_pin_change', {
      p_token: token, p_current: L.str(body.currentPin).slice(0, 10), p_new: L.str(body.newPin).slice(0, 10)
    });
  }
  if (action === 'child_pin_set') {
    return await L.rpc('hy_child_pin_set', {
      p_token: token, p_profile: L.str(body.profile).slice(0, 20), p_pin: L.str(body.pin).slice(0, 10),
      p_parent_pin: L.str(body.parentPin).slice(0, 10)
    });
  }
  if (action === 'child_pin_verify') {
    return await L.rpc('hy_child_pin_verify', {
      p_token: token, p_profile: L.str(body.profile).slice(0, 20), p_pin: L.str(body.pin).slice(0, 10)
    });
  }
  if (action === 'child_pin_remove') {
    return await L.rpc('hy_child_pin_remove', {
      p_token: token, p_profile: L.str(body.profile).slice(0, 20), p_parent_pin: L.str(body.parentPin).slice(0, 10)
    });
  }

  if (action === 'eng') {
    return await L.rpc('hy_eng_save', {
      p_token: token,
      p_day_id: L.str(body.dayId),
      p_listen: L.bool(body.listen),
      p_workbook: L.bool(body.workbook)
    });
  }

  return { ok: false, code: 'bad_action' };
});
