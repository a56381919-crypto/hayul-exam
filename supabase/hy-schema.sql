-- 하율 초졸 검정고시 학습계획 · Supabase 스키마
-- 기존 테이블(함께챌린지·마음자람홈스쿨)과 완전히 분리된 hy_ 접두사 테이블만 만든다.
-- 모든 접근은 Vercel 서버리스 함수(service_role)에서만 하고, anon/authenticated 는 아무 권한도 주지 않는다.

-- 0. 확장 (이미 있으면 그대로) --------------------------------------------------
create extension if not exists pgcrypto with schema extensions;

-- 1. 가족 계정 ---------------------------------------------------------------
create table if not exists public.hy_families (
  id uuid primary key default gen_random_uuid(),
  username text not null unique,
  password_hash text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. 가족 세션 (토큰은 SHA-256 해시로만 저장) ---------------------------------
create table if not exists public.hy_sessions (
  token_hash text primary key,
  family_id uuid not null references public.hy_families(id) on delete cascade,
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  expires_at timestamptz not null
);
create index if not exists hy_sessions_family_idx on public.hy_sessions (family_id);

-- 3. 단원 진행 (수학·국어·과학·사회 × 6단계 × 단원) --------------------------
create table if not exists public.hy_unit_progress (
  family_id uuid not null references public.hy_families(id) on delete cascade,
  subject text not null check (subject in ('math','korean','science','social')),
  stage int not null check (stage between 1 and 6),
  unit_id text not null,
  done boolean not null default false,
  advanced boolean not null default false,
  self_eval text check (self_eval is null or self_eval in ('good','ok','hard')),
  score int check (score is null or score between 0 and 100),
  updated_at timestamptz not null default now(),
  primary key (family_id, subject, stage, unit_id)
);

-- 4. 쎈 연산 교재별 완료 -----------------------------------------------
create table if not exists public.hy_ssen_progress (
  family_id uuid not null references public.hy_families(id) on delete cascade,
  book_id text not null,
  done boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (family_id, book_id)
);

-- 5. 오답노트 (수학·국어·과학·사회 단원별) ---------------------------------
create table if not exists public.hy_wrong_notes (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.hy_families(id) on delete cascade,
  subject text not null default 'math' check (subject in ('math','korean','science','social')),
  stage int not null check (stage between 1 and 6),
  unit_id text not null,
  unit_name text not null default '',
  stage_name text not null default '',
  problem text not null check (length(btrim(problem)) > 0),
  reason text not null default '',
  retry_date date,
  solved boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists hy_wrong_notes_family_idx on public.hy_wrong_notes (family_id, solved, stage, unit_id);

-- 6. 영어 날짜별 체크 (집중듣기 / 워크북) -----------------------------------
create table if not exists public.hy_english_progress (
  family_id uuid not null references public.hy_families(id) on delete cascade,
  day_id text not null,
  listen boolean not null default false,
  workbook boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (family_id, day_id)
);

-- 7. 영어 MP3 메타데이터 (실제 파일은 private 버킷 hy-english-audio) --------
create table if not exists public.hy_english_audio (
  family_id uuid not null references public.hy_families(id) on delete cascade,
  day_id text not null,
  storage_path text not null,
  file_name text not null default '',
  file_size bigint not null default 0,
  mime text not null default 'audio/mpeg',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (family_id, day_id)
);

-- 7-b. 가족 단위 플래너 상태 (『투플』 S 객체, JSONB — v6부터 profiles: { hayul, hamin } 포함) --
create table if not exists public.hy_planner_state (
  family_id uuid primary key references public.hy_families(id) on delete cascade,
  state jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

-- 7-c. 가족 PIN 해시 (v6 · 평문 저장 금지, pgcrypto bcrypt 해시만) -----------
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

-- 8. RLS + 권한: anon/authenticated 는 전부 차단 (service_role 만 접근) -------
alter table public.hy_families enable row level security;
alter table public.hy_sessions enable row level security;
alter table public.hy_unit_progress enable row level security;
alter table public.hy_ssen_progress enable row level security;
alter table public.hy_wrong_notes enable row level security;
alter table public.hy_english_progress enable row level security;
alter table public.hy_english_audio enable row level security;
alter table public.hy_planner_state enable row level security;
alter table public.hy_family_pins enable row level security;

revoke all on public.hy_families from anon, authenticated;
revoke all on public.hy_sessions from anon, authenticated;
revoke all on public.hy_unit_progress from anon, authenticated;
revoke all on public.hy_ssen_progress from anon, authenticated;
revoke all on public.hy_wrong_notes from anon, authenticated;
revoke all on public.hy_english_progress from anon, authenticated;
revoke all on public.hy_english_audio from anon, authenticated;
revoke all on public.hy_planner_state from anon, authenticated;
revoke all on public.hy_family_pins from anon, authenticated;

-- service_role(Vercel 서버리스 함수)만 테이블을 읽고 쓴다
grant usage on schema public to service_role;
grant all on public.hy_families to service_role;
grant all on public.hy_sessions to service_role;
grant all on public.hy_unit_progress to service_role;
grant all on public.hy_ssen_progress to service_role;
grant all on public.hy_wrong_notes to service_role;
grant all on public.hy_english_progress to service_role;
grant all on public.hy_english_audio to service_role;
grant all on public.hy_planner_state to service_role;
grant all on public.hy_family_pins to service_role;

-- 9. 내부 도우미: 세션 토큰 → 가족 id (없거나 만료면 null) --------------------
create or replace function public.hy_auth_family(p_token text)
returns uuid
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_id uuid;
begin
  if p_token is null or length(btrim(p_token)) < 32 then return null; end if;
  select s.family_id into v_id
    from public.hy_sessions s
   where s.token_hash = encode(extensions.digest(btrim(p_token), 'sha256'), 'hex')
     and s.expires_at > now();
  if v_id is null then return null; end if;
  update public.hy_sessions
     set last_seen_at = now()
   where token_hash = encode(extensions.digest(btrim(p_token), 'sha256'), 'hex');
  return v_id;
end $$;

create or replace function public.hy_auth_me(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_family public.hy_families;
  v_hash text := encode(extensions.digest(coalesce(btrim(p_token), ''), 'sha256'), 'hex');
begin
  select f.* into v_family
    from public.hy_sessions s
    join public.hy_families f on f.id = s.family_id
   where s.token_hash = v_hash and s.expires_at > now();
  if v_family.id is null then
    return jsonb_build_object('ok', false, 'code', 'unauthorized');
  end if;
  update public.hy_sessions set last_seen_at = now() where token_hash = v_hash;
  return jsonb_build_object('ok', true, 'username', v_family.username, 'family_id', v_family.id);
end $$;

-- 10. 회원가입 · 로그인 · 로그아웃 ------------------------------------------
create or replace function public.hy_auth_signup(p_username text, p_password text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_name text := lower(btrim(coalesce(p_username, '')));
  v_pw text := coalesce(p_password, '');
  v_id uuid;
  v_token text;
  v_exp timestamptz := now() + interval '60 days';
begin
  if v_name !~ '^[가-힣a-z0-9._-]{2,20}$' then
    return jsonb_build_object('ok', false, 'code', 'bad_username');
  end if;
  if length(v_pw) < 4 or length(v_pw) > 100 then
    return jsonb_build_object('ok', false, 'code', 'bad_password');
  end if;
  if exists (select 1 from public.hy_families where username = v_name) then
    return jsonb_build_object('ok', false, 'code', 'username_taken');
  end if;
  insert into public.hy_families (username, password_hash)
  values (v_name, extensions.crypt(v_pw, extensions.gen_salt('bf', 10)))
  returning id into v_id;
  v_token := encode(extensions.gen_random_bytes(32), 'hex');
  insert into public.hy_sessions (token_hash, family_id, expires_at)
  values (encode(extensions.digest(v_token, 'sha256'), 'hex'), v_id, v_exp);
  return jsonb_build_object('ok', true, 'token', v_token, 'username', v_name, 'expires_at', v_exp);
end $$;

create or replace function public.hy_auth_login(p_username text, p_password text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_name text := lower(btrim(coalesce(p_username, '')));
  v_pw text := coalesce(p_password, '');
  v_family public.hy_families;
  v_token text;
  v_exp timestamptz := now() + interval '60 days';
begin
  select * into v_family from public.hy_families where username = v_name;
  if v_family.id is null or extensions.crypt(v_pw, v_family.password_hash) <> v_family.password_hash then
    return jsonb_build_object('ok', false, 'code', 'invalid_credentials');
  end if;
  delete from public.hy_sessions where family_id = v_family.id and expires_at <= now();
  v_token := encode(extensions.gen_random_bytes(32), 'hex');
  insert into public.hy_sessions (token_hash, family_id, expires_at)
  values (encode(extensions.digest(v_token, 'sha256'), 'hex'), v_family.id, v_exp);
  return jsonb_build_object('ok', true, 'token', v_token, 'username', v_family.username, 'expires_at', v_exp);
end $$;

create or replace function public.hy_auth_logout(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
begin
  delete from public.hy_sessions
   where token_hash = encode(extensions.digest(coalesce(btrim(p_token), ''), 'sha256'), 'hex');
  return jsonb_build_object('ok', true);
end $$;

-- 11. 전체 불러오기 ---------------------------------------------------------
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

-- 11-a2. PIN 잠금 (v6) · 가족 계정 비밀번호 변경 ------------------------------
-- PIN 상태 (해시는 내보내지 않고 '설정됨' 여부만)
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
  return jsonb_build_object('ok', true,
    'parent', v_row.parent_pin_hash is not null,
    'hayul', v_row.hayul_pin_hash is not null,
    'hamin', v_row.hamin_pin_hash is not null);
end $$;

-- 내부: PIN 하나를 확인하고 실패 횟수·잠금(5번 → 5분)을 기록한다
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
  delete from public.hy_sessions
   where family_id = v_fid
     and token_hash <> encode(extensions.digest(btrim(p_token), 'sha256'), 'hex');
  return jsonb_build_object('ok', true, 'changed', true);
end $$;

-- 11-b. 플래너 상태 저장 (v3 · 『오늘의 공부』 S 객체) ------------------------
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

-- 12. 단원 저장 -------------------------------------------------------------
create or replace function public.hy_unit_save(
  p_token text, p_subject text, p_stage int, p_unit_id text,
  p_done boolean, p_advanced boolean, p_self_eval text, p_score int)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_fid uuid := public.hy_auth_family(p_token);
  v_eval text := nullif(btrim(coalesce(p_self_eval, '')), '');
  v_row public.hy_unit_progress;
begin
  if v_fid is null then return jsonb_build_object('ok', false, 'code', 'unauthorized'); end if;
  if p_subject not in ('math','korean','science','social') then return jsonb_build_object('ok', false, 'code', 'bad_subject'); end if;
  if p_stage is null or p_stage < 1 or p_stage > 6 then return jsonb_build_object('ok', false, 'code', 'bad_stage'); end if;
  if p_unit_id is null or length(btrim(p_unit_id)) < 1 or length(p_unit_id) > 60 then return jsonb_build_object('ok', false, 'code', 'bad_unit'); end if;
  if v_eval is not null and v_eval not in ('good','ok','hard') then return jsonb_build_object('ok', false, 'code', 'bad_eval'); end if;
  if p_score is not null and (p_score < 0 or p_score > 100) then return jsonb_build_object('ok', false, 'code', 'bad_score'); end if;
  insert into public.hy_unit_progress (family_id, subject, stage, unit_id, done, advanced, self_eval, score, updated_at)
  values (v_fid, p_subject, p_stage, btrim(p_unit_id), coalesce(p_done, false), coalesce(p_advanced, false), v_eval, p_score, now())
  on conflict (family_id, subject, stage, unit_id) do update
    set done = excluded.done, advanced = excluded.advanced,
        self_eval = excluded.self_eval, score = excluded.score, updated_at = now()
  returning * into v_row;
  return jsonb_build_object('ok', true, 'unit', jsonb_build_object(
    'subject', v_row.subject, 'stage', v_row.stage, 'unit_id', v_row.unit_id,
    'done', v_row.done, 'advanced', v_row.advanced, 'self_eval', v_row.self_eval,
    'score', v_row.score, 'updated_at', v_row.updated_at));
end $$;

-- 13. 쎈 연산 저장 ----------------------------------------------------------
create or replace function public.hy_ssen_save(p_token text, p_book_id text, p_done boolean)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_fid uuid := public.hy_auth_family(p_token);
  v_row public.hy_ssen_progress;
begin
  if v_fid is null then return jsonb_build_object('ok', false, 'code', 'unauthorized'); end if;
  if p_book_id is null or p_book_id not in ('ssen-4-2','ssen-5-1','ssen-5-2','ssen-6-1','ssen-6-2') then
    return jsonb_build_object('ok', false, 'code', 'bad_book');
  end if;
  insert into public.hy_ssen_progress (family_id, book_id, done, updated_at)
  values (v_fid, p_book_id, coalesce(p_done, false), now())
  on conflict (family_id, book_id) do update set done = excluded.done, updated_at = now()
  returning * into v_row;
  return jsonb_build_object('ok', true, 'book_id', v_row.book_id, 'done', v_row.done, 'updated_at', v_row.updated_at);
end $$;

-- 14. 오답노트 추가·수정·삭제 ------------------------------------------------
create or replace function public.hy_wrong_add(
  p_token text, p_subject text, p_stage int, p_unit_id text,
  p_unit_name text, p_stage_name text, p_problem text, p_reason text, p_retry_date text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_fid uuid := public.hy_auth_family(p_token);
  v_subject text := coalesce(nullif(btrim(coalesce(p_subject, '')), ''), 'math');
  v_problem text := btrim(coalesce(p_problem, ''));
  v_reason text := btrim(coalesce(p_reason, ''));
  v_date date := null;
  v_row public.hy_wrong_notes;
begin
  if v_fid is null then return jsonb_build_object('ok', false, 'code', 'unauthorized'); end if;
  if v_subject not in ('math', 'korean', 'science', 'social') then
    return jsonb_build_object('ok', false, 'code', 'bad_subject');
  end if;
  if p_stage is null or p_stage < 1 or p_stage > 6 then return jsonb_build_object('ok', false, 'code', 'bad_stage'); end if;
  if length(v_problem) < 1 then return jsonb_build_object('ok', false, 'code', 'empty_problem'); end if;
  if length(v_problem) > 1000 or length(v_reason) > 1000 then return jsonb_build_object('ok', false, 'code', 'too_long'); end if;
  if nullif(btrim(coalesce(p_retry_date, '')), '') is not null then
    if p_retry_date !~ '^\d{4}-\d{2}-\d{2}$' then return jsonb_build_object('ok', false, 'code', 'bad_date'); end if;
    v_date := p_retry_date::date;
  end if;
  insert into public.hy_wrong_notes (family_id, subject, stage, unit_id, unit_name, stage_name, problem, reason, retry_date)
  values (v_fid, v_subject, p_stage, btrim(coalesce(p_unit_id, '')), left(coalesce(p_unit_name, ''), 120),
          left(coalesce(p_stage_name, ''), 60), v_problem, v_reason, v_date)
  returning * into v_row;
  return jsonb_build_object('ok', true, 'note', jsonb_build_object(
    'id', v_row.id, 'subject', v_row.subject, 'stage', v_row.stage, 'unit_id', v_row.unit_id,
    'unit_name', v_row.unit_name, 'stage_name', v_row.stage_name, 'problem', v_row.problem,
    'reason', v_row.reason, 'retry_date', v_row.retry_date, 'solved', v_row.solved,
    'created_at', v_row.created_at, 'updated_at', v_row.updated_at));
end $$;

create or replace function public.hy_wrong_update(
  p_token text, p_id uuid, p_problem text, p_reason text, p_retry_date text, p_solved boolean)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_fid uuid := public.hy_auth_family(p_token);
  v_problem text := btrim(coalesce(p_problem, ''));
  v_reason text := btrim(coalesce(p_reason, ''));
  v_date date := null;
  v_row public.hy_wrong_notes;
begin
  if v_fid is null then return jsonb_build_object('ok', false, 'code', 'unauthorized'); end if;
  if p_id is null then return jsonb_build_object('ok', false, 'code', 'bad_id'); end if;
  if length(v_problem) < 1 then return jsonb_build_object('ok', false, 'code', 'empty_problem'); end if;
  if length(v_problem) > 1000 or length(v_reason) > 1000 then return jsonb_build_object('ok', false, 'code', 'too_long'); end if;
  if nullif(btrim(coalesce(p_retry_date, '')), '') is not null then
    if p_retry_date !~ '^\d{4}-\d{2}-\d{2}$' then return jsonb_build_object('ok', false, 'code', 'bad_date'); end if;
    v_date := p_retry_date::date;
  end if;
  update public.hy_wrong_notes
     set problem = v_problem, reason = v_reason, retry_date = v_date,
         solved = coalesce(p_solved, solved), updated_at = now()
   where id = p_id and family_id = v_fid
  returning * into v_row;
  if v_row.id is null then return jsonb_build_object('ok', false, 'code', 'not_found'); end if;
  return jsonb_build_object('ok', true, 'note', jsonb_build_object(
    'id', v_row.id, 'subject', v_row.subject, 'stage', v_row.stage, 'unit_id', v_row.unit_id,
    'unit_name', v_row.unit_name, 'stage_name', v_row.stage_name, 'problem', v_row.problem,
    'reason', v_row.reason, 'retry_date', v_row.retry_date, 'solved', v_row.solved,
    'created_at', v_row.created_at, 'updated_at', v_row.updated_at));
end $$;

create or replace function public.hy_wrong_delete(p_token text, p_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_fid uuid := public.hy_auth_family(p_token);
  v_count int;
begin
  if v_fid is null then return jsonb_build_object('ok', false, 'code', 'unauthorized'); end if;
  delete from public.hy_wrong_notes where id = p_id and family_id = v_fid;
  get diagnostics v_count = row_count;
  if v_count = 0 then return jsonb_build_object('ok', false, 'code', 'not_found'); end if;
  return jsonb_build_object('ok', true, 'id', p_id);
end $$;

-- 15. 영어 체크 저장 --------------------------------------------------------
create or replace function public.hy_eng_save(p_token text, p_day_id text, p_listen boolean, p_workbook boolean)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_fid uuid := public.hy_auth_family(p_token);
  v_day text := btrim(coalesce(p_day_id, ''));
  v_row public.hy_english_progress;
begin
  if v_fid is null then return jsonb_build_object('ok', false, 'code', 'unauthorized'); end if;
  if v_day !~ '^[a-z0-9_-]{1,30}$' then return jsonb_build_object('ok', false, 'code', 'bad_day'); end if;
  insert into public.hy_english_progress (family_id, day_id, listen, workbook, updated_at)
  values (v_fid, v_day, coalesce(p_listen, false), coalesce(p_workbook, false), now())
  on conflict (family_id, day_id) do update
    set listen = excluded.listen, workbook = excluded.workbook, updated_at = now()
  returning * into v_row;
  return jsonb_build_object('ok', true, 'day_id', v_row.day_id, 'listen', v_row.listen, 'workbook', v_row.workbook, 'updated_at', v_row.updated_at);
end $$;

-- 16. 영어 MP3 메타데이터 ----------------------------------------------------
create or replace function public.hy_audio_get(p_token text, p_day_id text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_fid uuid := public.hy_auth_family(p_token);
  v_row public.hy_english_audio;
begin
  if v_fid is null then return jsonb_build_object('ok', false, 'code', 'unauthorized'); end if;
  select * into v_row from public.hy_english_audio where family_id = v_fid and day_id = btrim(coalesce(p_day_id, ''));
  if v_row.day_id is null then return jsonb_build_object('ok', false, 'code', 'not_found'); end if;
  return jsonb_build_object('ok', true, 'day_id', v_row.day_id, 'storage_path', v_row.storage_path,
    'file_name', v_row.file_name, 'file_size', v_row.file_size, 'mime', v_row.mime, 'updated_at', v_row.updated_at);
end $$;

create or replace function public.hy_audio_register(
  p_token text, p_day_id text, p_storage_path text, p_file_name text, p_file_size bigint, p_mime text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_fid uuid := public.hy_auth_family(p_token);
  v_day text := btrim(coalesce(p_day_id, ''));
  v_path text := btrim(coalesce(p_storage_path, ''));
  v_row public.hy_english_audio;
begin
  if v_fid is null then return jsonb_build_object('ok', false, 'code', 'unauthorized'); end if;
  if v_day !~ '^[a-z0-9_-]{1,30}$' then return jsonb_build_object('ok', false, 'code', 'bad_day'); end if;
  if p_file_size is null or p_file_size <= 0 or p_file_size > 52428800 then return jsonb_build_object('ok', false, 'code', 'bad_size'); end if;
  if coalesce(p_mime, '') not in ('audio/mpeg','audio/mp3') then return jsonb_build_object('ok', false, 'code', 'bad_type'); end if;
  -- 파일 경로는 '{가족 id}/{날짜 id}-{무작위}.mp3' 만 허용 (교체 때마다 새 경로)
  if v_path !~ ('^' || v_fid::text || '/' || v_day || '-[a-z0-9]{4,24}\.mp3$') then
    return jsonb_build_object('ok', false, 'code', 'bad_path');
  end if;
  insert into public.hy_english_audio (family_id, day_id, storage_path, file_name, file_size, mime, updated_at)
  values (v_fid, v_day, v_path, left(coalesce(p_file_name, ''), 200), p_file_size, p_mime, now())
  on conflict (family_id, day_id) do update
    set storage_path = excluded.storage_path, file_name = excluded.file_name,
        file_size = excluded.file_size, mime = excluded.mime, updated_at = now()
  returning * into v_row;
  return jsonb_build_object('ok', true, 'audio', jsonb_build_object(
    'day_id', v_row.day_id, 'file_name', v_row.file_name, 'file_size', v_row.file_size,
    'mime', v_row.mime, 'updated_at', v_row.updated_at));
end $$;

create or replace function public.hy_audio_delete(p_token text, p_day_id text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_fid uuid := public.hy_auth_family(p_token);
  v_row public.hy_english_audio;
begin
  if v_fid is null then return jsonb_build_object('ok', false, 'code', 'unauthorized'); end if;
  delete from public.hy_english_audio
   where family_id = v_fid and day_id = btrim(coalesce(p_day_id, ''))
  returning * into v_row;
  if v_row.day_id is null then return jsonb_build_object('ok', true, 'deleted', false, 'storage_path', null); end if;
  return jsonb_build_object('ok', true, 'deleted', true, 'storage_path', v_row.storage_path);
end $$;

-- 17. 함수 실행 권한: service_role 만 ---------------------------------------
do $$
declare
  fn text;
begin
  foreach fn in array array[
    'public.hy_auth_family(text)',
    'public.hy_auth_me(text)',
    'public.hy_auth_signup(text,text)',
    'public.hy_auth_login(text,text)',
    'public.hy_auth_logout(text)',
    'public.hy_load(text)',
    'public.hy_pin_status(text)',
    'public.hy_pin_try(uuid,text,text)',
    'public.hy_parent_pin_setup(text,text)',
    'public.hy_parent_pin_verify(text,text)',
    'public.hy_parent_pin_change(text,text,text)',
    'public.hy_child_pin_verify(text,text,text)',
    'public.hy_child_pin_set(text,text,text,text)',
    'public.hy_child_pin_remove(text,text,text)',
    'public.hy_change_password(text,text,text)',
    'public.hy_state_save(text,jsonb)',
    'public.hy_unit_save(text,text,int,text,boolean,boolean,text,int)',
    'public.hy_ssen_save(text,text,boolean)',
    'public.hy_wrong_add(text,text,int,text,text,text,text,text,text)',
    'public.hy_wrong_update(text,uuid,text,text,text,boolean)',
    'public.hy_wrong_delete(text,uuid)',
    'public.hy_eng_save(text,text,boolean,boolean)',
    'public.hy_audio_get(text,text)',
    'public.hy_audio_register(text,text,text,text,bigint,text)',
    'public.hy_audio_delete(text,text)'
  ] loop
    execute 'revoke all on function ' || fn || ' from public, anon, authenticated';
    execute 'grant execute on function ' || fn || ' to service_role';
  end loop;
end $$;

-- 18. 비공개 버킷 hy-english-audio (50MB, MP3 만) ----------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('hy-english-audio', 'hy-english-audio', false, 52428800, array['audio/mpeg','audio/mp3'])
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

notify pgrst, 'reload schema';
