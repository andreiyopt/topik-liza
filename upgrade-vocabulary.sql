-- Run once in the existing Supabase project. No table data or membership changes.
begin;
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
