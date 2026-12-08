-- Execute uma vez em um projeto Supabase novo, dedicado à UAN.
begin;
create table public.themes (
 owner text not null, id text not null, name text not null, audience text not null,
 program text not null, frequency integer check (frequency in (2,4,6)), source text not null,
 primary key(owner,id)
);
create table public.sessions (
 owner text not null, id text not null, "themeId" text not null, status text not null check(status in ('scheduled','completed','missed')),
 date text not null, expected text not null, subject text not null, content text not null, instructor text not null,
 audience text not null, participants integer check(participants between 0 and 100000), hours text not null, certificate text not null,
 primary key(owner,id), foreign key(owner,"themeId") references public.themes(owner,id) on delete cascade
);
create index sessions_theme on public.sessions(owner,"themeId");
alter table public.themes enable row level security;
alter table public.sessions enable row level security;
revoke all on public.themes, public.sessions from public, anon, authenticated;
create function public.uan_records(input jsonb default null) returns jsonb
language plpgsql security invoker set search_path = '' as $$
declare
 w constant text := 'capacitacoes-uan';
 a text := input->>'action'; v jsonb := input->'value';
 t public.themes; s public.sessions; old_s public.sessions;
 original jsonb := input->'original';
 result jsonb;
begin
 -- Serialize writes and consistent reads for this workspace.
 perform pg_catalog.pg_advisory_xact_lock(58329645);
 if input is not null then
  if a = 'theme' then
   t := pg_catalog.jsonb_populate_record(null::public.themes, v || jsonb_build_object('owner',w,'source','custom'));
   if input->>'editing' = 'false' then
    insert into public.themes select (t).* on conflict(owner,id) do nothing;
   else
    update public.themes set name=t.name,audience=t.audience,program=t.program,frequency=t.frequency where owner=w and id=t.id;
    if not found then return jsonb_build_object('status',409,'error','Tema não encontrado. Recarregue a página.'); end if;
   end if;
  elsif a = 'session' then
   s := pg_catalog.jsonb_populate_record(null::public.sessions, v || jsonb_build_object('owner',w));
   if s.status <> 'scheduled' and s.date > (now() at time zone 'America/Sao_Paulo')::date::text then
    return jsonb_build_object('status',400,'error','Uma realização ou falta precisa ter data de hoje ou anterior.');
   end if;
   if not exists(select 1 from public.themes where owner=w and id=s."themeId") then
    return jsonb_build_object('status',404,'error','Capacitação não encontrada.');
   end if;
   select * into old_s from public.sessions where owner=w and id=s.id;
   if original is not null then
    if old_s.id is null or old_s.date is distinct from original->>'date' or old_s.status is distinct from original->>'status' then
     if old_s is not distinct from s then null;
     else return jsonb_build_object('status',409,'error','Este registro mudou ou foi excluído. Recarregue a página.'); end if;
    end if;
   elsif s.status <> 'scheduled' and s.expected='' and old_s.id is null and exists(select 1 from public.sessions where owner=w and "themeId"=s."themeId" and date=s.date and status='scheduled') then
    return jsonb_build_object('status',409,'error','Já existe um agendamento para este tema na data escolhida. Abra a turma no Cronograma.');
   end if;
   insert into public.sessions select (s).* on conflict(owner,id) do update set
    "themeId"=excluded."themeId", status=excluded.status,date=excluded.date,expected=excluded.expected,subject=excluded.subject,content=excluded.content,
    instructor=excluded.instructor,audience=excluded.audience,participants=excluded.participants,hours=excluded.hours,certificate=excluded.certificate;
  elsif a = 'deleteTheme' then
   delete from public.themes where owner=w and id=(v #>> '{}');
  elsif a = 'deleteSession' then
   delete from public.sessions where owner=w and id=(v #>> '{}');
  else return jsonb_build_object('status',400,'error','Operação inválida.'); end if;
 end if;
 select jsonb_build_object('themes',coalesce((select jsonb_agg(to_jsonb(x)-'owner') from public.themes x where x.owner=w),'[]'::jsonb),
 'sessions',coalesce((select jsonb_agg(to_jsonb(x)-'owner') from public.sessions x where x.owner=w),'[]'::jsonb),'canEdit',true) into result;
 return result;
end; $$;
revoke all on function public.uan_records(jsonb) from public, anon, authenticated;
grant execute on function public.uan_records(jsonb) to service_role;
grant select,insert,update,delete on public.themes,public.sessions to service_role;
commit;
