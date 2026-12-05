"""gate_1518_sql.py — inventory.sql proved on a REAL Postgres (16), not on a mock.

A throwaway database gets a Supabase-shaped stand-in (anon/authenticated roles,
auth.jwt()/auth.email() reading request.jwt.claims, team_profiles, and
is_staff/is_full_access/is_cardinal_admin copied from production's own
definitions), then inventory.sql is applied TWICE (idempotence), then 30 checks
run as different signed-in people: full access, the field user, a sales rep,
and a stranger. It proves the things only the database can: the trigger is the
one writer of on_hand, the count cannot be written directly, the ledger is
append-only, recount is full-access only, nobody logs a move as someone else,
and full and opened units are two counts that never leak into each other.

Usage:  python3 gate_1518_sql.py [--control]
  env:  PGHOST (default /tmp/pg), PGPORT (5433), PGUSER (postgres), PSQL (psql path)
  --control  weakens the schema after applying it (drops the trigger, re-grants
             on_hand, opened and the ledger) and must go RED: a gate never seen to fail
             proves nothing.
Exit 0 green, 1 red, 2 no Postgres."""
import subprocess, sys, json, uuid, os, shutil
HERE = os.path.dirname(os.path.abspath(__file__))
SQL = os.path.normpath(os.path.join(HERE, '..', '..', '..', '..', 'inventory.sql'))
PSQL = os.environ.get('PSQL') or shutil.which('psql') or '/usr/lib/postgresql/16/bin/psql'
CONN = ['-h', os.environ.get('PGHOST', '/tmp/pg'), '-p', os.environ.get('PGPORT', '5433'), '-U', os.environ.get('PGUSER', 'postgres')]
CONTROL = '--control' in sys.argv
DB = 'gate1518_' + uuid.uuid4().hex[:8]
STUB = r"""-- Minimal Supabase stand-in: roles, auth.jwt()/auth.email(), team_profiles, the live helper functions (copied from production defs).
do $$ begin if not exists (select 1 from pg_roles where rolname='anon') then create role anon nologin; end if; if not exists (select 1 from pg_roles where rolname='authenticated') then create role authenticated nologin; end if; end $$;
create schema auth;
create function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb $$;
create function auth.email() returns text language sql stable as $$ select auth.jwt() ->> 'email' $$;
grant usage on schema auth to anon, authenticated; grant execute on all functions in schema auth to anon, authenticated;
alter default privileges in schema public grant all on tables to anon, authenticated;
grant usage on schema public to anon, authenticated;
create table public.team_profiles (email text primary key, role text);
insert into public.team_profiles values ('theo@cardinalrenovations.net','admin'),('curtis@cardinalrenovations.net',null),('scottie@cardinalrenovations.net',null),('joey@cardinalrenovations.net',null);
create table public.projects (id uuid primary key default gen_random_uuid(), name text);
CREATE OR REPLACE FUNCTION public.is_cardinal_admin() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $f$
  select coalesce((select role = 'admin' from team_profiles where email = auth.email()), false) or auth.email() in ('theo@cardinalrenovations.net','joan@cardinalrenovations.net'); $f$;
CREATE OR REPLACE FUNCTION public.is_full_access() RETURNS boolean LANGUAGE sql STABLE AS $f$
  select (auth.jwt() ->> 'email') in ('theo@cardinalrenovations.net','joan@cardinalrenovations.net','curtis@cardinalrenovations.net'); $f$;
CREATE OR REPLACE FUNCTION public.is_staff() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $f$
  select exists (select 1 from team_profiles where lower(email) = lower(coalesce(auth.jwt() ->> 'email', ''))); $f$;
"""
def psql(db, args, **kw):
    return subprocess.run([PSQL] + CONN + ['-d', db, '-v', 'ON_ERROR_STOP=1', '-q'] + args, capture_output=True, text=True, **kw)
if psql('postgres', ['-c', 'select 1']).returncode != 0:
    print('NO POSTGRES at ' + ' '.join(CONN) + ' — nothing proved'); sys.exit(2)
psql('postgres', ['-c', 'create database ' + DB])
try:
    for step, a in [('stub', ['-c', STUB]), ('inventory.sql', ['-f', SQL]), ('inventory.sql again', ['-f', SQL])]:
        p = psql(DB, a)
        if p.returncode != 0: print('FAIL applying ' + step + ': ' + p.stderr.strip()[:400]); sys.exit(1)
    print('PASS inventory.sql applies, and applies again (idempotent)')
    if CONTROL:
        psql(DB, ['-c', 'drop trigger inventory_moves_apply on inventory_moves; grant insert, update on inventory_items to authenticated; grant update on inventory_moves to authenticated;'])
    PS = [PSQL] + CONN + ['-d', DB, '-tA', '-v', 'ON_ERROR_STOP=1', '-q']
    def run(sql, who=None):
        pre = "set local role authenticated; set local request.jwt.claims = '%s';" % json.dumps({'email': who}) if who else ''
        p = subprocess.run(PS + ['-c', 'begin; ' + pre + sql + ' commit;'], capture_output=True, text=True)
        return p.returncode, (p.stdout.strip(), p.stderr.strip())
    fails = 0; n = 0
    code = 1
    def check(name, ok, detail=''):
        global fails, n
        n += 1
        if not ok: fails += 1
        print(('PASS ' if ok else 'FAIL ') + name + ('' if ok else '  :: ' + str(detail)))
    T='theo@cardinalrenovations.net'; C='curtis@cardinalrenovations.net'; S='scottie@cardinalrenovations.net'; J='joey@cardinalrenovations.net'; X='stranger@example.com'
    run('delete from inventory_moves; delete from inventory_items;')
    pid = str(uuid.uuid4())
    rc,(o,e) = run("insert into inventory_items(name,unit,unit_cost,reorder_at) values ('Shingles','bundle',32.5,10) returning id, on_hand;", C)
    check('R1 full access adds an item; count starts at 0', rc == 0 and o.endswith('|0'), (o, e))
    iid = o.split('|')[0] if rc == 0 else None
    rc,(o,e) = run("insert into inventory_items(name,on_hand) values ('Cheat',50);", C)
    check('R2 on_hand cannot be written on insert', rc != 0 and 'permission denied' in e, e)
    rc,(o,e) = run("insert into inventory_items(name) values ('Rep item');", J)
    check('R3 a sales rep cannot add an item', rc != 0 and 'row-level security' in e, e)
    rc,(o,e) = run("insert into inventory_moves(item_id,kind,qty) values ('%s','count',40) returning delta, on_hand_after;" % iid, C)
    check('R4 full access recount sets 40', rc == 0 and o == '40|40', (o, e))
    rc,(o,e) = run("insert into inventory_moves(item_id,kind,qty,project_id,job_label) values ('%s','out',6,'%s','Smith - 12 Elm') returning delta, on_hand_after, unit_cost, created_by;" % (iid, pid), S)
    check('R5 field user takes 6: delta -6, 34 left, cost snapshot, as himself', rc == 0 and o == '-6|34|32.5|' + S, (o, e))
    rc,(o,e) = run("select on_hand from inventory_items where id='%s';" % iid, S)
    check('R6 item count follows the move', o == '34', (o, e))
    rc,(o,e) = run("insert into inventory_moves(item_id,kind,qty) values ('%s','count',99);" % iid, S)
    check('R7 field user cannot recount', rc != 0 and 'row-level security' in e, e)
    rc,(o,e) = run("update inventory_items set name='X' where id='%s' returning id;" % iid, S)
    check('R8 field user cannot edit an item (0 rows)', rc == 0 and o == '', (o, e))
    rc,(o,e) = run("update inventory_items set on_hand=500 where id='%s';" % iid, C)
    check('R9 nobody signed in can write on_hand directly', rc != 0 and 'permission denied' in e, e)
    rc,(o,e) = run("update inventory_moves set qty=1;", C)
    check('R10 the ledger is append-only', rc != 0 and 'permission denied' in e, e)
    rc,(o,e) = run("select count(*) from inventory_items;", X)
    check('R11 non-staff read nothing', o == '0', (o, e))
    rc,(o,e) = run("insert into inventory_moves(item_id,kind,qty) values ('%s','out',1);" % iid, X)
    check('R12 non-staff cannot log a move', rc != 0, e)
    rc,(o,e) = run("insert into inventory_moves(item_id,kind,qty) values ('%s','out',0);" % iid, S)
    check('R13 a zero take is refused', rc != 0 and 'more than zero' in e, e)
    rc,(o,e) = run("insert into inventory_moves(item_id,kind,qty,created_by) values ('%s','out',1,'%s');" % (iid, T), S)
    check('R14 cannot log a move as someone else', rc != 0 and 'row-level security' in e, e)
    rc,(o,e) = run("insert into inventory_moves(item_id,kind,qty) values ('%s','return',2) returning on_hand_after;" % iid, J)
    check('R15 a rep can return 2 (36)', rc == 0 and o == '36', (o, e))
    rc,(o,e) = run("insert into inventory_moves(item_id,kind,qty) values ('%s','out',50) returning on_hand_after;" % iid, S)
    check('R16 a take past zero is logged, count goes negative (-14)', rc == 0 and o == '-14', (o, e))
    rc,(o,e) = run("insert into inventory_moves(item_id,kind,qty) values ('%s','in',20) returning on_hand_after;" % iid, S)
    check('R17 a delivery adds 20 (6)', rc == 0 and o == '6', (o, e))
    rc,(o,e) = run("delete from inventory_moves returning id;", S)
    check('R18 field user cannot delete moves (0 rows)', rc == 0 and o == '', (o, e))
    rc,(o,e) = run("delete from inventory_items where id='%s';" % iid, T)
    check('R19 admin delete of an item with history is refused (archive instead)', rc != 0 and 'foreign key' in e, e)
    rc,(o,e) = run("update inventory_items set archived=true, updated_by='%s' where id='%s' returning archived;" % (C, iid), C)
    check('R20 full access archives', rc == 0 and o == 't', (o, e))
    rc,(o,e) = run("insert into inventory_moves(item_id,kind,qty) values ('%s','out',1);" % iid, S)
    check('R21 no moves on an archived item', rc != 0 and 'archived' in e, e)
    rc,(o,e) = run("select count(*), sum(delta) from inventory_moves where item_id='%s';" % iid, C)
    check('R22 the ledger sums to the count (5 moves, +6)', o == '5|6', (o, e))
    # full vs opened (1518): two counts, each move changes only its own
    rc,(o,e) = run("insert into inventory_items(name,unit) values ('Shingles B','bundle') returning id;", C)
    jid = o.split('|')[0]
    rc,(o,e) = run("insert into inventory_moves(item_id,kind,cond,qty) values ('%s','count','full',20) returning on_hand_after, opened_after;" % jid, C)
    check('R23 a full recount sets full only (20 full, 0 opened)', o == '20|0', (o, e))
    rc,(o,e) = run("insert into inventory_moves(item_id,kind,qty) values ('%s','out',5) returning cond, on_hand_after, opened_after;" % jid, S)
    check('R24 a move with no condition is full (15 full, 0 opened)', o == 'full|15|0', (o, e))
    rc,(o,e) = run("insert into inventory_moves(item_id,kind,cond,qty,job_label) values ('%s','return','opened',2,'Smith') returning delta, on_hand_after, opened_after;" % jid, S)
    check('R25 an opened return adds to opened only (+2: 15 full, 2 opened)', o == '2|15|2', (o, e))
    rc,(o,e) = run("insert into inventory_moves(item_id,kind,cond,qty) values ('%s','out','opened',1) returning delta, on_hand_after, opened_after;" % jid, S)
    check('R26 taking an opened one takes from opened (-1: 15 full, 1 opened)', o == '-1|15|1', (o, e))
    rc,(o,e) = run("insert into inventory_moves(item_id,kind,cond,qty) values ('%s','count','opened',4) returning delta, on_hand_after, opened_after;" % jid, C)
    check('R27 an opened recount sets opened only (+3: 15 full, 4 opened)', o == '3|15|4', (o, e))
    rc,(o,e) = run("select on_hand, opened from inventory_items where id='%s';" % jid, J)
    check('R28 the item row carries both counts', o == '15|4', (o, e))
    rc,(o,e) = run("update inventory_items set opened=99 where id='%s';" % jid, C)
    check('R29 nobody signed in can write opened directly', rc != 0 and 'permission denied' in e, e)
    rc,(o,e) = run("insert into inventory_moves(item_id,kind,cond,qty) values ('%s','out','half',1);" % jid, S)
    check('R30 a condition that is not full or opened is refused', rc != 0 and 'inventory_moves_cond_ck' in e, e)
    print('\n%d/%d %s%s' % (n - fails, n, 'GREEN' if fails == 0 else 'RED', ' (control)' if CONTROL else ''))
    code = 1 if fails else 0
finally:
    psql('postgres', ['-c', 'drop database if exists ' + DB])
sys.exit(code)
