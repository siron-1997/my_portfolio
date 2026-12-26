-- #1 専用DBでバックアップ後、Strapi停止中に所有者が一括実行する。
-- 依存ビューや権限を推測で削除しない。未知の構成なら全体をロールバックする。
begin;
set local lock_timeout = '5s';
set local search_path = pg_catalog;
do $migration$
declare
  old_view record;
  acl record;
  definition text;
  opts text;
  coltype regtype;
  restore_grants text[] := '{}';
  command text;
begin
  select atttypid into strict coltype from pg_attribute
    where attrelid='public.files'::regclass and attname='alternative_text' and not attisdropped;
  if coltype = 'text'::regtype then return; end if;
  if coltype <> 'varchar'::regtype then raise exception 'Unexpected files.alternative_text type'; end if;

  lock table public.files in access exclusive mode;
  select * into strict old_view from pg_class
    where oid='public.v_works'::regclass and relkind='v' and relowner=current_user::regrole;
  if exists(select from pg_attribute where attrelid=old_view.oid and (attacl is not null or atthasdef))
     or exists(select from pg_description where objoid=old_view.oid and classoid='pg_class'::regclass)
     or exists(select from pg_trigger where tgrelid=old_view.oid)
     or exists(select from pg_rewrite where ev_class=old_view.oid and rulename<>'_RETURN')
     or exists(select from unnest(old_view.reloptions) o where o not in
         ('security_invoker=true','security_invoker=false','security_barrier=true','security_barrier=false'))
  then raise exception 'Custom view configuration needs manual review'; end if;

  definition := pg_get_viewdef(old_view.oid, false);
  opts := coalesce(' with ('||array_to_string(old_view.reloptions, ',')||')','');
  for acl in select * from aclexplode(coalesce(old_view.relacl,acldefault('r',old_view.relowner))) loop
    if acl.grantor <> old_view.relowner or acl.is_grantable then
      raise exception 'Delegated grants need manual review';
    end if;
    restore_grants := array_append(restore_grants, format('grant %s on public.v_works to %s',
      acl.privilege_type, case when acl.grantee=0 then 'public' else acl.grantee::regrole::text end));
  end loop;

  drop view public.v_works restrict;
  alter table public.files alter column alternative_text type text;
  execute 'create view public.v_works'||opts||' as '||definition;
  for acl in select distinct a.grantee from pg_class c,
      lateral aclexplode(coalesce(c.relacl,acldefault('r',c.relowner))) a
      where c.oid='public.v_works'::regclass loop
    execute format('revoke all on public.v_works from %s',
      case when acl.grantee=0 then 'public' else acl.grantee::regrole::text end);
  end loop;
  foreach command in array restore_grants loop execute command; end loop;
end
$migration$;
commit;
