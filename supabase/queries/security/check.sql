-- Read-only. Does not fetch CMS data. Execute before and after apply.sql.
select c.relname, c.relkind, pg_get_userbyid(c.relowner) as owner,
       case when c.relkind in ('r','p') then c.relrowsecurity end as rls,
       c.reloptions, c.relacl
from pg_class c
where c.relnamespace='public'::regnamespace and c.relkind in ('r','p','v','m','S')
order by c.relkind,c.relname;

select pg_get_userbyid(defaclrole) as creator, defaclobjtype, defaclacl
from pg_default_acl where defaclnamespace='public'::regnamespace;

select tablename, policyname, roles, cmd
from pg_policies where schemaname='public';

select r.rolname,
 count(*) filter(where has_table_privilege(r.oid,c.oid,'SELECT')) as readable,
 count(*) filter(where has_table_privilege(r.oid,c.oid,'INSERT,UPDATE,DELETE,TRUNCATE')) as writable
from pg_roles r cross join pg_class c
where r.rolname in ('anon','authenticated','service_role')
  and c.relnamespace='public'::regnamespace and c.relkind in ('r','p','v')
group by r.rolname;
