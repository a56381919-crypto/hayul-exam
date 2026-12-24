-- 하율 초졸 검정고시 학습계획 · v3 마이그레이션: 『오늘의 공부』 시안 전면 반영
-- 새 테이블 public.hy_planner_state (가족 단위 플래너 상태 JSONB) + hy_state_save RPC + hy_load 에 state 추가.
-- 여러 번 실행해도 안전(idempotent). hy_ 접두사 객체만 다루며 studies·profiles 등 다른 앱 객체는 건드리지 않는다.

-- 1. 가족 단위 플래너 상태 ----------------------------------------------------
create table if not exists public.hy_planner_state (
  family_id uuid primary key references public.hy_families(id) on delete cascade,
  state jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.hy_planner_state enable row level security;
revoke all on public.hy_planner_state from anon, authenticated;
grant usage on schema public to service_role;
grant all on public.hy_planner_state to service_role;

-- 2. 플래너 상태 저장 (세션 토큰 확인 후 가족별 1행 upsert) --------------------
create or replace function public.hy_state_save(p_token text, p_state jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_fid uuid := public.hy_auth_family(p_token);
  v_row public.hy_planner_state;
begin
  if v_fid is null then return jsonb_build_object('ok', false, 'code', 'unauthorized'); end if;
  if p_state is null or jsonb_typeof(p_state) <> 'object' then
    return jsonb_build_object('ok', false, 'code', 'bad_state');
  end if;
  if octet_length(p_state::text) > 500000 then
    return jsonb_build_object('ok', false, 'code', 'too_large');
  end if;
  insert into public.hy_planner_state (family_id, state, updated_at)
  values (v_fid, p_state, now())
  on conflict (family_id) do update
    set state = excluded.state, updated_at = now()
  returning * into v_row;
  return jsonb_build_object('ok', true, 'updated_at', v_row.updated_at);
end $$;

-- 3. 불러오기 — 기존 hy_load 결과에 플래너 state(jsonb 또는 null)를 더한다 ------
--    시그니처(p_token text)는 그대로라 기존 호출·권한과 호환된다.
create or replace function public.hy_load(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_fid uuid := public.hy_auth_family(p_token);
  v_name text;
begin
  if v_fid is null then return jsonb_build_object('ok', false, 'code', 'unauthorized'); end if;
  select username into v_name from public.hy_families where id = v_fid;
  return jsonb_build_object(
    'ok', true,
    'username', v_name,
    'units', coalesce((
      select jsonb_agg(jsonb_build_object(
        'subject', subject, 'stage', stage, 'unit_id', unit_id,
        'done', done, 'advanced', advanced, 'self_eval', self_eval, 'score', score,
        'updated_at', updated_at))
      from public.hy_unit_progress where family_id = v_fid), '[]'::jsonb),
    'ssen', coalesce((
      select jsonb_agg(jsonb_build_object('book_id', book_id, 'done', done, 'updated_at', updated_at))
      from public.hy_ssen_progress where family_id = v_fid), '[]'::jsonb),
    'wrong', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', id, 'subject', subject, 'stage', stage, 'unit_id', unit_id,
        'unit_name', unit_name, 'stage_name', stage_name,
        'problem', problem, 'reason', reason, 'retry_date', retry_date,
        'solved', solved, 'created_at', created_at, 'updated_at', updated_at)
        order by solved asc, retry_date asc nulls last, created_at desc)
      from public.hy_wrong_notes where family_id = v_fid), '[]'::jsonb),
    'english', coalesce((
      select jsonb_agg(jsonb_build_object('day_id', day_id, 'listen', listen, 'workbook', workbook, 'updated_at', updated_at))
      from public.hy_english_progress where family_id = v_fid), '[]'::jsonb),
    'audio', coalesce((
      select jsonb_agg(jsonb_build_object(
        'day_id', day_id, 'file_name', file_name, 'file_size', file_size, 'mime', mime, 'updated_at', updated_at))
      from public.hy_english_audio where family_id = v_fid), '[]'::jsonb),
    'state', (select state from public.hy_planner_state where family_id = v_fid)
  );
end $$;

-- 4. 함수 실행 권한: service_role 만 -----------------------------------------
revoke all on function public.hy_state_save(text, jsonb) from public, anon, authenticated;
grant execute on function public.hy_state_save(text, jsonb) to service_role;
revoke all on function public.hy_load(text) from public, anon, authenticated;
grant execute on function public.hy_load(text) to service_role;

notify pgrst, 'reload schema';
