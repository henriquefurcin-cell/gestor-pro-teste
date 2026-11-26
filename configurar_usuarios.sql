begin;
create table if not exists public.gp_solicitacoes (equipe_id uuid not null, usuario_id uuid not null references auth.users(id) on delete cascade, primary key(equipe_id,usuario_id));
alter table public.gp_solicitacoes enable row level security;
revoke all on public.gp_solicitacoes from anon, authenticated;
create or replace function public.gp_solicitar() returns void language plpgsql security definer set search_path='' as $$
declare t uuid;
begin
 if auth.uid() is null then raise exception 'Login necessário'; end if;
 select equipe_id into strict t from public.gestor_membros where usuario_id='efd9f9b4-88a8-40f3-9c2b-1e7549562112'::uuid and papel='administrador' and ativo;
 if not exists(select 1 from public.gestor_membros where equipe_id=t and usuario_id=auth.uid()) then
 insert into public.gp_solicitacoes values(t,auth.uid()) on conflict do nothing; end if;
end $$;
create or replace function public.gp_listar(t uuid) returns jsonb language plpgsql security definer set search_path='' as $$
begin
 if not exists(select 1 from public.gestor_membros where equipe_id=t and usuario_id=auth.uid() and papel='administrador' and ativo) then raise exception 'Acesso negado'; end if;
 return coalesce((select jsonb_agg(to_jsonb(x)) from (select u.id, u.email, m.papel, m.ativo, m.permissoes from auth.users u left join public.gestor_membros m on m.usuario_id=u.id and m.equipe_id=t where m.usuario_id is not null or exists(select 1 from public.gp_solicitacoes s where s.equipe_id=t and s.usuario_id=u.id)) x),'[]'::jsonb);
end $$;
create or replace function public.gp_autorizar(t uuid, alvo uuid, liberar boolean, p jsonb) returns void language plpgsql security definer set search_path='' as $$
declare limpo jsonb;
begin
 if not exists(select 1 from public.gestor_membros where equipe_id=t and usuario_id=auth.uid() and papel='administrador' and ativo) then raise exception 'Acesso negado'; end if;
 if alvo=auth.uid() or exists(select 1 from public.gestor_membros where equipe_id=t and usuario_id=alvo and papel='administrador') then raise exception 'Administrador protegido'; end if;
 if not exists(select 1 from public.gp_solicitacoes where equipe_id=t and usuario_id=alvo) and not exists(select 1 from public.gestor_membros where equipe_id=t and usuario_id=alvo) then raise exception 'Usuário não solicitado'; end if;
 select coalesce(jsonb_object_agg(k,v),'{}'::jsonb) into limpo from jsonb_each(p) e(k,v) where k ~ '^(clientes|orc|os|fin)_(ler|criar|editar|excluir)$' and v in ('true'::jsonb,'false'::jsonb);
 update public.gestor_membros set ativo=liberar, permissoes=limpo where equipe_id=t and usuario_id=alvo;
 if not found then insert into public.gestor_membros(equipe_id,usuario_id,papel,ativo,permissoes) values(t,alvo,'membro',liberar,limpo); end if;
end $$;
revoke all on function public.gp_solicitar(), public.gp_listar(uuid), public.gp_autorizar(uuid,uuid,boolean,jsonb) from public, anon;
grant execute on function public.gp_solicitar(), public.gp_listar(uuid), public.gp_autorizar(uuid,uuid,boolean,jsonb) to authenticated;
commit;
