create table public.puerto_devices (
 uid uuid primary key references auth.users(id) on delete cascade,
 member text not null check(member in ('denis','maxi','castro','alan','alca','drizza')),
 subscription jsonb, verified timestamptz not null default now()
);
create table public.puerto_keys (id int primary key, keys jsonb not null);
create table public.puerto_state (id int primary key, expenses jsonb not null default '{}', spin jsonb);
insert into public.puerto_state(id) values(1);
create table public.puerto_actions (id uuid primary key, author uuid not null, created timestamptz default now());
create table public.puerto_signal (topic text primary key, stamp timestamptz default now());
alter table public.puerto_devices enable row level security;
alter table public.puerto_keys enable row level security;
alter table public.puerto_state enable row level security;
alter table public.puerto_actions enable row level security;
alter table public.puerto_signal enable row level security;
revoke all on public.puerto_devices,public.puerto_keys,public.puerto_state,public.puerto_actions,public.puerto_signal from public,anon,authenticated;
grant all on public.puerto_devices,public.puerto_keys,public.puerto_state,public.puerto_actions,public.puerto_signal to service_role;
grant select(uid,member,verified) on public.puerto_devices to authenticated;
create policy own_device on public.puerto_devices for select to authenticated using(uid=(select auth.uid()));
grant select on public.puerto_signal to authenticated;
create policy members on public.puerto_signal for select to authenticated using(exists(select 1 from public.puerto_devices where uid=(select auth.uid()) and verified>now()-interval '180 days' and (member!='maxi' or topic not like 'libretas%')));
alter publication supabase_realtime add table public.puerto_signal;
create function public.puerto_changed() returns trigger language plpgsql security definer set search_path='' as $$
begin
 insert into public.puerto_signal(topic) values(tg_table_name)
 on conflict(topic) do update set stamp=clock_timestamp();
 return null;
end $$;
revoke all on function public.puerto_changed() from public,anon,authenticated;
do $$ declare t text; begin
 foreach t in array array['profile_avatars','profile_descriptions','libretas_notes','libretas_reactions','puerto_state'] loop
 execute format('create trigger puerto_changed after insert or update or delete on public.%I for each statement execute function public.puerto_changed()',t);
 end loop;
end $$;
create function public.puerto_apply(device uuid, op uuid, kind text, item jsonb)
returns boolean language plpgsql set search_path='' as $$
declare who text;
begin
 select member into strict who from public.puerto_devices where uid=device and verified>now()-interval '180 days';
 insert into public.puerto_actions(id,author) values(op,device) on conflict do nothing;
 if not found then return false; end if;
 if kind='expense' then
 update public.puerto_state set expenses=jsonb_build_object(item->>'id',item)||expenses where id=1;
 elsif kind='paid' then
 update public.puerto_state set expenses=jsonb_set(expenses,array[item->>'id'],(expenses->(item->>'id'))||jsonb_build_object('isPaid',true,'paidAt',now()))
 where id=1 and expenses ? (item->>'id');
 elsif kind='clear' and who='denis' then
 update public.puerto_state set expenses=expenses-array(select jsonb_array_elements_text(item)) where id=1;
 elsif kind='spin' then update public.puerto_state set spin=item where id=1;
 elsif kind='note' and who='denis' then return true;
 else raise exception 'invalid action'; end if;
 return true;
end $$;
revoke all on function public.puerto_apply(uuid,uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.puerto_apply(uuid,uuid,text,jsonb) to service_role;
