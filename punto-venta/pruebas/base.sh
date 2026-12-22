[ -f /tmp/pvdb/postmaster.pid ] && su postgres -c "/usr/lib/postgresql/16/bin/pg_ctl -D /tmp/pvdb -m immediate stop" >/dev/null 2>&1
B=/usr/lib/postgresql/16/bin; rm -rf /tmp/pvdb; mkdir /tmp/pvdb; chown postgres /tmp/pvdb
su postgres -c "$B/initdb -D /tmp/pvdb -A trust >/dev/null && $B/pg_ctl -D /tmp/pvdb -o '-p 5544 -k /tmp' -w -l /tmp/pvdb/log start >/dev/null"
P="psql -h /tmp -p 5544 -U postgres -qAtX -v ON_ERROR_STOP=1"
$P -c 'create database pv'
$P -d pv -c "create role anon; create role authenticated; create schema auth; create table auth.users(id uuid primary key);
create function auth.uid() returns uuid language sql stable as \$\$select nullif(current_setting('request.uid',true),'')::uuid\$\$; grant usage on schema auth to authenticated;
alter default privileges in schema public grant all on tables to anon,authenticated; alter default privileges in schema public grant execute on functions to anon,authenticated;"
$P -d pv -f servidor/instalar.sql && $P -d pv -f servidor/instalar.sql && echo base lista
