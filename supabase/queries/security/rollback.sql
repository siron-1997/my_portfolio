-- Emergency rollback only, before subsequent schema/permission changes.
-- Restores previous access, including the old direct grants. Review snapshot first.
begin;
set local lock_timeout = '5s';
set local search_path = pg_catalog, public;
do $rollback$
declare item record;
begin
  if current_user <> 'postgres' or not exists (
    select 1 from pg_namespace where nspname='portfolio_acl_v1' and nspowner='postgres'::regrole
  ) then raise exception 'Missing trusted snapshot or incorrect role'; end if;
  for item in select statement from portfolio_acl_v1.restore_plan order by step desc loop
    execute item.statement;
  end loop;
end $rollback$;
drop table portfolio_acl_v1.restore_plan;
drop schema portfolio_acl_v1;
commit;
