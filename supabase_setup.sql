-- Лиза × Андрей — совместное хранилище. Выполнить в SQL Editor проекта Supabase.
-- Замените две строки email ниже на реальные адреса ПЕРЕД запуском.
-- Повторный запуск не сбрасывает прогресс; таблица участников сохраняет ранее добавленные адреса.
begin;
create table if not exists public.planner_members (
  email text primary key check (email = lower(email))
);
insert into public.planner_members(email) values
  (lower('replace-with-liza@example.invalid')),
  (lower('replace-with-andrei@example.invalid'))
on conflict do nothing;
alter table public.planner_members enable row level security;
revoke all on public.planner_members from anon, authenticated;
create table if not exists public.planner_records (
  id text primary key,
  data jsonb not null,
  version bigint not null default 1 check(version > 0),
  updated_at timestamptz not null default now()
);
alter table public.planner_records enable row level security;
revoke all on public.planner_records from anon, authenticated;
grant select on public.planner_records to authenticated;
create or replace function public.planner_is_member()
returns boolean language sql stable security definer set search_path = public, pg_temp as $$
  select auth.uid() is not null and exists (
    select 1 from public.planner_members where email = lower(coalesce(auth.jwt()->>'email',''))
  );
$$;
revoke all on function public.planner_is_member() from public, anon;
grant execute on function public.planner_is_member() to authenticated;
drop policy if exists planner_member_select on public.planner_records;
create policy planner_member_select on public.planner_records for select to authenticated using (public.planner_is_member());
-- No direct write grants. All writes use an atomic version check through this RPC.
create or replace function public.planner_write(p_id text, p_data jsonb, p_expected bigint)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare r public.planner_records%rowtype; success boolean := false;
begin
  if not public.planner_is_member() then raise exception 'Permission denied' using errcode='42501'; end if;
  if p_id is null or p_id !~ '^(lesson|unit|task|note|error|score|official|schedule|letter|reward|vocab):[A-Za-z0-9_-]{1,80}$'
    or p_data is null or jsonb_typeof(p_data) <> 'object' or octet_length(p_data::text)>50000 or p_expected is null or p_expected<0
  then raise exception 'Invalid record'; end if;
  if p_expected=0 then
    insert into public.planner_records(id,data,version) values(p_id,p_data,1)
      on conflict(id) do nothing returning * into r;
    success := found;
  else
    update public.planner_records set data=p_data,version=version+1,updated_at=now()
      where id=p_id and version=p_expected returning * into r;
    success := found;
  end if;
  if not success then select * into r from public.planner_records where id=p_id; end if;
  return jsonb_build_object('applied',success,'id',r.id,'data',r.data,'version',r.version);
end;
$$;
revoke all on function public.planner_write(text,jsonb,bigint) from public, anon;
grant execute on function public.planner_write(text,jsonb,bigint) to authenticated;
commit;
-- Проверка списка участников (запускается администратором проекта):
-- select email from public.planner_members;
-- Удаление ошибочного адреса: delete from public.planner_members where email='wrong@example.com';

