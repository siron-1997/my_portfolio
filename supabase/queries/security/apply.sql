-- Manual, once per dedicated portfolio database. Run as postgres on PostgreSQL 15+.
-- The private snapshot is retained for rollback. A second run fails before any changes.
begin;
set local lock_timeout = '5s';
set local search_path = pg_catalog, public;
create schema portfolio_acl_v1 authorization postgres;
revoke all on schema portfolio_acl_v1 from public, anon, authenticated, service_role;
create table portfolio_acl_v1.restore_plan (
  step bigint generated always as identity primary key, statement text not null
);
revoke all on portfolio_acl_v1.restore_plan from public, anon, authenticated, service_role;

do $guard$
declare
  targets text[] := array[
    'admin_permissions',
    'admin_permissions_api_token_lnk',
    'strapi_api_tokens_admin_user_owner_lnk',
    'strapi_audit_logs',
    'strapi_audit_logs_user_lnk',
    'strapi_workflows_stages_workflow_lnk',
    'admin_permissions_role_lnk',
    'admin_roles',
    'admin_users',
    'admin_users_roles_lnk',
    'categories',
    'control_items',
    'files',
    'files_folder_lnk',
    'files_related_mph',
    'i18n_locale',
    'strapi_ai_localization_jobs',
    'strapi_ai_metadata_jobs',
    'strapi_api_token_permissions',
    'strapi_api_token_permissions_token_lnk',
    'strapi_api_tokens',
    'strapi_core_store_settings',
    'strapi_database_schema',
    'strapi_history_versions',
    'strapi_migrations',
    'strapi_migrations_internal',
    'strapi_release_actions',
    'strapi_release_actions_release_lnk',
    'strapi_releases',
    'strapi_sessions',
    'strapi_transfer_token_permissions',
    'strapi_transfer_token_permissions_token_lnk',
    'strapi_transfer_tokens',
    'strapi_webhooks',
    'strapi_workflows',
    'strapi_workflows_stage_required_to_publish_lnk',
    'strapi_workflows_stages',
    'strapi_workflows_stages_permissions_lnk',
    'up_permissions',
    'up_permissions_role_lnk',
    'up_roles',
    'up_users',
    'up_users_role_lnk',
    'upload_folders',
    'upload_folders_parent_lnk',
    'work_introductions',
    'works',
    'works_category_lnk',
    'works_control_items_lnk'
  ];
  views text[] := array['v_works','v_work_detail','v_work_categories'];
  obj record;
  kind text;
  ident text;
begin
  if current_user <> 'postgres' or current_setting('server_version_num')::int < 150000
    or not (select rolbypassrls from pg_roles where rolname = 'service_role') then
    raise exception 'Check migration role, PostgreSQL version and service role first';
  end if;
  if exists (select 1 from pg_class s where s.relnamespace='public'::regnamespace
      and s.relkind='S' and not exists (
        select 1 from pg_depend d join pg_class t on t.oid=d.refobjid
        where d.classid='pg_class'::regclass and d.refclassid='pg_class'::regclass
          and d.objid=s.oid and d.deptype in ('a','i') and t.relnamespace=s.relnamespace
          and t.relname=any(targets)
      )) or
     exists (select 1 from pg_class where relnamespace='public'::regnamespace
      and relkind in ('r','p','v','m','S') and
        (relowner <> 'postgres'::regrole or
         (relkind <> 'S' and relname <> all (targets || views)))) or
     exists (select 1 from pg_proc where pronamespace='public'::regnamespace) or
     exists (select 1 from pg_attribute a join pg_class c on c.oid=a.attrelid
             where c.relnamespace='public'::regnamespace and a.attacl is not null)
  then raise exception 'Unexpected objects, owners or column grants. Review before applying'; end if;

  -- Restore only explicit grants that this change removes. Preserve all other roles.
  insert into portfolio_acl_v1.restore_plan(statement)
    select format('alter default privileges for role postgres in schema public grant %s on %s to %s%s',
      privilege_type, case defaclobjtype when 'r' then 'tables' else 'sequences' end,
      case when grantee=0 then 'public' else grantee::regrole::text end,
      case when is_grantable then ' with grant option' else '' end)
    from pg_default_acl cross join lateral aclexplode(defaclacl)
    where defaclnamespace='public'::regnamespace and defaclrole='postgres'::regrole
      and defaclobjtype in ('r','S') and grantee in (0,'anon'::regrole,'authenticated'::regrole);
  alter default privileges for role postgres in schema public revoke all on tables from public,anon,authenticated;
  alter default privileges for role postgres in schema public revoke all on sequences from public,anon,authenticated;

  for obj in select * from pg_class where relnamespace='public'::regnamespace
             and relkind in ('r','p','v','S') order by oid loop
    ident := format('public.%I',obj.relname);
    kind := case when obj.relkind='S' then 'sequence' else 'table' end;
    insert into portfolio_acl_v1.restore_plan(statement)
      select format('grant %s on %s %s to %s%s', privilege_type,kind,ident,
        case when grantee=0 then 'public' else grantee::regrole::text end,
        case when is_grantable then ' with grant option' else '' end)
      from aclexplode(obj.relacl) where grantee in (0,'anon'::regrole,'authenticated'::regrole);
    execute format('revoke all on %s %s from public, anon, authenticated',kind,ident);
    if obj.relkind in ('r','p') and not obj.relrowsecurity then
      insert into portfolio_acl_v1.restore_plan(statement) values(format('alter table %s disable row level security',ident));
      execute format('alter table %s enable row level security',ident);
    elsif obj.relkind='v' then
      if obj.reloptions is not null then raise exception 'Unexpected existing view options on %',ident; end if;
      insert into portfolio_acl_v1.restore_plan(statement) values
        (format('alter view %s reset (security_invoker)',ident)),
        (format('create or replace view %s as %s',ident,pg_get_viewdef(obj.oid)));
    end if;
  end loop;
end $guard$;
/*
 * v_work_detail の json_agg に FILTER を追加して
 * control_items が存在しない場合に [null] ではなく [] を返すように修正する。
 *
 * 背景:
 *   json_agg はグループ内に行が存在しない場合 NULL を含む配列 [null] を返す。
 *   フロントエンドで controls を配列として扱うため、空の場合は [] が必要。
 *   FILTER (WHERE ci.id IS NOT NULL) で NULL 行を除外し、
 *   COALESCE で空集合時の NULL を '[]'::json に変換する。
 */
CREATE OR REPLACE VIEW public.v_work_detail AS (
    SELECT
        w.id
        , w.key
        , w.title
        , w.description
        , w.slug
        , w.created_at
        , w.introduction_title
        , w.introduction_description
        , w.controls_title
        , w.controls_description
        , mdl.url AS model_url
        , COALESCE(
            json_agg(
                json_build_object(
                    'title',            ci.title
                    , 'description',    ci.description
                    , 'animation_name', ci.animation_name
                    , 'is_loop',        ci.is_loop
                )
            ) FILTER (WHERE ci.id IS NOT NULL),
            '[]'::json
        ) AS controls
    FROM
        public.works w
    LEFT JOIN
        public.files_related_mph m
    ON
        m.related_id   = w.id
        AND m.related_type = 'api::work.work'
        AND m.field        = 'model'
    LEFT JOIN
        public.files mdl
    ON
        mdl.id = m.file_id
    LEFT JOIN
        public.works_control_items_lnk wcil
    ON
        wcil.work_id = w.id
    LEFT JOIN
        public.control_items ci
    ON
        ci.id  = wcil.control_item_id
        AND w.key = ci.key AND ci.published_at IS NOT NULL
    WHERE
        w.published_at IS NOT NULL
    GROUP BY
        w.id
        , w.key
        , w.title
        , w.description
        , w.created_at
        , w.introduction_title
        , w.introduction_description
        , w.controls_title
        , w.controls_description
        , mdl.url
    ORDER BY
        w.updated_at DESC
);
/*
 * v_works の image_url を formats フォールバック対応に修正。
 *
 * 背景:
 *   Strapi のアップロードプロバイダーはオリジナルファイルを Storage に保存しないため、
 *   files.url が指すファイルが Storage に存在せず署名付き URL 生成が失敗していた。
 *   formats カラムの large → medium → small → url の順でフォールバックし、
 *   実際に Storage に存在するファイルの URL を返すように修正する。
 */
CREATE OR REPLACE VIEW public.v_works AS (
    SELECT
        w.id
        , w.title
        , w.description
        , w.slug
        , w.created
        , w.created_at
        , COALESCE(
            img.formats->'large'->>'url',
            img.formats->'medium'->>'url',
            img.formats->'small'->>'url',
            img.url
        ) AS image_url
        , img.alternative_text
        , c.key   AS category_key
        , c.name  AS category_name
    FROM
        public.works w
    LEFT JOIN
        public.files_related_mph m
    ON
        m.related_id   = w.id
        AND m.related_type = 'api::work.work'
        AND m.field        = 'main_image'
    LEFT JOIN
        public.files img
    ON
        img.id = m.file_id
    LEFT JOIN
        public.works_category_lnk wc
    ON
        wc.work_id = w.id
    LEFT JOIN
        public.categories c
    ON
        c.id = wc.category_id AND c.published_at IS NOT NULL
    WHERE
        w.published_at IS NOT NULL
    ORDER BY
        w.updated_at DESC
);
alter view public.v_works set (security_invoker=true);
alter view public.v_work_detail set (security_invoker=true);
alter view public.v_work_categories set (security_invoker=true);

do $verify$
declare r record;
begin
  for r in select oid,relname,relkind from pg_class where relnamespace='public'::regnamespace
    and relkind in ('r','p','v','S') loop
    if r.relkind='S' then
      if has_sequence_privilege('anon',r.oid,'SELECT,UPDATE,USAGE') or
         has_sequence_privilege('authenticated',r.oid,'SELECT,UPDATE,USAGE') then
        raise exception 'Residual sequence access on %',r.relname;
      end if;
    elsif has_table_privilege('anon',r.oid,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER') or
          has_table_privilege('authenticated',r.oid,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER') then
      raise exception 'Residual access on %',r.relname;
    end if;
  end loop;
end $verify$;
-- Validate the application's read path without returning rows.
set local role service_role;
select * from public.v_works limit 0;
select * from public.v_work_detail limit 0;
select * from public.v_work_categories limit 0;
reset role;
commit;
