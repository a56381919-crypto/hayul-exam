-- 투플(구 『오늘의 공부』) · v6 마이그레이션: 가족 프로필(하율/하민) · 부모/아이 PIN 잠금 · 가족 계정 비밀번호 변경
-- · 프로필 데이터는 기존 hy_planner_state.state jsonb 안에 profiles: { hayul, hamin } 으로 저장한다(스키마 변경 없음, 기존 최상위 키는 hayul 로 호환).
-- · PIN 은 평문으로 저장하지 않는다 — pgcrypto bcrypt(crypt + gen_salt('bf', 10)) 해시만 public.hy_family_pins 에 저장한다.
-- · PIN 검증은 5번 연속 틀리면 5분 잠금(대상별 카운터).
-- · 여러 번 실행해도 안전(idempotent). hy_ 접두사 객체만 다루며 studies·profiles 등 다른 앱 객체는 건드리지 않는다.

-- 1. 가족 PIN 해시 테이블 -----------------------------------------------------
create table if not exists public.hy_family_pins (
  family_id uuid primary key references public.hy_families(id) on delete cascade,
  parent_pin_hash text,
  hayul_pin_hash text,
  hamin_pin_hash text,
  parent_fails int not null default 0,
  hayul_fails int not null default 0,
  hamin_fails int not null default 0,
  parent_locked_until timestamptz,
  hayul_locked_until timestamptz,
  hamin_locked_until timestamptz,
  updated_at timestamptz not null default now()
);

alter table public.hy_family_pins enable row level security;
revoke all on public.hy_family_pins from anon, authenticated;
grant usage on schema public to service_role;
grant all on public.hy_family_pins to service_role;

-- 2. PIN 상태 (해시는 절대 내보내지 않고 '설정됨' 여부만) ---------------------
create or replace function public.hy_pin_status(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_fid uuid := public.hy_auth_family(p_token);
  v_row public.hy_family_pins;
begin
  if v_fid is null then return jsonb_build_object('ok', false, 'code', 'unauthorized'); end if;
  select * into v_row from public.hy_family_pins where family_id = v_fid;
  return jsonb_build_object(
    'ok', true,
    'parent', v_row.parent_pin_hash is not null,
    'hayul', v_row.hayul_pin_hash is not null,
    'hamin', v_row.hamin_pin_hash is not null
  );
end $$;

-- 3. 내부: PIN 하나를 확인하고 실패 횟수·잠금을 기록한다 ---------------------
--    반환: { valid: bool, locked: bool, not_set: bool, attempts_left: int, bad_target: bool }
create or replace function public.hy_pin_try(p_fid uuid, p_target text, p_pin text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_row public.hy_family_pins;
  v_hash text;
  v_fails int;
  v_locked timestamptz;
  v_ok boolean;
begin
  select * into v_row from public.hy_family_pins where family_id = p_fid for update;
  if v_row.family_id is null then
    return jsonb_build_object('valid', false, 'locked', false, 'not_set', true);
  end if;
  if p_target = 'parent' then
    v_hash := v_row.parent_pin_hash; v_fails := v_row.parent_fails; v_locked := v_row.parent_locked_until;
  elsif p_target = 'hayul' then
    v_hash := v_row.hayul_pin_hash; v_fails := v_row.hayul_fails; v_locked := v_row.hayul_locked_until;
  elsif p_target = 'hamin' then
    v_hash := v_row.hamin_pin_hash; v_fails := v_row.hamin_fails; v_locked := v_row.hamin_locked_until;
  else
    return jsonb_build_object('valid', false, 'locked', false, 'bad_target', true);
  end if;
  if v_hash is null then
    return jsonb_build_object('valid', false, 'locked', false, 'not_set', true);
  end if;
  if v_locked is not null and v_locked > now() then
    return jsonb_build_object('valid', false, 'locked', true);
  end if;
  v_ok := extensions.crypt(coalesce(p_pin, ''), v_hash) = v_hash;
  if v_ok then
    if p_target = 'parent' then
      update public.hy_family_pins set parent_fails = 0, parent_locked_until = null, updated_at = now() where family_id = p_fid;
    elsif p_target = 'hayul' then
      update public.hy_family_pins set hayul_fails = 0, hayul_locked_until = null, updated_at = now() where family_id = p_fid;
    else
      update public.hy_family_pins set hamin_fails = 0, hamin_locked_until = null, updated_at = now() where family_id = p_fid;
    end if;
    return jsonb_build_object('valid', true, 'locked', false);
  end if;
  v_fails := v_fails + 1;
  if v_fails >= 5 then
    if p_target = 'parent' then
      update public.hy_family_pins set parent_fails = 0, parent_locked_until = now() + interval '5 minutes', updated_at = now() where family_id = p_fid;
    elsif p_target = 'hayul' then
      update public.hy_family_pins set hayul_fails = 0, hayul_locked_until = now() + interval '5 minutes', updated_at = now() where family_id = p_fid;
    else
      update public.hy_family_pins set hamin_fails = 0, hamin_locked_until = now() + interval '5 minutes', updated_at = now() where family_id = p_fid;
    end if;
    return jsonb_build_object('valid', false, 'locked', true, 'attempts_left', 0);
  end if;
  if p_target = 'parent' then
    update public.hy_family_pins set parent_fails = v_fails, updated_at = now() where family_id = p_fid;
  elsif p_target = 'hayul' then
    update public.hy_family_pins set hayul_fails = v_fails, updated_at = now() where family_id = p_fid;
  else
    update public.hy_family_pins set hamin_fails = v_fails, updated_at = now() where family_id = p_fid;
  end if;
  return jsonb_build_object('valid', false, 'locked', false, 'attempts_left', 5 - v_fails);
end $$;

-- 4. 부모 PIN 최초 설정 (이미 있으면 덮어쓰지 않음) ---------------------------
create or replace function public.hy_parent_pin_setup(p_token text, p_pin text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_fid uuid := public.hy_auth_family(p_token);
  v_row public.hy_family_pins;
begin
  if v_fid is null then return jsonb_build_object('ok', false, 'code', 'unauthorized'); end if;
  if p_pin is null or p_pin !~ '^[0-9]{4}$' then return jsonb_build_object('ok', false, 'code', 'bad_pin'); end if;
  insert into public.hy_family_pins (family_id, parent_pin_hash, parent_fails, parent_locked_until, updated_at)
  values (v_fid, extensions.crypt(p_pin, extensions.gen_salt('bf', 10)), 0, null, now())
  on conflict (family_id) do update
    set parent_pin_hash = excluded.parent_pin_hash, parent_fails = 0, parent_locked_until = null, updated_at = now()
    where public.hy_family_pins.parent_pin_hash is null
  returning * into v_row;
  if v_row.family_id is null then return jsonb_build_object('ok', false, 'code', 'already_set'); end if;
  return jsonb_build_object('ok', true, 'set', true);
end $$;

-- 5. 부모 PIN 확인 -------------------------------------------------------------
create or replace function public.hy_parent_pin_verify(p_token text, p_pin text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_fid uuid := public.hy_auth_family(p_token);
  r jsonb;
begin
  if v_fid is null then return jsonb_build_object('ok', false, 'code', 'unauthorized'); end if;
  if p_pin is null or p_pin !~ '^[0-9]{4}$' then return jsonb_build_object('ok', false, 'code', 'bad_pin'); end if;
  r := public.hy_pin_try(v_fid, 'parent', p_pin);
  if coalesce((r->>'not_set')::boolean, false) then return jsonb_build_object('ok', false, 'code', 'not_set'); end if;
  return jsonb_build_object('ok', true, 'valid', (r->>'valid')::boolean, 'locked', coalesce((r->>'locked')::boolean, false),
    'attempts_left', r->'attempts_left');
end $$;

-- 6. 부모 PIN 변경 (현재 PIN 확인 필요) ---------------------------------------
create or replace function public.hy_parent_pin_change(p_token text, p_current text, p_new text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_fid uuid := public.hy_auth_family(p_token);
  r jsonb;
begin
  if v_fid is null then return jsonb_build_object('ok', false, 'code', 'unauthorized'); end if;
  if p_new is null or p_new !~ '^[0-9]{4}$' then return jsonb_build_object('ok', false, 'code', 'bad_pin'); end if;
  if p_current is null or p_current !~ '^[0-9]{4}$' then return jsonb_build_object('ok', false, 'code', 'bad_pin'); end if;
  r := public.hy_pin_try(v_fid, 'parent', p_current);
  if coalesce((r->>'not_set')::boolean, false) then return jsonb_build_object('ok', false, 'code', 'not_set'); end if;
  if (r->>'valid')::boolean then
    update public.hy_family_pins
       set parent_pin_hash = extensions.crypt(p_new, extensions.gen_salt('bf', 10)),
           parent_fails = 0, parent_locked_until = null, updated_at = now()
     where family_id = v_fid;
    return jsonb_build_object('ok', true, 'valid', true, 'changed', true);
  end if;
  return jsonb_build_object('ok', true, 'valid', false, 'changed', false, 'locked', coalesce((r->>'locked')::boolean, false),
    'attempts_left', r->'attempts_left');
end $$;

-- 7. 아이 프로필 PIN 확인 (하율 / 하민) ---------------------------------------
create or replace function public.hy_child_pin_verify(p_token text, p_profile text, p_pin text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_fid uuid := public.hy_auth_family(p_token);
  v_profile text := lower(btrim(coalesce(p_profile, '')));
  r jsonb;
begin
  if v_fid is null then return jsonb_build_object('ok', false, 'code', 'unauthorized'); end if;
  if v_profile not in ('hayul', 'hamin') then return jsonb_build_object('ok', false, 'code', 'bad_profile'); end if;
  if p_pin is null or p_pin !~ '^[0-9]{4}$' then return jsonb_build_object('ok', false, 'code', 'bad_pin'); end if;
  r := public.hy_pin_try(v_fid, v_profile, p_pin);
  if coalesce((r->>'not_set')::boolean, false) then return jsonb_build_object('ok', false, 'code', 'not_set'); end if;
  return jsonb_build_object('ok', true, 'valid', (r->>'valid')::boolean, 'locked', coalesce((r->>'locked')::boolean, false),
    'attempts_left', r->'attempts_left');
end $$;

-- 8. 아이 프로필 PIN 설정·변경 (부모 PIN 확인 필요) ---------------------------
create or replace function public.hy_child_pin_set(p_token text, p_profile text, p_pin text, p_parent_pin text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_fid uuid := public.hy_auth_family(p_token);
  v_profile text := lower(btrim(coalesce(p_profile, '')));
  r jsonb;
begin
  if v_fid is null then return jsonb_build_object('ok', false, 'code', 'unauthorized'); end if;
  if v_profile not in ('hayul', 'hamin') then return jsonb_build_object('ok', false, 'code', 'bad_profile'); end if;
  if p_pin is null or p_pin !~ '^[0-9]{4}$' then return jsonb_build_object('ok', false, 'code', 'bad_pin'); end if;
  r := public.hy_pin_try(v_fid, 'parent', coalesce(p_parent_pin, ''));
  if coalesce((r->>'not_set')::boolean, false) then return jsonb_build_object('ok', false, 'code', 'parent_not_set'); end if;
  if not (r->>'valid')::boolean then
    return jsonb_build_object('ok', true, 'valid', false, 'set', false, 'locked', coalesce((r->>'locked')::boolean, false),
      'attempts_left', r->'attempts_left');
  end if;
  if v_profile = 'hayul' then
    update public.hy_family_pins set hayul_pin_hash = extensions.crypt(p_pin, extensions.gen_salt('bf', 10)),
      hayul_fails = 0, hayul_locked_until = null, updated_at = now() where family_id = v_fid;
  else
    update public.hy_family_pins set hamin_pin_hash = extensions.crypt(p_pin, extensions.gen_salt('bf', 10)),
      hamin_fails = 0, hamin_locked_until = null, updated_at = now() where family_id = v_fid;
  end if;
  return jsonb_build_object('ok', true, 'valid', true, 'set', true);
end $$;

-- 9. 아이 프로필 PIN 해제 (부모 PIN 확인 필요) -------------------------------
create or replace function public.hy_child_pin_remove(p_token text, p_profile text, p_parent_pin text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_fid uuid := public.hy_auth_family(p_token);
  v_profile text := lower(btrim(coalesce(p_profile, '')));
  r jsonb;
begin
  if v_fid is null then return jsonb_build_object('ok', false, 'code', 'unauthorized'); end if;
  if v_profile not in ('hayul', 'hamin') then return jsonb_build_object('ok', false, 'code', 'bad_profile'); end if;
  r := public.hy_pin_try(v_fid, 'parent', coalesce(p_parent_pin, ''));
  if coalesce((r->>'not_set')::boolean, false) then return jsonb_build_object('ok', false, 'code', 'parent_not_set'); end if;
  if not (r->>'valid')::boolean then
    return jsonb_build_object('ok', true, 'valid', false, 'removed', false, 'locked', coalesce((r->>'locked')::boolean, false),
      'attempts_left', r->'attempts_left');
  end if;
  if v_profile = 'hayul' then
    update public.hy_family_pins set hayul_pin_hash = null, hayul_fails = 0, hayul_locked_until = null, updated_at = now() where family_id = v_fid;
  else
    update public.hy_family_pins set hamin_pin_hash = null, hamin_fails = 0, hamin_locked_until = null, updated_at = now() where family_id = v_fid;
  end if;
  return jsonb_build_object('ok', true, 'valid', true, 'removed', true);
end $$;

-- 10. 가족 계정 비밀번호 변경 (현재 비밀번호 확인 → 새 bcrypt 해시) ------------
create or replace function public.hy_change_password(p_token text, p_old text, p_new text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_fid uuid := public.hy_auth_family(p_token);
  v_family public.hy_families;
  v_new text := coalesce(p_new, '');
begin
  if v_fid is null then return jsonb_build_object('ok', false, 'code', 'unauthorized'); end if;
  if length(v_new) < 4 or length(v_new) > 100 then return jsonb_build_object('ok', false, 'code', 'bad_password'); end if;
  select * into v_family from public.hy_families where id = v_fid;
  if v_family.id is null then return jsonb_build_object('ok', false, 'code', 'unauthorized'); end if;
  if extensions.crypt(coalesce(p_old, ''), v_family.password_hash) <> v_family.password_hash then
    return jsonb_build_object('ok', false, 'code', 'wrong_password');
  end if;
  update public.hy_families
     set password_hash = extensions.crypt(v_new, extensions.gen_salt('bf', 10)), updated_at = now()
   where id = v_fid;
  -- 다른 기기의 세션은 로그아웃하고 현재 기기 세션은 그대로 둔다
  delete from public.hy_sessions
   where family_id = v_fid
     and token_hash <> encode(extensions.digest(btrim(p_token), 'sha256'), 'hex');
  return jsonb_build_object('ok', true, 'changed', true);
end $$;

-- 11. 불러오기 — hy_load 결과에 PIN 설정 여부(pins)를 더한다 ------------------
--     시그니처(p_token text)는 그대로라 기존 호출·권한과 호환된다.
create or replace function public.hy_load(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_fid uuid := public.hy_auth_family(p_token);
  v_name text;
  v_pins public.hy_family_pins;
begin
  if v_fid is null then return jsonb_build_object('ok', false, 'code', 'unauthorized'); end if;
  select username into v_name from public.hy_families where id = v_fid;
  select * into v_pins from public.hy_family_pins where family_id = v_fid;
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
    'state', (select state from public.hy_planner_state where family_id = v_fid),
    'pins', jsonb_build_object(
      'parent', v_pins.parent_pin_hash is not null,
      'hayul', v_pins.hayul_pin_hash is not null,
      'hamin', v_pins.hamin_pin_hash is not null
    )
  );
end $$;

-- 12. 함수 실행 권한: service_role 만 -----------------------------------------
do $$
declare
  fn text;
begin
  foreach fn in array array[
    'public.hy_pin_status(text)',
    'public.hy_pin_try(uuid,text,text)',
    'public.hy_parent_pin_setup(text,text)',
    'public.hy_parent_pin_verify(text,text)',
    'public.hy_parent_pin_change(text,text,text)',
    'public.hy_child_pin_verify(text,text,text)',
    'public.hy_child_pin_set(text,text,text,text)',
    'public.hy_child_pin_remove(text,text,text)',
    'public.hy_change_password(text,text,text)',
    'public.hy_load(text)'
  ] loop
    execute 'revoke all on function ' || fn || ' from public, anon, authenticated';
    execute 'grant execute on function ' || fn || ' to service_role';
  end loop;
end $$;

notify pgrst, 'reload schema';
