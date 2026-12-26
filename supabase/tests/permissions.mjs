// Run with @electric-sql/pglite in an isolated directory. Never opens a network connection.
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const db = new PGlite();
const sql = path => readFileSync(new URL('../'+path, import.meta.url),'utf8');
const apply = sql('queries/security/apply.sql');
const revert = sql('queries/security/rollback.sql');
async function scalar(query) {return Object.values((await db.query(query)).rows[0])[0]}
await db.exec(`
create role anon;
create role authenticated;
create role service_role bypassrls;
alter default privileges in schema public grant all on tables to anon,authenticated,service_role;
alter default privileges in schema public grant all on sequences to anon,authenticated,service_role;
create table works (id serial primary key, key text, title text, description text, slug text, created date,
  created_at timestamp,updated_at timestamp,published_at timestamp,introduction_title text,
  introduction_description text, controls_title text,controls_description text);
create table categories(id serial primary key,key text,name text,published_at timestamp);
create table files(id serial primary key,url text,alternative_text varchar(255),formats jsonb);
create table files_related_mph(related_id int, related_type text,field text,file_id int);
create table works_category_lnk(work_id int,category_id int);
create table works_control_items_lnk(work_id int,control_item_id int);
create table control_items(id serial primary key,key text,title text,description text,animation_name text,is_loop bool,published_at timestamp);
create table upload_folders(id serial primary key);
alter table upload_folders enable row level security;
insert into works(key,published_at) values ('first',now()),('draft',null);
insert into categories(key,published_at) values ('unlisted',null);
insert into works_category_lnk values(1,1);
insert into control_items(key,title,published_at) values ('first','unlisted',null),('first','visible',now());
insert into works_control_items_lnk values(1,1),(1,2);
`);
for(const f of ['20250727_create_work_categories_view','20260326_fix_work_detail_view_controls_null','20260329_fix_v_works_image_url_formats'])
 await db.exec(sql('migrations/'+f+'.sql'));
const snapshot=()=>db.query("select relname,relrowsecurity,reloptions,array(select a::text from unnest(relacl) a order by 1) as acl from pg_class where relnamespace='public'::regnamespace and relkind in ('r','v','S') order by relname");
const before=(await snapshot()).rows;
const upgrade=sql('maintenance/strapi-file-text.sql');
await db.exec("insert into files(alternative_text) values ('画像説明')");
await assert.rejects(db.exec('alter table files alter column alternative_text type text'),e=>e.code==='0A000');
await db.exec('create view dependent as select * from v_works');
await assert.rejects(db.exec(upgrade), e=>e.code==='2BP01');
await db.exec('rollback; drop view dependent');
await db.exec(upgrade);
await db.exec(upgrade);
assert.equal(await scalar("select pg_typeof(alternative_text)::text from files"),'text');
assert.equal(await scalar("select alternative_text from files"),'画像説明');
assert.deepEqual((await snapshot()).rows,before);
await db.exec('create table unrelated(id int)');
await assert.rejects(db.exec(apply), /Unexpected objects/);
await db.exec('rollback; drop table unrelated');
assert.deepEqual((await snapshot()).rows,before);
await db.exec(apply);
await db.exec(sql('queries/security/check.sql'));
await assert.rejects(db.exec(apply), /already exists/);
await db.exec('rollback');
assert.equal(await scalar("select count(*) from pg_class where relnamespace='public'::regnamespace and relkind='r' and not relrowsecurity"),0);
for(const role of ['anon','authenticated']){
 await db.exec('set role '+role);
 for(const q of ['select * from works','select * from v_works','insert into works(key) values (null)','update works set title=null','delete from works','select * from portfolio_acl_v1.restore_plan'])
   await assert.rejects(db.query(q),e=>e.code==='42501');
 await db.exec('reset role');
}
await db.exec('set role service_role');
assert.equal(await scalar('select count(*) from v_works'),1);
assert.equal(await scalar('select category_key from v_works'),null);
assert.equal(await scalar('select json_array_length(controls) from v_work_detail'),1);
await db.exec("reset role; update works set published_at=null where key='first'; set role service_role");
assert.equal(await scalar('select count(*) from v_work_detail'),0);
await db.exec("reset role; update works set published_at=now() where key='first'; set role service_role");
await db.exec('reset role; create table sample_grants(id serial primary key)');
assert.equal(await scalar("select has_table_privilege('anon','sample_grants','SELECT')"),false);
await db.exec('drop table sample_grants');
await db.exec(revert);
assert.equal(await scalar('select json_array_length(controls) from v_work_detail'),2);
assert.deepEqual((await snapshot()).rows,before);
await db.exec('create table sample_grants(id serial primary key)');
assert.equal(await scalar("select has_table_privilege('anon','sample_grants','SELECT')"),true);
await db.close();
console.info('PASS grants, RLS, public views, unpublished relations, future objects and rollback');
