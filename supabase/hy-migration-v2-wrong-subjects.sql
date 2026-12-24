-- 하율 초졸 검정고시 학습계획 · v2 마이그레이션 (2026-12-24)
-- 1) hy_wrong_notes 를 수학 전용에서 수학·국어·과학·사회 오답노트로 확장
-- 2) hy_wrong_add 가 과목(subject)을 받아 저장하도록 변경
-- hy_ 접두사 객체만 바꾼다. 기존 함께챌린지·마음자람홈스쿨 테이블/함수는 건드리지 않는다.
-- 여러 번 실행해도 안전하다.

alter table public.hy_wrong_notes drop constraint if exists hy_wrong_notes_subject_check;
alter table public.hy_wrong_notes
  add constraint hy_wrong_notes_subject_check
  check (subject in ('math', 'korean', 'science', 'social'));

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

revoke all on function public.hy_wrong_add(text,text,int,text,text,text,text,text,text) from public, anon, authenticated;
grant execute on function public.hy_wrong_add(text,text,int,text,text,text,text,text,text) to service_role;

notify pgrst, 'reload schema';
